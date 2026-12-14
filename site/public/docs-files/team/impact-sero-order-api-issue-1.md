
## 요약 <!-- summary -->

order-api A-1 이슈 중 5fa8eff로 1~3단계와 Dockerfile은 이미 구현됐다. 남은 작업은 4단계 요청 로그(method/path/status/duration_ms), 5단계 OTel(trace_id/span_id), 6단계 메모리 구조, v1(1.4.2) 이미지 태그다. 직접 수정 대상은 order-api app과 root이고, 나머지는 계약과 정책을 소비하는 모듈이다.

## 직접 수정 대상 <!-- direct -->

- `raw/sero-order-api/specs/app` — 4단계: uvicorn access_log=False 상태에서 요청 로그를 직접 남긴다(method, path, status, duration_ms). 5단계: OTel 계측을 적용하고 로그에 trace_id, span_id를 싣는다. 6단계: 처리 중 주문 버퍼와 주문 캐시 메모리 구조를 추가한다. 형식은 B-1, B-2, B-5 기준에 맞춘다. 시작 로그(event=startup)에 버전 출력을 확인한다.
- `raw/sero-order-api/specs/root` — requirements.txt에 OTel 의존성을 추가한다. APP_VERSION 빌드 인자로 v1(1.4.2) 이미지를 빌드해 태그하고, README 진행 단계 4~7을 갱신한다.

## 영향 분석 <!-- impacted -->

- `raw/sero-payment-mock/specs/app` — api:POST /payments 소비 대상(order-api가 호출): order-api의 결제 요청 body {order_id, amount}와 응답(APPROVED/DECLINED/5xx) 판정이 이 계약에 의존한다. 6단계 메모리 구조는 payment-mock 지연(S12)과 연동되어 메모리 증가로 나타난다.
- `raw/sero-testbed/specs/k8s__base` — config:order-api-config(PAYMENT_URL, PAYMENT_TIMEOUT_SECONDS, DB_POOL_MAX, DB_TIMEOUT_SECONDS, LOG_LEVEL), api:/readyz, /healthz, 메모리 limit 512Mi: 신규 설정 키(OTel 엔드포인트 등)가 생기면 ConfigMap에 추가해야 한다. 메모리 구조(6단계)가 limit 512Mi, 평시 버팀·피크 OOM 설계와 맞아야 한다.
- `raw/sero-testbed/specs/k8s__local` — dev 이미지 오버레이 / 이미지 태그: v1(1.4.2) 이미지 태그를 클러스터에 반영하려면 이미지 태그 오버레이를 확인해야 한다.
- `raw/sero-testbed/specs/k6` — api:POST /orders, api:GET /orders/{order_id}: 부하 스크립트가 201/200과 p95 임계값에 의존한다. 요청 로그·OTel 오버헤드와 캐시·버퍼 구조가 응답 시간에 영향을 준다.
- `raw/sero-testbed/specs/k8s__observability` — 로그·트레이스·메트릭 수집 파이프라인(B-2): order-api 로그 필드와 OTel 신호가 수집·대시보드 형식(B-1, B-2, B-5)과 맞아야 한다.
- `raw/sero-testbed/specs/k8s__tools` — alert:OrderApiCpuHigh, alert:OrderApiPodRestarting, file:order-api.json: OOMKilled·재시작과 CPU 알럿이 6단계 메모리 구조와 계측 오버헤드의 영향을 받는다.
- `raw/sero-agent/specs/docs` — api:POST /orders, GET /orders/{order_id}, GET /healthz, GET /readyz 문서: API 계약 문서가 구현과 일치해야 한다. 계약이 바뀌면 갱신이 필요하다.

## 충돌 / 리스크 <!-- risks -->

