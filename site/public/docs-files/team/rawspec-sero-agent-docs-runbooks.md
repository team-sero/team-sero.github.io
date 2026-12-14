
## 현재 스펙 <!-- spec -->

# 런북 (docs/runbooks)

## order-api-pod-restarting-v2.md
- 메타: id `RB-ORDER-001`, version 2, alert `OrderApiPodRestarting`, service `order-api`, namespace `baemin`, status `draft`, updated 2026-10-21.
- 대상: `k3d-sero` / `baemin` / `order-api`. 기본 파드 수는 2개. 승인된 파드 수 증가 후에는 4개를 기준으로 복구를 확인한다.
- 구성: 조회 명령 → 확인할 값 → 다음 단계 표. 변경 명령은 4번에서 승인 후에만 실행한다. PromQL은 Grafana Explore(Mimir → Code)에서 알럿 15분 전부터 현재까지 조회한다.

### 단계
1. 상태·대상 확인
   - 1-A: Deployment·파드 조회와 `/readyz` 호출. READY 2/2와 HTTP 200이면 1-B. READY 1/2, 0/2, 연결 실패는 운영 담당자에게 알리고 1-B.
   - 1-A: HTTP 503 `reason: database`이면 운영 담당자에게 알리고 1-B에서 파드 이름 입력 → 2-A 로그 확인 → 3-C.
   - 1-B: 알럿의 `labels.pod`를 `SERO_POD`로 입력해 파드 조회. 파드가 있으면 2-A. NotFound이고 교체 승인·실행 기록이 있으면 5-A. NotFound이고 기록이 없으면 3-C. Forbidden·API 연결 실패는 3-C.
2. 원인 조사 (읽기 전용)
   - 2-A: `describe pod`, 이벤트, 현재·`--previous` 로그, `kube_pod_container_status_restarts_total` 증가량, `kube_pod_container_status_last_terminated_reason`. OOMKilled/137이면 2-B. liveness 실패 후 Killing이면 2-C(프로브 설정). 시작 예외와 종료 Error이면 2-C(최근 배포). DB 연결 오류와 `/readyz` 503이면 3-C. 종료 기록·로그·메트릭이 모두 없으면 3-C.
   - 2-B: 메모리·CPU 제한 대비 사용률(%) 조회. CPU만으로 조치를 고르지 않는다. 최고점 미수집만으로 OOM을 배제하지 않는다.
   - 2-C: `rollout history`, `describe deployment`, JSON 요청 로그의 `event=="request"` 파드·버전별 집계(1분 간격 2회 비교). 같은 정상 버전에서 요청 증가와 OOM이 일치하면 3-A. 새 배포 이후 문제 또는 프로브 변경 일치면 3-B. 원인 구분 불가나 `request logs unavailable`이면 3-C.
3. 조치 선택
   - 3-A: `top nodes`, `describe nodes`, resourcequota, postgres 파드, deployment 조회. 노드 `Allocatable`에서 `Allocated resources`의 requests를 뺀 여유가 추가 2파드의 requests 이상이고 quota·DB 연결 여유가 확인되면 2→4 조치안으로 4. 부족하거나 확인 불가이면 3-C.
   - 3-B: `REVISION` 번호를 `SERO_REVISION`으로 입력(숫자만 허용, `--revision` 조회로 검증). 이미지·설정이 정상 기록과 일치하고 호환되면 롤백 조치안으로 4. 이력 없음·호환성 미확인이면 3-C.
   - 3-C: 담당자 인계. DB 문제는 DB 담당자, quota·노드·권한 제한은 인프라 담당자, 원인 불명·데이터 부족은 운영 담당자에게 확인한 사실·미확인 항목·보류 이유를 전달한다. 근거를 확보하면 2부터 재조사.
4. 승인 후 조치
   - 대상·변경 내용·근거·영향·되돌리기 방법을 운영자가 승인한 조치 하나만 실행. 승인 없음이면 변경 명령 없이 대기. 거절·계획 불일치면 재승인 요청. 실행 오류·사전 조건 변경이면 자동 재실행하지 않고 3-C.
   - 4-A: `scale deployment/order-api --replicas=4`. 성공이면 5-A(정상 4개 기준).
   - 4-B: `rollout undo deployment/order-api --to-revision="$SERO_REVISION"`. `SERO_REVISION`이 비어 있으면 3-B로 돌아간다.
   - 4-C: 새 파드가 준비되지 않을 때만 별도 승인. 파드 수 증가 후 전환 지연이면 `rollout restart deployment/order-api`(처리 용량 일시 감소 영향 포함). 롤백 후 가용 파드 0이면 `delete pods -l app=order-api --wait=true`(서비스 중단 영향 포함). 조건이 없으면 3-C. 실행 후 5-A.
5. 복구 확인
   - 5-A: `rollout status --timeout=180s`, Deployment·파드(UID·READY·RESTARTS), `/readyz`, `POST /orders`(201)와 `GET /orders/{order_id}`(200/PAID). READY 2/2(증가 후 4/4)이고 모두 정상이면 5-B. 새 파드 준비 지연이면 4-C 검토. 실패면 복구 실패로 기록하고 2. 조회 실패면 복구 확인 불가로 3-C.
   - 5-B: 같은 부하에서 11분 관찰. 파드 UID·재시작 횟수 유지, 설정한 수만큼 Ready, 주문 정상, 메모리 지속 상승 없음, 알럿 해제이면 기록 후 종료. 재시작 증가 등은 복구 실패로 2. 관찰 중 파드 교체·부하 중단·조회 실패, 또는 알럿 해제만 확인한 경우는 복구 확인 불가로 3-C.

## 변경 이력 <!-- changelog -->

- 2026-10-22 · [PR #33](https://github.com/team-sero/sero-agent/pull/33) `8ed3e4c10d55` — 주문 API 재시작 대응 런북 v2 신규 추가. 조회 → 확인할 값 → 다음 단계로 조사하고, 승인 후 4번 단계에서만 변경 명령을 실행한다. (결정 배경: `raw/sero-agent/prs/33`)
