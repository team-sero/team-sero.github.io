
## 요약 <!-- summary -->

A-1은 order-api의 남은 단계(4 요청 로그, 5 OTel, 6 메모리 구조)와 v1(1.4.2) 이미지 빌드를 마무리하는 작업이다. 주문·결제·헬스체크와 Dockerfile은 5fa8eff에 이미 구현돼 있어, 직접 수정 범위는 sero-order-api의 app과 root에 한정된다. 소비자(k6, k8s base, payment-mock)는 계약이 유지되는 한 영향이 작지만, OTel 형식 기준인 B-1·B-2·B-5는 선행 상태를 알 수 없다.

## 직접 수정 대상 <!-- direct -->

- `raw/sero-order-api/specs/app` — 4단계: uvicorn access_log=False·log_config=None 상태에서 요청 로그를 직접 남기고 method, path, status, duration_ms 필드를 채운다. 5단계: OTel 계측을 적용해 trace_id, span_id를 로그에 싣는다. 6단계: 처리 중 주문 버퍼와 주문 캐시 메모리 구조를 추가한다. 시작 로그(startup)에 APP_VERSION을 출력하는지 확인·보완한다.
- `raw/sero-order-api/specs/root` — OTel 의존성을 requirements.txt에 추가한다. APP_VERSION=1.4.2 빌드 인자로 v1 이미지를 만들고 태그를 붙인다. 진행 단계 README를 갱신한다.

## 영향 분석 <!-- impacted -->

- `raw/sero-payment-mock/specs/app` — order-api가 api:POST /payments를 호출 (요청 {order_id, amount}, 응답 status APPROVED/DECLINED): 결제 호출 계약이 바뀌지 않으면 영향은 없다. OTel 계측으로 trace 헤더가 전파될 수 있으나 payment-mock은 계측을 하지 않는다.
- `raw/sero-testbed/specs/k8s__base` — config:order-api-config(PAYMENT_URL, PAYMENT_TIMEOUT_SECONDS, DB_POOL_MAX, DB_TIMEOUT_SECONDS, LOG_LEVEL), 이미지 sero-order-api, /readyz·/healthz 프로브: OTel 설정 환경변수가 추가되면 매니페스트에 반영해야 한다. 메모리 구조(버퍼·캐시) 추가는 memory limit 512Mi와 직결된다. 이미지 태그는 v1에 맞춰야 한다.
- `raw/sero-testbed/specs/k8s__local` — dev 이미지 오버레이로 base를 불러 씀: v1(1.4.2) 태그 이미지를 클러스터에서 쓰려면 오버레이 이미지 태그를 바꿔야 할 수 있다.
- `raw/sero-testbed/specs/k6` — api:POST /orders(201 기대), api:GET /orders/{order_id}(200 기대): 요청 로그·OTel·캐시 추가 후에도 응답 코드·본문이 유지되어야 하고, 지연이 늘면 p(95) threshold(생성 2000ms, 조회 1000ms)에 영향이 있다.
- `raw/sero-testbed/specs/k8s__observability` — OTel 계측 데이터와 로그 형식(B-2)을 수집·표시: order-api가 내보내는 계측·로그 필드가 대시보드·수집 구성과 맞아야 한다.
- `raw/sero-testbed/specs/k8s__tools` — alert:OrderApiCpuHigh, alert:OrderApiPodRestarting, order-api.json 대시보드: 메모리·재시작 동작이 바뀌면 알럿 조건과 대시보드 해석에 영향을 줄 수 있다.

## 충돌 / 리스크 <!-- risks -->

