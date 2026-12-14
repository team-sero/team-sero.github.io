
## 현재 스펙 <!-- spec -->

# order-api (카드 A-1)

배달 서비스 주문 API. FastAPI + uvicorn, `python -m app`으로 실행한다.

## 프로세스
* `workers=1`. 파드 하나에 프로세스 하나.
* uvicorn은 `log_config=None`, `access_log=False`. 요청 로그는 4단계에서 직접 남긴다고 코드 주석에 적혀 있다.
* Dockerfile: `python:3.13-slim`, `tini`가 PID 1(`ENTRYPOINT ["tini", "--"]`), `CMD ["python", "-m", "app"]`. uid `10001`로 실행. `ARG APP_VERSION=dev`를 `ENV APP_VERSION`으로 넣는다. `EXPOSE 8080`.
* 의도: 정상 종료(143)와 OOMKilled(137)를 구분할 근거를 남긴다(Dockerfile 주석).

## 설정(환경변수)
* `SERVICE_NAME`: 기본 `order-api`
* `APP_VERSION`: 기본 `dev`
* `LOG_LEVEL`: 기본 `INFO`
* `HOST`: 기본 `0.0.0.0`
* `PORT`: 기본 `8080`
* `DATABASE_URL`: 기본 `postgresql://order:order@127.0.0.1:5432/orders`
* `DB_POOL_MIN`: 기본 `1`
* `DB_POOL_MAX`: 기본 `10`
* `DB_TIMEOUT_SECONDS`: 기본 `3`. 연결, 커넥션 대기, 쿼리 각각의 제한 시간.
* `PAYMENT_URL`: 기본 `http://127.0.0.1:8090`
* `PAYMENT_TIMEOUT_SECONDS`: 기본 `5`. 결제사 연결, 응답 대기 각각의 제한 시간.
* `POD_NAME`: 로그의 `pod` 값. 없으면 `HOSTNAME`, 둘 다 없으면 `local`.

## API
### `GET /healthz`
* liveness. 200 `{"status":"ok"}`. 외부 의존성은 보지 않는다.

### `GET /readyz`
* readiness. DB에 `SELECT 1`이 되면 200 `{"status":"ready"}`.
* 안 되면 503 `{"status":"not_ready","reason":"database"}`.
* 확인 제한 시간은 커넥션 획득 1초, 쿼리 1초.
* 결제사는 확인하지 않는다. 결제사가 멈췄다고 모든 파드가 트래픽에서 빠지면 주문 조회까지 막히기 때문.

### `POST /orders`
* 입력 `OrderCreate`:
  * `user_id`: 문자열, 길이 1~64
  * `store_id`: 문자열, 길이 1~64
  * `items`: 1~20개. 각 항목은 `menu_id`(문자열, 길이 1~64), `qty`(1~20), `price`(0~1,000,000, 원 단위 단가)
* `total_amount` = 각 `price * qty`의 합.
* `order_id`는 `uuid4()`로 저장 전에 만든다. 저장되지 않는 주문도 로그로 추적하기 위함.
* 처리 순서:
  1. DB에 `SELECT 1`을 먼저 해 본다. 안 되면 결제하지 않는다.
  2. 이때 잡은 커넥션은 반납하고, 결제 대기 중에는 커넥션을 쥐지 않는다.
  3. 결제사 호출.
  4. 승인되면 `status`=`PAID`, `payment_id`와 함께 INSERT.
* 응답:
  * 201: 결제 승인. `Location: /orders/{order_id}` 헤더.
  * 402: 결제 거절. 본문 `{detail:"payment declined", reason, order_id}`.
  * 422: 입력 오류.
  * 502: 결제사 오류 또는 연결 불가. 본문 `{detail:"payment failed", order_id}`.
  * 503: DB 문제. 본문 `{detail:"database unavailable"}`.
  * 504: 결제 시간 초과. 본문 `{detail:"payment timeout", order_id}`.
* 402, 502, 504에는 주문을 저장하지 않는다.
* 결제는 승인됐는데 저장에 실패하면 `order_save_failed`를 남기고(메시지에 `payment_id`) 오류를 그대로 올린다(503 또는 500).