- **[코드-스펙 갭] 4~6단계 미구현 상태** — 추가 로그 필드 method, path, status, duration_ms는 4단계, trace_id, span_id는 5단계부터 쓸 예정이며 현재 코드에는 없다. 완료 기준의 '결제 실패 시 오류 로그'는 payment_* 이벤트로 충족되나 요청 로그와 OTel은 아직 없다. _(근거: app 스펙: uvicorn access_log=False, '요청 로그는 4단계에서 직접 남긴다', 진행 메모(10/15))_
- **[미합의 사항] B-1, B-2, B-5 형식 기준이 스펙에 없음** — 로그·OTel 형식의 기준이 되는 B 카드 내용이 근거에 없어 현재 로그 스키마와 일치하는지 확인할 수 없다. 현재 extra 키는 허용 목록 외에는 실리지 않는다. _(근거: 이슈 본문 'B-1, B-2, B-5 기준', app 스펙 로그 섹션)_
- **[기타] 6단계 메모리 구조와 OOM 설계 충돌 가능** — 처리 중 주문 버퍼와 주문 캐시의 상한·정책이 스펙에 없다. 메모리 limit 512Mi와 시나리오 중 레플리카와 limit을 바꾸지 않는다는 전제 하에서, 평시는 버티고 피크는 못 버티게 설계되어야 한다. _(근거: k8s/base: '평시는 버티고 피크는 못 버티게 잡은 값', app 스펙: S12가 메모리 증가로 나타나야 함)_
- **[기존 정책 충돌] 결제 타임아웃과 S12 의도** — PAYMENT_TIMEOUT_SECONDS는 결제 지연 3초(S12)가 504가 아닌 메모리 증가로 나타나도록 3초보다 길게(5) 둔 값이다. 값을 임의로 줄이면 시나리오 의도가 깨진다. _(근거: app 스펙 결제사 호출 주석, k8s/base PAYMENT_TIMEOUT_SECONDS=5)_
- **[기타] 버전 태그 불일치 가능성** — 현재 이미지는 dev 태그이고 v1은 1.4.2로 붙인다고 했으나, 클러스터 매니페스트는 이미지 이름만 있고 태그 정책이 근거에 없다. _(근거: 진행 메모 'v1(1.4.2) 태그는 v1이 완성되면 붙임', k8s/base '이미지 sero-order-api')_

## 확인 필요 <!-- questions -->

- [ ] B-1, B-2, B-5의 로그·OTel 형식 기준(필드명, 속성, 샘플링)은 무엇인가?
- [ ] OTel exporter 엔드포인트와 설정 키를 ConfigMap order-api-config에 추가할 것인가?
- [ ] 요청 로그에서 /healthz, /readyz 호출도 기록하는가, 제외하는가?
- [ ] 6단계 처리 중 주문 버퍼와 주문 캐시의 상한, 만료, 증가 패턴을 어떻게 정할 것인가?
- [ ] v1 이미지 태그를 1.4.2로 하고 k8s/local 이미지 오버레이에 어떻게 반영할 것인가?
- [ ] v1(정상 버전) 이후 장애 버전(예: 재시도 S27)과 APP_VERSION 정책은 어떻게 구분하는가?

## 근거(SSOT) <!-- basis -->

- `raw/sero-order-api/specs/app` — 식별자 `A-1`, 식별자 `B-1`, 별칭·의도 'order-api'
- `raw/sero-testbed/specs/k8s__base` — 식별자 `order-api`, 식별자 `payment-mock`, 식별자 `postgres`
- `raw/sero-payment-mock/specs/root` — 식별자 `Dockerfile`, 별칭·의도 'payment-mock root', 별칭·의도 'payment-mock 컨테이너 설정'
- `raw/sero-order-api/specs/root` — 식별자 `Dockerfile`, 식별자 `payment-mock`, 별칭·의도 'order-api 저장소 루트'
- `raw/sero-payment-mock/specs/app` — 별칭·의도 'payment-mock app', 별칭·의도 '결제 목 서버', 별칭·의도 '결제 한도를 바꾸려면'
- `raw/sero-testbed/specs/k6` — 별칭·의도 '주문 부하 테스트', 별칭·의도 '주문 생성·조회 부하를 걸려면', 별칭·의도 '조회 동시 상한을 조정하려면'
- 모델 claude-sonnet-5-5 · 토큰 in 13,387 / out 2,714
