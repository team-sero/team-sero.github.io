# 런북 분기 재현 실험실

이 디렉터리는 시나리오 주입·정답·검증용이다. 에스컬레이션 시험은 로컬 order-api Deployment와 rollout 이력을 격리·초기화하며, 이전 상태는 results/pre-isolation-*에 보관한다. DB·볼륨·Service는 삭제하지 않는다. 운영 조사 Agent의 컨텍스트나 접근 범위에 넣지 않는다. 실제 주문 API·DB·결제 mock과 Kubernetes cgroup 메모리 제한으로 장애를 발생시키며 로그·지표·웹훅을 꾸며 쓰지 않는다.

## 시험용 이미지

- 1.5.0: 주문 조회 응답을 만드는 과정의 임시 캐시를 요청당 8MiB 보관한다. 12초가 지난 항목은 다음 조회에서 정리한다.
- 1.5.1: 같은 코드에서 캐시 정리 기한이 빠졌다. 요청량이 일정해도 메모리가 계속 누적된다.
- DB 구조와 주문 API 계약은 동일하다. 이미지 태그는 평범한 버전이며 원인 정보를 알럿·라벨에 넣지 않는다.
- 원본 sero-order-api:dev 위에 별도 모듈을 추가해 빌드한다. 원본 서비스 저장소는 수정하지 않는다. 버전별 동작 차이는 이미지 내부 코드이며 Agent가 바꿀 장애 플래그를 두지 않는다.

## 실행

원본 Docker 이미지 sero-order-api:dev와 기존 k3d-sero·관측 스택이 필요하다. 명령은 sero-agent 루트에서 실행한다.

```bash
k3d cluster start sero
kubectl --context k3d-sero -n observability port-forward svc/grafana 3000:3000
```

별도 터미널에서 이미지 빌드·가져오기 후 전체 검증:

```bash
python3 local-references/runbook_example/runbook-lab/build.py
python3 local-references/runbook_example/runbook-lab/full_suite.py
# 특정 분기만 반복할 때: --case scale / rollback / escalation / probe / db / app-error / missing-target / query-error
```

Grafana에는 testbed의 order-api 알럿 규칙과 sero-webhook 연락처·임시 수신기가 먼저 설치돼 있어야 한다. 규칙 파일: sero-testbed/k8s/tools/alert-rules/order-api.json. 기존 10분 구간·1분 지속 조건을 줄이지 않는다.

## 실제 시험 목록

| 시험 | 주입 | 관측·판정 | 복구 |
|---|---|---|---|
| 증설 | 1.5.0·2파드·고정 초당12건 조회 | 실제 OOMKilled 반복·알럿 | 같은 부하를 유지하고 4파드로 증설. 전환 후 11분 재시작 없음·주문 정상·알럿 해제 |
| 롤백 | 4파드에서 정상 버전 확인 후 1.5.1 배포·동일 부하 | 4파드로도 OOM 반복 | 기록한 정상 revision으로 실제 rollout undo. 같은 부하에서 11분 검증 |
| 에스컬레이션 | 이전 Deployment·ReplicaSet·이력을 파일로 보관한 뒤 독립 baseline1.5.0·2파드·동일 피크, namespace pods quota=3(DB1+API2)·메모리 quota=1536Mi(DB512+API1024) | OOM 반복, 이전 revision 없음과 실제 quota admission 거부를 확인 | 증설 사전 조건 미충족·같은 정상 코드의 롤백 무효를 근거로 인계. 시험 종료 후 quota 제거·정상화(시험 정리이며 Agent 복구 성공으로 기록하지 않음) |
| 프로브 | liveness 경로를 /missing으로 배포 | Unhealthy·Liveness probe failed·Killing·재시작 | 기록한 정상 revision 복원 |
| DB | Postgres replicas=0 | 두 API 모두 NotReady·진입 HTTP 실패, API 재시작은 증가하지 않음 | Postgres1 복원 후 주문 생성·조회 |
| 앱 시작 오류 | RuntimeError를 내는 시작 명령으로 배포 | Error·직전 traceback·배포 실패 | 정상 revision 복원 |
| 대상 소멸 | 앞 시험에서 실제 알럿 대상이었던 파드를 새 배포로 교체 | 실제 과거 파드 get은 NotFound, 현재 종료 사유 질의는 빈 결과 | 새 파드의 상태로 과거 알럿을 정상 판정하지 않고 인계 |
| 질의 실패 | 실제 Mimir API에 잘못된 PromQL 요청 | 실제 HTTP 오류 응답 | 질의 수정 전 정상/복구 판정 중단 |

진행·원본 응답은 results/*.jsonl, assertion 결과는 results/*-assertions.json, 실제 부하는 *-k6-summary.json에 남는다. 실패하면 스크립트가 예외로 중단하며 통과로 기록하지 않는다. 장애 중 HTTP 오류는 예상되지만 복구 관찰 구간에는 주문 응답·파드·재시작 카운터를 검증한다.

## 안전한 종료·복원

```bash
python3 local-references/runbook_example/runbook-lab/lab.py stopload
kubectl --context k3d-sero -n baemin delete resourcequota order-capacity --ignore-not-found
k3d image import sero-order-api:dev -c sero
kubectl --context k3d-sero apply -k ../sero-testbed/k8s/local
kubectl --context k3d-sero -n baemin scale statefulset/postgres --replicas=1
kubectl --context k3d-sero -n baemin rollout status deployment/order-api --timeout=180s
k3d cluster stop sero
```

추가 필드 command를 시험 중 바꾼 상태에서는 원본 apply만으로 삭제되지 않을 수 있다. 정상 revision 복원 또는 deployment의 command/args 제거 후 원본 설정을 적용한다. DB 볼륨은 삭제하지 않는다. API 버전 배포·파드 증설은 이 로컬 시험에서 운영자가 수행하는 것이며 S.E.R.O 제품 실행기가 구현된 것으로 보고하지 않는다.
