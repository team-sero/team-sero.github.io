
## 본문 <!-- body -->

## 무엇을 하나

이 영역은 배달 주문 서비스를 작은 클러스터에 올리고 장애를 일부러 만들어 알럿이 울리는 상황을 재현한다. `order-api`가 주문을 받고, 가짜 결제사 `payment-mock`이 결제에 답한다. `k6` 부하와 관리 API 설정이 장애를 만들고, Grafana 알럿 규칙이 증상을 웹훅으로 보낸다. 에이전트가 원인을 모른 채 증상만 보고 짚게 하는 것이 설계 전제다.

| 구성 요소 | 역할 | 저장소·식별자 |
|---|---|---|
| order-api (A-1) | 주문 생성·조회, 결제사 호출, Postgres 저장 | `sero-order-api`, `POST /orders`, `GET /orders/{order_id}`, `/healthz`, `/readyz` |
| payment-mock | 가짜 외부 결제사. 승인·거절·오류·지연 | `sero-payment-mock`, `POST /payments`, `GET /admin/config`, `POST /admin/config` |
| Postgres | 주문 저장 | `orders` 테이블, StatefulSet `postgres` |
| k8s 매니페스트 (A-2) | 네임스페이스, 배포, 로컬 묶음 | `sero-testbed` `k8s/base`, `k8s/local` |
| 부하 스크립트 (A-3) | 주문 생성·조회 부하 | `k6/orders.js` |
| 알럿 규칙·수신기 (A-4~A-6) | 알럿 규칙 등록, 임시 웹훅 수신 | `k8s/tools/alert-rules/order-api.json`, `alert-receiver` |

## 흐름

클라이언트(k6)가 주문을 보내면 order-api가 DB를 확인하고 결제사를 부른 뒤 저장한다. 장애는 이 경로의 한 지점을 흔들어 만든다. 아래 순서는 정상 주문 한 건의 흐름이다.

1. k6가 `POST /orders`를 보낸다. 앱 요청처럼 보이는 User-Agent를 쓴다. 에이전트가 부하 시험임을 알아채지 못하게 하기 위해서다.
2. order-api가 `SELECT 1`로 DB를 먼저 확인한다. 저장 못 할 주문을 결제하지 않으려는 것이다.
3. 잡은 커넥션을 반납하고 결제사에 `POST /payments`를 보낸다. 결제 대기 중 커넥션을 쥐면 풀이 바닥나기 때문이다.
4. payment-mock이 `Gate` 통과, 지연, 오류율, 한도 검사를 거쳐 답한다. 설정으로 장애를 넣고 뺀다.
5. 승인되면 order-api가 `PAID`로 INSERT하고 201을 준다. 거절·오류는 저장하지 않는다.
6. Grafana 규칙이 지표를 보고 웹훅으로 `alert-receiver`에 알린다. 시험에서 알럿 전달만 확인하려는 것이다.

| 경우 | 결과 | 이유 |
|---|---|---|
| 결제 `APPROVED` | 201 | 정상 |
| 결제 `DECLINED` | 402, 저장 안 함 | 한도 초과 등 거절 |
| 결제사 오류·연결 불가 | 502, 저장 안 함 | `PaymentFailed` |
| 결제 시간 초과 | 504, 저장 안 함 | `PaymentTimeout` |
| DB 불가 | 503 | `DatabaseUnavailable` |
| 승인 후 저장 실패 | `order_save_failed` 로그, 503 또는 500 | 취소 로직 없음 |

## 규칙·한도

값은 "평시는 버티고 피크는 못 버티게" 잡혀 있다. 시나리오 중에 바꾸면 새 배포 버전이 남아 정답이 드러난다.

### order-api·k8s

| 항목 | 값 | 이유·근거 |
|---|---|---|
| replicas | 2 | 시나리오 중 변경 금지 |
| 메모리 limit | 512Mi (request 128Mi) | 시나리오 중 변경 금지 |
| CPU limit | 1코어 (request 100m) | 스로틀링이 메모리 계산을 틀어서 |
| `progressDeadlineSeconds` | 180 | 기본 10분은 Alert 4 시연이 길어서 |
| RollingUpdate | `maxUnavailable: 0`, `maxSurge: 1` | 배포 중에도 2개 서비스 |
| readinessProbe | `/readyz` (DB만 확인) | DB 실패 시 트래픽에서만 제외 |
| livenessProbe | `/healthz`, 넉넉한 값 | 피크 때 재시작이 OOMKilled와 섞이지 않게 |
| `PAYMENT_TIMEOUT_SECONDS` | 5 | 결제 지연 3초(S12)가 504가 아니라 메모리 증가로 나타나게 |
| `DB_POOL_MAX` / `DB_TIMEOUT_SECONDS` | 10 / 3 | ConfigMap `order-api-config` |
| `/orders` 입력 | `items` 1~20, `qty` 1~20, `price` 0~1,000,000 | 근거 없음 (⚠확인 필요) |
| 프로세스 | `workers=1`, `tini` PID 1 | 메모리 계산, 143과 137 구분 |

### payment-mock

