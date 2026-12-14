
## 요약 <!-- summary -->

A-4는 OOMKilled 반복 재시작을 원인 A(피크 용량 부족, v1+점심 피크)와 원인 B(캐시 만료 누락 v2)로 재현하는 작업이다. 현재 근거상 order-api에는 처리 중 주문 수 비례 메모리 사용이나 캐시 로직이 없고 v2 이미지도 없어 order-api 코드와 testbed 시나리오 절차 변경이 필요하다. 메모리 지표를 구분할 관측 구성과 알럿 규칙은 확인이 필요하다.

## 직접 수정 대상 <!-- direct -->

- `raw/sero-order-api/specs/app` — 원인 A용으로 처리 중 주문 수에 비례해 메모리를 쓰는 동작을 추가한다. 원인 B용으로 만료 없는 주문 캐시가 있는 v2 빌드를 만들며 APP_VERSION 태그는 평범한 버전명으로 한다.
- `raw/sero-testbed/specs/root` — 시나리오별 초기화(부하 중지, baemin 네임스페이스 재생성)와 실행 순서(v1 배포, 평시 부하, 안정 구간, 주입, 원인 B는 v2 배포) 절차를 추가한다. 금지어 규칙을 지켜야 한다.
- `raw/sero-testbed/specs/k8s__base` — v1/v2 이미지 태그 전환 방식을 정하고, 메모리 limit 512Mi가 원인 A 피크에서만 초과되는 값인지 확인한다. limit은 시나리오 중 바꾸지 않는다.
- `raw/sero-testbed/specs/k6` — 평시(CREATE_RATE 10, READ_RATE 4)와 점심 피크(CREATE_RATE=50, READ_RATE=21) 프로파일을 시나리오 절차에 맞춰 사용한다. 필요하면 처리 중 주문 수를 늘릴 방법을 추가한다.

## 영향 분석 <!-- impacted -->

- `raw/sero-testbed/specs/k8s__tools` — alert:OrderApiPodRestarting 알럿 규칙: 반복 재시작이 이 알럿을 발화시킬 수 있다. OOMKilled 사유를 구분하는 규칙은 근거에 없다.
- `raw/sero-testbed/specs/k8s__observability` — Mimir 지표와 Grafana 대시보드: 원인 A와 B의 메모리 추이 차이를 지표로 구분하려면 컨테이너 메모리와 종료 사유 수집이 필요하다. 수집 여부는 근거에 없다.
- `raw/sero-payment-mock/specs/app` — api:POST /payments: 원인 A에서 처리 중 주문이 쌓이는 정도가 결제사 응답 시간에 영향받는다. 평시 설정을 유지해야 한다.
- `raw/sero-order-api/specs/root` — 이미지·compose 빌드: v2 이미지를 별도 태그로 빌드하고 배포한다.

## 충돌 / 리스크 <!-- risks -->

- **[코드-스펙 갭] order-api에 주문 캐시와 요청 비례 메모리 사용이 없음** — 현재 스펙의 order-api는 주문 캐시와 처리 중 주문 수 비례 메모리 로직이 없다. 원인 A와 B 모두 코드 추가가 필요하다. _(근거: order-api app 스펙: workers=1, DB·결제사 호출만 기술, 캐시 언급 없음)_
- **[기존 정책 충돌] 금지어 및 원인 유추 표현 제약** — baemin에 보이는 이름, 라벨, 버전 설명에 oom, leak, inject, scenario, fault, chaos, k6, test를 쓸 수 없다. v2 태그와 캐시 관련 이름도 해당된다. _(근거: testbed root '지켜야 할 것')_
- **[기존 정책 충돌] 메모리 limit과 레플리카 변경 금지** — 원인 A는 limit을 바꾸지 않고 기본값 512Mi로 피크에서만 초과해야 한다. 기본값이 평시 통과와 피크 초과 조건을 충족하는지 실측이 필요하다. _(근거: k8s/base: limits memory 512Mi, '시나리오 중 레플리카와 메모리 limit을 바꾸지 않는다')_
- **[기타] replicas 2와 반복 재시작 시간 기준** — 파드가 2개이고 CrashLoopBackOff 대기가 10초, 20초, 40초로 늘어나므로 10분 안 재시작 확인 기준이 재현 속도에 달려 있다. 원인 B는 평시 부하에서 증가 속도가 느릴 수 있다. _(근거: testbed root: 재시작 대기 10초, 20초, 40초 / 카드 완료 기준 10분)_
- **[기타] order-api 캐시와 메모리 차이의 관측 가능성** — 메모리 지표가 Mimir에 수집되는지 근거에 없다. kube_pod_container_status_last_terminated_reason 같은 종료 사유 지표 수집 여부도 불명이다. _(근거: observability 스펙에 수집 지표 목록 없음)_

