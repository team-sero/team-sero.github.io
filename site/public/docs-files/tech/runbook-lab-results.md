# 런북 v2 전체 분기 재현 기록

실제 로컬 k3d-sero에서 실행했다. 원본 서비스 저장소는 변경하지 않고 실험용 이미지와 주입 절차를 local-references에 보관했다. 수동으로 추가한 복구 조치도 숨기지 않고 기록했다.

## 검증 결과

| 분기 | 시험 | 증거 |
|---|---|---|
| 1-impact-down: Ready 부족/HTTP 비정상 즉시 전달 | db | 기록 |
| 1-impact-ready: Ready·readyz 정상이어도 원인 조사 지속 | scale | 기록 |
| 1-target-present: 실제 재시작·종료 기록 | scale | 기록 |
| 1-target-missing: 실제 알럿 파드 소멸·현재 사유 질의 빈 결과 | missing-target | 기록 |
| 1-target-approved-replacement: 승인된 조치로 교체된 파드→새 UID 기준 복구 검증 | scale+rollback | 기록 |
| 1-query-error: 질의 오류를 정상으로 해석하지 않음 | query-error | 기록 |
| 2-capacity: OOM·같은 정상 버전·부하와 사용량 관계 | scale | 기록 |
| 2-version: 같은 부하·4파드에서도 새 버전 OOM | rollback | 기록 |
| 2-probe: 실제 프로브 실패→종료 | probe | 기록 |
| 2-startup-error: 새 배포의 실제 시작 예외 | app-error | 기록 |
| 2-dependency: DB 장애·readiness 실패·재시작 비증가 | db | 기록 |
| 3-scale: 승인된 증설 후 같은 부하 안정 | scale | 기록 |
| 3-scale-transition: 증설 전환 미완료→정상 버전 재배치 | scale-transition-action | 기록 |
| 3-no-capacity: 실제 quota admission 거부→에스컬레이션 | escalation | 기록 |
| 3-rollback: 실제 정상 revision 복원 | rollback | 기록 |
| 3-rollback-transition: 가용0·복원 지연→추가 승인 파드 재생성 | rollback-transition-action | 기록 |
| 3-approval-missing-or-invalid: 승인 기록 없음/형식 오류→실행 차단 | approval-guards | 기록 |
| 3-permission: 실제 RBAC 권한 거부→인계 | permission-denied | 기록 |
| 3-no-target-data: 대상 소멸/조회 불가→인계 | missing-target | 기록 |
| 4-recovered: 동일 부하11분·목표Ready·카운터유지·주문정상·알럿해제 | scale+rollback | 기록 |
| 4-recurrence: 4파드에도 재시작 반복→복구 아님·재조사 | rollback | 기록 |
| 4-inconclusive: 파드 교체·부하 중단을 복구 증거로 오인하지 않음 | verification-guards | 기록 |

## 지속 장애와 조치

- 증설: 1.5.0·2개·초당12건에서 실제 OOM 반복. 4개로 증설했으나 기존 backoff 때문에 전환이 지연되어 같은 정상 이미지의 순차 재시작을 추가했다. 그 후 같은 k6 프로세스·같은 도착률에서 11분 이상 Ready·UID·재시작 횟수 유지, 매 관찰 주문 생성/조회, 알럿 해제를 확인했다. 단순 scale 명령만으로 즉시 복구됐다고 보고하지 않는다.
- 롤백: 1.5.1은 4개에서도 실제 OOM 반복. 정상 revision 복원 중 가용0/배치 지연이 발생해 파드 재생성을 추가한 뒤 같은 부하에서 11분 이상 검증했다. rollout undo 단독 성공으로 복구를 판정하지 않았다.
- 에스컬레이션: 독립 Deployment의 동일 정상 코드 용량 부족 + namespace pods quota3(DB1+API2), limits.memory1536Mi(DB512+API1024). 실제 server-side dry-run admission이 추가 파드를 거부했다(거부 확인용 객체는 생성되지 않음). 이전 revision이 없다는 실제 rollout undo 오류도 확인했다. 파드·메모리 증설과 등록된 이전 revision 복원이 모두 불가하므로 인계 대상으로 분류했다.

## 해석과 검증 범위

초기 일괄 실행은 DB 복원 직후 실제 HTTP503으로 중단됐다. 실패 기록을 보존하고 실제 HTTP 준비 확인을 추가한 뒤 DB와 이후 시험을 개별 재실행해 통과했다. 처음부터 한 번에 모두 성공한 것으로 보고하지 않는다.