| 항목 | 값 | 이유·근거 |
|---|---|---|
| `error_rate` | 0~1, 기본 0 | S11 |
| `error_status` | 500~599, 기본 503 | S11 |
| `latency_ms` | 0~60000, 기본 800 | S12 (예: 3000) |
| `max_concurrency` | 1 이상, 기본 null | S27 재시도 폭주. 초과 요청은 거절 않고 대기 |
| `PAYMENT_LIMIT` | 기본 1000000원 | 초과 시 `DECLINED`, `LIMIT_EXCEEDED` |
| 배포 | replicas 1, strategy `Recreate`, `workers=1` | 설정이 프로세스 메모리에만 있어서 |
| 연결 불가(S13) | 설정이 아닌 레플리카 0 | 설정으로 만들 수 없음 |

`POST /admin/config`는 통째로 교체한다. 보내지 않은 항목은 기본값이 된다. 재시작하면 설정이 기본값으로 돌아간다.

### k6·알럿

| 항목 | 값 | 이유·근거 |
|---|---|---|
| 평시 | `CREATE_RATE` 10, `READ_RATE` 4 | 기본값 |
| CPU 과부하 | `READ_RATE=2200`, `READ_MAX_VUS=40`, `DURATION=5m` | 동시 요청을 묶어야 타임아웃 없이 CPU만 limit에 붙는다 |
| 재시작 시험 | `kill 1`을 2분 간격으로 한 번씩 | 연속하면 대기가 10, 20, 40초로 늘어남 |
| 수집 주기 | 15초 | OOM 직전 상승을 여러 점 찍으려고 |
| 알럿 규칙 uid | `order-api-cpu-high`, `order-api-pod-restarting` | 다시 넣으면 그 자리에서 바뀜 |
| 규칙 등록 헤더 | `X-Disable-Provenance: true` | 빼면 화면에서 못 고침 |

## 다른 영역과의 관계

관측 스택(B 영역)과 이어진다. 에이전트가 읽는 지표·대시보드에 원인이 드러나지 않게 하는 규칙이 이 영역에 걸려 있다.

| 영역 | 이어지는 계약(API·이벤트·설정·알럿) | 영향 |
|---|---|---|
| 관측 (B-0, B-2) | Mimir 수집 15초, 대시보드 `sero-order-api` | 알럿 규칙이 이 지표를 본다 |
| 알럿 수신 (B-10) | 웹훅 `sero-webhook` → `alert-receiver` | 받는 서버가 생기면 수신기를 지운다 |
| 에이전트 | `baemin` 네임스페이스만 조회 | `pg-external`, chaos-mesh 지표는 수집 제외 |
| 이름 규칙 | 금지어 oom, leak, inject, scenario, fault, chaos, k6, test | baemin 이름·라벨·버전 설명과 알럿 이름·요약에 쓰지 않는다 |

## 미합의·확인 필요

- payment-mock `error_rate` 오류를 order-api가 어떻게 처리하는지, 거절을 402로 바꾸는지 payment-mock 저장소에서는 확인되지 않는다. (⚠확인 필요)
- `pg-external`에 올릴 payment-mock 매니페스트와 이미지 레지스트리 배포 경로가 어디에 있는지 확인이 필요하다. (⚠확인 필요)
- `PAYMENT_LIMIT`을 관리 API로 바꿀 계획이 있는지 확인이 필요하다. (⚠확인 필요)
- `POST /orders`는 결제 승인 후 저장에 실패해도 결제 취소가 없다. 의도된 재현 대상인지 확인이 필요하다. (⚠확인 필요)
- order-api 진행 단계 7번(`Dockerfile과 v1 이미지`)이 완료인지 확인이 필요하다. (⚠확인 필요)
- `OrderApiPodRestarting` 임계값은 1.5 초과이고 대시보드 패널 4의 임계 색상은 1과 2다. 의도된 차이인지 확인이 필요하다. (⚠확인 필요)
- `k8s/local`에 `alert-receiver`가 빠진 것이 의도된 분리인지 확인이 필요하다. (⚠확인 필요)
- 알럿 규칙·웹훅의 수동 절차를 서버 단계에서 자동화할 계획이 있는지 확인이 필요하다. (⚠확인 필요)
- 카드 A-4~A-8 중 이번 raw에 직접 근거가 없는 장애 시나리오·초기화 관리 절차는 확인되지 않았다. (⚠확인 필요)
- payment-mock과 order-api, testbed 커밋은 모두 PR·리뷰 없이 올라왔다. 리뷰 여부 확인이 필요하다. (⚠확인 필요)

## 확인 필요 <!-- questions -->

- payment-mock error_rate 오류 시 order-api 처리와 402 변환 여부는?
- pg-external payment-mock 매니페스트와 이미지 배포 경로는 어디에 있는가?
- PAYMENT_LIMIT을 관리 API로 바꿀 계획이 있는가?
- 결제 승인 후 저장 실패 시 취소 로직 부재는 의도된 재현 대상인가?
- order-api README 7번 단계 v1 이미지 빌드·태그가 끝났는가?
- OrderApiPodRestarting 임계 1.5와 대시보드 패널 4 임계 색상 1·2의 차이는 의도인가?
- k8s/local에서 alert-receiver 제외는 의도인가?
- 알럿 규칙·웹훅 수동 절차를 서버 단계에서 자동화할 계획이 있는가?
- 카드 A-7(배포 실패), A-8(시나리오·초기화 관리)의 구체 절차는 어디에 있는가?
- 세 저장소 커밋이 모두 리뷰 없이 올라왔는데 사후 리뷰가 있었는가?
