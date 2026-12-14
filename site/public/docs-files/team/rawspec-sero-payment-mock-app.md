
## 현재 스펙 <!-- spec -->

# payment-mock app

## 역할
테스트 환경의 가짜 외부 결제사다. order-api 의 결제 요청에 승인이나 거절로 답한다. 장애는 관리 API 설정으로 넣고 뺀다.

## 실행
* `python -m app` 으로 uvicorn 을 띄운다. `workers=1` 이다.
* 설정이 프로세스 메모리에만 있어 워커가 여러 개면 일부에만 적용되기 때문이다.

## 환경변수 (`Settings`)
* `PAYMENT_LIMIT`: 1회 결제 한도(원), 기본 `1000000`
* `LOG_LEVEL`: 기본 `INFO`
* `HOST`: 기본 `0.0.0.0`
* `PORT`: 기본 `8090`

## POST /payments
* 요청: `{"order_id": str, "amount": int}`
  * `order_id` 는 1~64자이다.
  * `amount` 는 0 이상이다.
* 처리 순서:
  1. `Gate` 에 들어간다. `max_concurrency` 를 넘으면 거절하지 않고 기다린다.
  2. `latency_ms` 만큼 기다린다. 기본 800ms 이다.
  3. `random() < error_rate` 이면 `{"detail": "payment provider error"}` 를 `error_status` 로 답한다.
  4. `amount` 가 `PAYMENT_LIMIT` 보다 크면 200 으로 `status` 는 `DECLINED`, `reason` 은 `LIMIT_EXCEEDED` 이다.
  5. 아니면 200 으로 `status` 는 `APPROVED` 이고 `payment_id` 는 `pay_` 뒤에 uuid4 hex 20자이다.
* 응답 `PaymentResult`: `status`, `order_id`, `amount`, `payment_id`, `reason`
* 지연은 오류 응답과 거절 응답 앞에도 적용된다.

## GET /admin/config
현재 `FaultConfig` 값에 `in_flight`(처리 중 결제 수), `waiting`(상한 때문에 기다리는 결제 수)를 더해 돌려준다.

## POST /admin/config
* 설정을 통째로 바꾼다. 보내지 않은 항목은 기본값이 된다.
* 본문이 없거나 `{}` 이면 기본값으로 돌아간다.
* 항목과 범위:
  * `error_rate`: 0~1, 기본 0
  * `error_status`: 500~599, 기본 503
  * `latency_ms`: 0~60000, 기본 800
  * `max_concurrency`: 1 이상, 기본 null(상한 없음)
* 변경 시 로그를 남기고 `Gate.wake()` 로 기다리던 요청을 깨운다.
* 응답은 `GET /admin/config` 와 같은 형태이다.

## GET /healthz
`{"status": "ok"}` 를 돌려준다.

## Gate
* `in_flight` 와 `waiting` 을 센다.
* 상한은 `enter` 때마다 새로 읽는다.
* `leave` 는 `notify_all` 을 부른다.
* S27 재시도 폭주의 대기열 역할이다.

## 변경 이력 <!-- changelog -->

- 2026-10-09 · [push 04d04c8..04d04c8](https://github.com/team-sero/sero-payment-mock/commit/04d04c86783fca34d08f839791947276eacead4a) `04d04c86783f` — FastAPI 앱을 추가했다. POST /payments, GET /admin/config, POST /admin/config, GET /healthz 를 제공한다. 환경변수 설정과 동시 처리 상한 Gate 도 포함한다. (결정 배경: `raw/sero-payment-mock/pushes/04d04c8-04d04c8`)