- **[코드-스펙 갭] 4~6단계 미구현 상태** — 요청 로그(method, path, status, duration_ms)와 trace_id, span_id는 필드만 정의돼 있고 실제 기록은 아직 없다. 메모리 구조(주문 버퍼, 캐시)도 미구현이다. 완료 기준의 '오류 로그 기록'은 payment_* 이벤트로 일부만 충족된다. _(근거: app 스펙: '4단계, 5단계부터 쓸 예정'; 카드 진행 메모: 4~6단계 남음; root 스펙 진행 단계 4~6 미완료)_
- **[미합의 사항] 로그·OTel 형식 기준(B-1, B-2, B-5) 미확인** — 이슈가 B-1, B-2, B-5를 형식 기준으로 지정하지만 해당 카드의 확정 내용이 근거에 없다. 현재 로그 필드와 일치하는지 알 수 없다. _(근거: 이슈 본문 'JSON 로그와 OTel 계측 적용 (형식은 B-1, B-2, B-5 기준)'; 색인에 B 카드 스펙 없음)_
- **[기타] 메모리 구조와 limit 512Mi 충돌 가능성** — 메모리 증가 시나리오(S12 등)를 의도한 구조로 보이나, 버퍼·캐시 크기와 한도가 정해지지 않아 평시 OOMKilled 위험이 있다. _(근거: k8s/base: limits memory 512Mi, '평시는 버티고 피크는 못 버티게'; app 스펙: PAYMENT_TIMEOUT_SECONDS 주석(S12 메모리 증가))_
- **[기타] 완료 기준과 DB 의존 동작** — readiness는 DB만 확인하고 주문 생성은 DB SELECT 1을 먼저 한다. 결제 성공 후 저장 실패 시 결제는 승인됐는데 주문이 없는 상태가 되어 payment_id는 로그에만 남는다. _(근거: app 스펙: 'order_save_failed를 남기고(메시지에 payment_id) 오류를 그대로 올린다')_
- **[기타] v1 버전 표기 불일치 가능성** — APP_VERSION 기본값은 dev이고 현재 태그는 dev이며, v1 태그는 1.4.2로 예정돼 있다. 이슈 제목의 v1과 1.4.2의 관계가 문서상 명확하지 않다. _(근거: 진행 메모(10/15): 'v1(1.4.2) 태그는 v1이 완성되면 붙임'; Dockerfile ARG APP_VERSION=dev)_

## 확인 필요 <!-- questions -->

- [ ] B-1, B-2, B-5의 로그·OTel 형식 기준은 확정되었는가, 선행 미완료라면 어떤 형식을 임시로 따를 것인가?
- [ ] 카드 A-1의 선행 카드(B-1, B-2, B-5 등)가 있다면 무엇이며 병합 상태는 어떠한가?
- [ ] OTel 수집기 엔드포인트와 export 대상 설정 키(환경변수)는 무엇으로 정할 것인가?
- [ ] 6단계 메모리 구조의 처리 중 주문 버퍼와 주문 캐시의 크기·만료·제거 정책은 어떻게 정할 것인가?
- [ ] 요청 로그에 /healthz, /readyz 프로브 요청도 포함할 것인가?
- [ ] v1 이미지의 APP_VERSION 값은 1.4.2로 확정인가, 이미지 태그와 같은 값을 쓰는가?
- [ ] 결제 실패 시 오류 로그의 event와 error_type 표기는 현재 payment_declined, payment_failed, payment_timeout 그대로 유지하는가?
- [ ] 완료 기준의 '클러스터에서 정상 응답' 검증은 어느 환경(k3d 로컬 vs k3s 서버)에서 하는가?

## 근거(SSOT) <!-- basis -->

- `raw/sero-order-api/specs/app` — 식별자 `A-1`, 식별자 `B-1`, 별칭·의도 'order-api'
- `raw/sero-testbed/specs/k8s__base` — 식별자 `order-api`, 식별자 `payment-mock`, 식별자 `postgres`
- `raw/sero-payment-mock/specs/root` — 식별자 `Dockerfile`, 별칭·의도 'payment-mock root', 별칭·의도 'payment-mock 컨테이너 설정'
- `raw/sero-order-api/specs/root` — 식별자 `Dockerfile`, 식별자 `payment-mock`, 별칭·의도 'order-api 저장소 루트'
- `raw/sero-payment-mock/specs/app` — 별칭·의도 'payment-mock app', 별칭·의도 '결제 목 서버', 별칭·의도 '결제 한도를 바꾸려면'
- `raw/sero-testbed/specs/k6` — 별칭·의도 '주문 부하 테스트', 별칭·의도 '주문 생성·조회 부하를 걸려면', 별칭·의도 '조회 동시 상한을 조정하려면'
- 모델 claude-sonnet-5-5 · 토큰 in 13,569 / out 2,837