### `GET /orders/{order_id}`
* 200 `Order`(`order_id`, `user_id`, `store_id`, `items`, `total_amount`, `status`, `payment_id`, `created_at`).
* 없으면 404 `{detail:"order not found"}`. DB 문제 503.
* 2단계에 저장된 주문(`CREATED`)은 `payment_id`가 비어 있다.

## 결제사 호출(`Payments`)
* `POST /payments`, 본문 `{order_id, amount}`.
* `httpx.AsyncClient` 하나를 앱 수명 동안 재사용한다(keep-alive). 동기 클라이언트로 바꾸면 이벤트 루프가 멈춘다(S07).
* 재시도는 하지 않는다. 재시도 버전은 S27에서 따로 만든다.
* 판정:
  * 200 + `status`=`APPROVED` + `payment_id` → `payment_id` 반환
  * 200 + `status`=`DECLINED` → `PaymentDeclined`(`reason`, 없으면 `UNKNOWN`) → 402
  * 200이 아니거나, 본문이 예상과 다르면 `PaymentFailed`(`error_type`=`PaymentProviderError`) → 502
  * `httpx.TimeoutException` → `PaymentTimeout`(`error_type`은 예외 이름, 예: `ReadTimeout`) → 504
  * `httpx.TransportError` → `PaymentFailed`(`error_type`은 가장 안쪽 원인 이름, 예: `ConnectionRefusedError`) → 502. S13(연결 불가)과 S16(DNS 실패)을 가르려는 것.
* 주석에 따르면 `PAYMENT_TIMEOUT_SECONDS`를 3초보다 길게 둔 이유는 결제사 지연 3초(S12)가 504가 아니라 메모리 증가로 나타나게 하려는 것.

## DB(`Database`, asyncpg)
* 앱은 DB 없이도 뜬다. `connect_forever`가 백그라운드에서 2초 간격으로 재시도하고, 그동안 readiness만 503.
* 연결되면 `orders` 테이블을 `CREATE TABLE IF NOT EXISTS`로 만든다. 컬럼: `order_id`(UUID PK), `user_id`, `store_id`, `items`(JSONB), `total_amount`(INTEGER, 0 이상), `status`, `payment_id`(nullable), `created_at`(TIMESTAMPTZ, 기본 `now()`).
* 스키마 생성은 `pg_advisory_xact_lock(4102001)`로 직렬화한다.
* 커넥션 문제(`OSError`, `TimeoutError`, `asyncpg.InterfaceError`, `PostgresConnectionError`, `OperatorInterventionError`, `InsufficientResourcesError`)는 `DatabaseUnavailable`로 바꿔 503. 나머지는 500.
* 종료 시 `pool.close()`를 5초 기다리고, 넘으면 `terminate()`.

## 로그
* 한 줄에 JSON 하나, stdout.
* 공통 필드: `ts`, `level`, `service`, `version`, `pod`, `logger`, `message`.
* 추가 필드: `event`, `order_id`, `user_id`, `method`, `path`, `status`, `duration_ms`, `trace_id`, `span_id`, `error_type`. 이 목록에 없는 `extra` 키는 실리지 않는다.
* 예외가 있으면 `exc` 필드.
* 주요 `event`: `startup`, `shutdown`, `db_connect_retry`, `db_connected`, `db_unavailable`, `order_created`, `payment_declined`, `payment_failed`, `payment_timeout`, `order_save_failed`.
* `shutdown` 줄은 SIGTERM일 때만 남고, OOMKilled(SIGKILL)면 남지 않는다.
* 추가 필드 중 `method`, `path`, `status`, `duration_ms`는 4단계, `trace_id`, `span_id`는 5단계부터 쓸 예정(README).

## 변경 이력 <!-- changelog -->

- 2026-10-14 · [push 403c0b6..5fa8eff](https://github.com/team-sero/sero-order-api/commit/5fa8eff206fa7345af91d0c61e5653719dea4bf5) `5fa8eff206fa` — order-api 앱 신규: 설정, JSON 로그, 헬스체크, Postgres(asyncpg), 주문 API, 결제사 호출, Dockerfile (결정 배경: `raw/sero-order-api/pushes/403c0b6-5fa8eff`)
