
## 본문 <!-- body -->

## 무엇을 하나
테스트 환경의 가짜 외부 결제사다. 장애는 `POST /admin/config`로 넣고 뺀다.

## 흐름
`POST /payments` 처리 순서는 다음과 같다.
1. `Gate` 진입. `max_concurrency`를 넘으면 거절하지 않고 기다린다.
2. `latency_ms`만큼 기다린다.
3. `random() < error_rate`이면 `{"detail": "payment provider error"}`를 `error_status`로 답한다.
4. `amount`가 `PAYMENT_LIMIT`보다 크면 200, `DECLINED`, `LIMIT_EXCEEDED`.
5. 아니면 200, `APPROVED`, `payment_id`는 `pay_` + uuid4 hex 20자.

지연은 오류·거절 응답 앞에도 적용된다.

## 규칙·한도
* 요청: `order_id` 1~64자, `amount` 0 이상.
* `error_rate` 0~1, 기본 0.
* `error_status` 500~599, 기본 503.
* `latency_ms` 0~60000, 기본 800.
* `max_concurrency` 1 이상, 기본 null(상한 없음).
* `POST /admin/config`는 설정을 통째로 바꾼다. 본문이 없거나 `{}`이면 기본값으로 돌아간다. 변경 시 `Gate.wake()`로 대기 요청을 깨운다.
* `GET /admin/config`는 `FaultConfig`에 `in_flight`, `waiting`을 더해 돌려준다.
* 환경변수: `PAYMENT_LIMIT` 기본 1000000, `LOG_LEVEL` 기본 INFO, `HOST` 기본 0.0.0.0, `PORT` 기본 8090.
* `python -m app`, `workers=1`. 설정은 메모리에만 있다. 재시작하면 기본값으로 돌아간다.
* 이미지: `python:3.13-slim`, uid 10001 비root, `EXPOSE 8090`. 의존성 설치 층을 코드 복사 앞에 둔다.
* 로컬: compose 서비스 `payment-mock`, 이미지 `sero-payment-mock:dev`, 포트 8090:8090. healthcheck `/healthz` 10초 간격, 타임아웃 3초, 재시도 3회.
* 의존성: fastapi 0.142.2, uvicorn[standard] 0.53.0, pydantic-settings 2.15.0.
* 줄바꿈은 LF 고정, `*.bat`만 crlf.
* 계측과 로그 수집은 넣지 않는다. 에이전트가 order-api 쪽 증상만 보고 원인을 짚게 하려는 것이다.
* 관리 API는 시나리오 러너만 부른다. Ingress로 열지 않는다.

장애 시나리오 매핑:
* S11 결제사 5xx: `error_rate`, `error_status`
* S12 결제사 지연: `latency_ms`(예: 3000)
* S13 연결 불가: 설정이 아니라 레플리카 0
* S27 재시도 폭주: `max_concurrency`와 짧은 지연 상승

## 다른 영역과의 관계
* order-api가 호출한다. 거절은 order-api의 402 흐름 확인에 쓴다.
* testbed가 `pg-external` 네임스페이스에 replicas 1, `Recreate`로 올린다. 자세한 내용은 testbed-k8s 문서를 본다.

## 미합의·확인 필요
* 코드 리뷰를 받은 적이 있는지 확인이 필요하다. PR 없는 커밋이다.
* `error_rate` 오류를 order-api가 어떻게 처리하는지는 이 저장소에서 확인되지 않는다.
* `PAYMENT_LIMIT`은 환경변수로만 바뀐다. 관리 API로 바꿀 계획이 있는가?

## 확인 필요 <!-- questions -->

- 이 문서는 더 이상 갱신되지 않습니다: 재구성에서 빠짐(다른 문서로 합쳐짐)