OOM·프로브 실패·시작 예외·DB 장애·대상 소멸·질의 오류는 각 실제 시험의 원본으로 확인했다. 인계는 온콜 판단과 전달할 근거 작성이며 Slack 전송이나 S.E.R.O 사건/승인/실행기가 구현됐다는 뜻이 아니다. 증설·롤백의 장기 동일부하 관찰과 나머지 분기의 재현/복원 smoke 검증을 구분한다. 사람 검토 전 draft 상태다.
원인·정답·주입 코드가 있는 이 실험 디렉터리를 운영 조사 Agent 컨텍스트에 넣지 않는다. 일반 요청 로그와 정상 배포 버전만 관측 대상에 노출한다.

## 재현

실행 방법. 전체는 `python3 local-references/runbook_example/runbook-lab/full_suite.py`, 개별 시험은 `--case scale`, `rollback`, `escalation`, `probe`, `db`, `app-error`, `missing-target`, `query-error`로 선택한다. 실제 실패는 예외로 중단한다. `missing-target`은 앞 증설 시험의 실제 과거 대상 기록이 필요하다.

원본 v1과 처음 v2 검증 기록은 보존했다. 런북 v2 SHA256: 5cf0068873b89b939b475fb632531159fb5ce20e7873d5b21c4866c4590b14de

## 최종 정상 회귀와 정리

- 시작 오류 배포 복원 후 파드 2개·초당 4건에서 688초 관찰했다. 파드 UID·재시작0·Ready·주문201/200을 유지했고 프로브/시작 오류 알럿의 실제 해제도 확인했다.
- 에스컬레이션은 별도 초기 상태로 재시험했다. 이전 Deployment·ReplicaSet·이력은 pre-isolation-*에 보관하고, 현재 Deployment에 revision1만 있음을 확인했다. 실제 메모리·파드 quota 거부와 이전 revision 없음 오류를 함께 확인했다. 인계 상태를 자동 복구 성공으로 표시하지 않았다.
- 원본 dev 이미지 복원 때 클러스터에 이미지가 없어 ImagePullBackOff가 발생했다. Docker의 기존 dev 이미지를 재가져온 뒤 배포 완료와 readyz200·주문201/200 PAID를 확인했다. DB·볼륨은 삭제하지 않았다.
- 세 서비스 원본 저장소 파일은 변경하지 않았다.

## 문서 가독성 보완

Ready 출력 해석 표와 실제 DB 장애 관측을 추가하고, 조회·판단·실행을 분리했다. 롤백 전 4파드 시험을 필수 조건에서 제거했다. 이력 번호 파일은 승인 증빙이 아니며, 복원 상세 조회와 실행을 별도 단계로 나눴다. 순차 재시작·전체 파드 재생성은 별도 승인 추가 대응으로 분리했다. 이번 수정은 문서 및 명령 분리의 정적 확인이며 클러스터 재시험은 수행하지 않았다.

기본 주문 API 파드 수를 2개로 명시했다. 롤백 이력 번호 파일 의존을 제거하고 현재 이력 조회·번호 입력·승인 대기·별도 실행으로 절차를 정리했다. 변경한 셸 구문의 문법만 확인했으며 이번 문서 보완 후 클러스터 재시험은 하지 않았다.

## 2026-10-21 온콜 절차 재구성

런북은 조회 명령·확인할 값·다음 단계 및 승인 후 조치만 남겼다. 기본 파드 수는 2개다. 시험 당시 DB 중단은 두 API NotReady·readyz503(database)·API 재시작 비증가였고, 롤백 시험의 정상 revision은 3이었다. 이 값은 당시 관측이며 현재 이력 번호로 고정하지 않는다. 메모리 파생 이미지·요청 로그·실제 배포 시각의 수집 범위는 기존 실행 기록과 실험 안내를 따른다.

이번 확인: bash/zsh 명령 구문, Markdown 코드 블록, 단계 참조, 조사 구간에 변경 명령이 없는지, 원본·공유본·ZIP 일치. 클러스터를 켜거나 장애를 재실행하지 않았다. 이전 원인별 실행 증거는 유지하되, 재작성한 문서 전체를 새로 실행 검증했다고 해석하지 않는다. 운영 담당자의 직접 인계·승인 확인은 런북 절차이며 제품 승인 기능의 시험 결과가 아니다.