## 확인 필요 <!-- questions -->

- [ ] 선행 카드(A-1 order-api, 관측 스택, 알럿 규칙 등)의 완료 여부와 이 카드와의 선행 관계를 확인했는가?
- [ ] 원인 A의 메모리 증가는 어떤 방식(주문당 버퍼 크기 등)으로 구현하고, 512Mi limit에서 평시는 버티고 피크는 못 버티는 값은 얼마인가?
- [ ] 원인 B의 주문 캐시는 어디에 어떻게 구현하고, 어떤 증가율이면 평시 부하에서 10분 안에 OOMKilled가 되는가?
- [ ] v2는 별도 이미지 태그(예: 평범한 버전명)로 하고 APP_VERSION도 같이 바꾸는가? 배포는 이미지 교체 방식인가?
- [ ] v2 코드는 order-api 저장소 한 곳에 플래그 없이 두는가, 별도 브랜치나 빌드 인자로 분리하는가?
- [ ] 점심 피크 부하는 기존 k6 피크 예시(CREATE_RATE=50, READ_RATE=21)를 그대로 쓰는가?
- [ ] 시나리오 초기화와 실행 순서를 스크립트로 자동화하는가, 문서 절차로만 두는가, 어느 저장소에 두는가?
- [ ] 원인 A와 B를 지표로 구분할 때 사용할 지표와 대시보드 패널은 무엇인가?
- [ ] OOMKilled·재시작 확인에 OrderApiPodRestarting 알럿을 쓰는가, 별도 규칙이 필요한가?
- [ ] k6 숫자를 Mimir에 넣지 않는다는 규칙에서 '처리 중 주문 수' 같은 앱 내부 지표는 어떻게 노출하는가?

## 근거(SSOT) <!-- basis -->

- `raw/sero-testbed/specs/k8s__base` — 별칭·의도 'order-api 배포', 별칭·의도 'baemin 기본 매니페스트', 별칭·의도 'Postgres·payment-mock 배포'
- `raw/sero-testbed/specs/k6` — 별칭·의도 'k6 부하 스크립트', 별칭·의도 '주문 부하 테스트', 별칭·의도 '주문 생성·조회 부하를 걸려면'
- `raw/sero-order-api/specs/app` — 식별자 `Alert 1`, 별칭·의도 '주문 API', 별칭·의도 '주문 생성 API 응답 코드를 확인하려면'
- `raw/sero-agent/specs/docs` — 별칭·의도 '주문·결제 API 계약 확인', 별칭·의도 'AI 리뷰 설정 시크릿 확인', 별칭·의도 '참조 저장소 목록 확인'
- `raw/sero-testbed/specs/root` — 식별자 `baemin`, 별칭·의도 '부하·알럿 시험 절차를 알려면'
- `raw/sero-payment-mock/specs/root` — 별칭·의도 '결제 목 배포', 별칭·의도 '장애 시나리오별 설정을 확인하려면', 별칭·의도 'k3s pg-external 배포 규칙을 확인하려면'
- 모델 claude-sonnet-5-5 · 토큰 in 19,840 / out 2,546
