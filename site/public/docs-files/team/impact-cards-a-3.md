
## 요약 <!-- summary -->

A-3 카드 범위(k6 주문 생성/조회 스크립트, 클러스터 밖 실행, baemin 안에 부하 리소스 없음)는 sero-testbed 의 k6/orders.js 로 상당 부분 이미 구현됨. 남은 것은 평시/피크 프로세스 분리와 러너 연동, 실행별 결과 저장, 재현 허용 오차 명시, 7:3 비율 입력 방식이다. 러너는 '앞으로 더할 것'이라 미구현이며 선행 여부가 불명확하다.

## 직접 수정 대상 <!-- direct -->

- `raw/sero-testbed/specs/k6` — 실행별 요청 수·오류율·지연 결과를 저장(예: --summary-export/--out)하고 프로파일·시각을 함께 기록하는 방식 추가. 평시(계속 켬)와 피크(추가분만, 러너가 켜고 끔) 프로파일을 분리. 생성:조회 비율 7:3 지정을 CREATE_RATE/READ_RATE 로 계산할지 비율 입력을 둘지 정하고, 목표 요청량 재현 허용 오차를 명시.
- `raw/sero-testbed/specs/root` — '부하와 알럿 절차'에 평시/피크 분리 실행, 피크 유지·내렸다 재적용 검증 절차, 결과 저장 위치, 반복 재현 허용 오차를 반영. 구성의 '앞으로 더할 것(러너)'과 연결.

## 영향 분석 <!-- impacted -->

- `raw/sero-order-api/specs/app` — k6 가 소비하는 api:POST /orders, api:GET /orders/{order_id}: 부하 증가 시 201/402/502/503/504 응답 분포와 DB 풀(DB_POOL_MAX)·결제 대기에 영향. 피크 설정 시 오류율 기준에 반영.
- `raw/sero-payment-mock/specs/app` — order-api 가 호출하는 api:POST /payments, config:latency_ms/error_rate/max_concurrency: 주문 생성 부하는 결제 호출로 이어져 payment-mock 지연·동시성 설정이 오류율·지연 결과에 영향.
- `raw/sero-testbed/specs/k8s__base` — order-api replicas 2, cpu/memory limit, 프로브 설정: 평시는 버티고 피크는 못 버티게 잡은 값이라 프로파일 요청량과 맞물림. 시나리오 중 레플리카·메모리 limit 변경 금지 정책 공유.
- `raw/sero-testbed/specs/k8s__observability` — Mimir/Grafana 지표 수집(order-api 지표): 부하 영향은 order-api 지표로 관측됨. 'k6 숫자는 Mimir 에 넣지 않는다' 정책과 결과 저장 방식이 충돌하지 않아야 함.
- `raw/sero-testbed/specs/k8s__tools` — alert:OrderApiCpuHigh, alert:OrderApiPodRestarting: 피크 부하가 알럿 발생 조건이 되며, 유지·해제 타이밍이 알럿 상태에 영향.

## 충돌 / 리스크 <!-- risks -->

- **[기존 정책 충돌] baemin 안에 부하 도구 리소스 금지** — 완료 기준과 root 스펙의 금지어(k6, test 등)·클러스터 밖 실행 규칙을 지켜야 함. 러너나 결과 저장이 baemin 에 리소스·라벨을 만들면 위반. _(근거: root: 'baemin에 보이는 이름, 라벨, 버전 설명에 금지어를 쓰지 않는다: ... k6, test'; k6 User-Agent 는 앱처럼 위장)_
- **[코드-스펙 갭] 카드 요구 대비 k6 스크립트 부분 구현** — constant-arrival-rate 와 생성/조회 분리는 구현됨. 7:3 비율 입력, 평시/피크 프로세스 분리, 결과 저장, 재현 허용 오차는 스펙에 없음. 기본값 10:4 는 7:3 과 다름. _(근거: k6 스펙: CREATE_RATE 기본 10, READ_RATE 기본 4, 실행 예는 수동 k6 run)_
- **[코드-스펙 갭] 러너 미구현** — 피크를 러너가 켜고 끈다는 요구는 러너에 의존하나 root 스펙에서 러너는 '앞으로 더할 것'. _(근거: root: '앞으로 더할 것: Loki, Tempo, 러너, 서버용 설정')_
- **[기타] 요청량 재현성과 dropped 반복** — READ_MAX_VUS 초과 시 줄을 세우지 않고 dropped 로 버려 서버가 못 따라가면 목표 요청량이 재현되지 않을 수 있음. 생성 쪽도 maxVUs 한계 있음. 허용 오차 정의 시 dropped 처리 필요. _(근거: k6 스펙: '서버가 못 따라가면 줄을 세우지 않고 dropped로 버린다')_
- **[데이터 급증·대량 처리] 주문 데이터 누적** — 반복 부하가 orders 테이블에 계속 INSERT 하며 Postgres PVC 1Gi 제한. 정리 정책이 스펙에 없음. _(근거: order-api: POST /orders 가 PAID 로 INSERT; k8s/base: volumeClaimTemplates data 1Gi)_

## 확인 필요 <!-- questions -->

- [ ] A-3 의 선행 카드(러너, 클러스터 구성 등)가 무엇이며 완료됐는가? 러너 카드 미완료 시 피크 on/off 연동은 선행 미완료로 둘 것인가?
- [ ] 생성:조회 7:3 비율은 요청량 총합 기준 입력 방식으로 바꿀 것인가, 기존 CREATE_RATE/READ_RATE 직접 지정을 유지할 것인가?
- [ ] 평시와 피크는 각각 별도 k6 프로세스로 돌리는 것으로 확정인가, 평시 기본 프로파일 값은 무엇인가?
- [ ] 목표 요청량 재현의 허용 오차(예: ±몇 %)와 dropped 발생 시 실행 무효 처리 여부는?
- [ ] 실행별 결과(프로파일, 시각, 요청 수, 오류율, 지연)는 어디에 어떤 형식으로 저장할 것인가?
- [ ] k6 숫자는 Mimir 에 넣지 않는다는 정책을 결과 저장 방식에도 그대로 유지할 것인가?
- [ ] 조치 반영 시 피크를 내리고 다시 거는 동안 평시 부하와 검증 판정 기준은 누가 어떻게 정하는가?
- [ ] 반복 부하로 쌓인 orders 데이터는 정리할 것인가, 한다면 어떤 방식인가?

## 근거(SSOT) <!-- basis -->

- `raw/sero-testbed/specs/k6` — 별칭·의도 'k6 부하 스크립트', 별칭·의도 '주문 부하 테스트', 별칭·의도 '주문 생성·조회 부하를 걸려면'
- `raw/sero-testbed/specs/root` — 식별자 `baemin`, 별칭·의도 '부하·알럿 시험 절차를 알려면'
- `raw/sero-order-api/specs/app` — 별칭·의도 '주문 API', 별칭·의도 '주문 생성 API 응답 코드를 확인하려면'
- `raw/sero-order-api/specs/root` — 식별자 `baemin`
- `raw/sero-testbed/specs/k8s__base` — 별칭·의도 'baemin 기본 매니페스트', 별칭·의도 '프로브나 리소스 limit을 확인하려면'
- `raw/sero-agent/specs/root` — 별칭·의도 '에이전트 작업 규칙 확인'
- 모델 claude-sonnet-5-5 · 토큰 in 15,992 / out 2,511
