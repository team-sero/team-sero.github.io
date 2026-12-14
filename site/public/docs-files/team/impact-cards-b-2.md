
## 요약 <!-- summary -->

B-2는 앱 OTel 지표 노출, Alloy 컨테이너 지표 수집(15초), 지표 목록 문서화, 운영 대시보드를 요구한다. 컨테이너 지표 수집(scrapeInterval 15s)과 order-api 메모리·재시작 대시보드는 sero-testbed k8s/observability에 구현됐다. 반면 order-api의 OTel 지표 노출, 경로 템플릿 라벨, 요청량·오류율·지연 패널, 지표 목록 문서는 근거에 없고 미구현이다.

## 직접 수정 대상 <!-- direct -->

- `raw/sero-order-api/specs/app` — OTel 앱 지표 추가: 요청 수, 오류, 지연, 주문 생성 수, 처리 중 주문 수. 경로 라벨은 원본 URL이 아닌 템플릿(`/orders/{id}`). OTel 메트릭 내보내기 주기 15초와 내보낼 곳(OTLP 엔드포인트) 설정 추가. 현재 스펙에는 메트릭 관련 설정·코드가 없다.
- `raw/sero-testbed/specs/k8s__observability` — 앱 OTel 지표를 Alloy/Mimir로 받는 경로 추가 여부 확인. 대시보드 `sero-order-api`에 요청량·오류율·지연 패널 추가(현재 패널 7개는 메모리·재시작·CPU·노드 메모리뿐). 지표 목록 문서(이름·의미·출처·라벨) 작성. `scrapeInterval: 15s`와 container_oom_events_total 수집은 이미 반영됨.
- `raw/sero-testbed/specs/k8s__base` — order-api Deployment에 OTel 내보내기 설정(엔드포인트, 15초 주기) 환경변수/ConfigMap(`order-api-config`) 추가가 필요할 수 있음. 값 변경 시 해시로 새 배포 버전이 생김.

## 영향 분석 <!-- impacted -->

- `raw/sero-testbed/specs/k6` — api:POST /orders, api:GET /orders/{order_id} 부하 생성: 정상 구간 대비 장애 구간 비교와 경로 템플릿 라벨 검증에 쓸 트래픽 원천. 스크립트 자체는 변경 불필요. k6 숫자는 Mimir에 넣지 않는다.
- `raw/sero-testbed/specs/k8s__local` — file:../base, file:../observability 조합 적용: base·observability 매니페스트 변경이 `kubectl apply -k k8s/local`로 함께 배포됨.
- `raw/sero-testbed/specs/root` — cli:helm upgrade --install k8s-monitoring, cli:kubectl apply -k k8s/local: 수집 설정 변경 시 재적용 절차에 영향.
- `raw/sero-testbed/specs/k8s__tools` — alert:OrderApiCpuHigh, alert:OrderApiPodRestarting 및 Mimir 지표: 알럿이 Mimir 지표와 15초 주기에 의존할 수 있음(근거상 확정 불가). 새 앱 지표 이름이 알럿 규칙과 충돌하는지 확인 필요.
- `raw/sero-payment-mock/specs/app` — api:POST /admin/config 로 장애 주입(error_rate, latency_ms 등): 장애 구간(A-4) 재현에 쓰이며 지표 비교의 입력. 지표 노출 대상인지는 이슈에 없음.
- `raw/sero-agent/specs/docs__cards` — file:docs/cards/index.json (카드 B-2, A-4, B-0): 카드 번호 연결과 선행 관계 확인용. 카드 파일은 sync_kanban.py가 생성하므로 직접 수정 금지.

## 충돌 / 리스크 <!-- risks -->

- **[코드-스펙 갭] 앱 OTel 지표 미구현** — order-api 스펙에 OTel·메트릭 설정이 없다. 요청 로그 필드 method, path, status, duration_ms는 4단계, trace_id/span_id는 5단계부터 쓸 예정이라 OTel은 선행 단계에 의존한다. 진행 메모도 OTel 패널이 order-api 5단계 OTel(8주차) 뒤라고 적는다. _(근거: raw/sero-order-api/specs/app: uvicorn `access_log=False`, 요청 로그는 4단계 예정; 이슈 진행 메모)_
- **[코드-스펙 갭] 완료 기준 중 일부만 충족** — 컨테이너 지표, 메모리 limit 대비 비율은 대시보드 패널 1로 충족. 요청량·오류율·지연 패널, 지표 목록 문서, 경로 템플릿 라벨, 정상·장애 구간 비교는 아직 불가. _(근거: raw/sero-testbed/specs/k8s__observability 대시보드 패널 1~7)_
- **[기타] 지표 라벨 카디널리티** — 경로 라벨을 원본 URL로 저장하면 `/orders/{order_id}`의 uuid마다 시계열이 생겨 Mimir(메모리 limit 1Gi)에 부담이 된다. 템플릿 라벨 요구는 이를 막기 위한 것으로 보이나 구현 방식은 미정. _(근거: Mimir resources limits memory 1Gi; 완료 기준 '템플릿(/orders/{id})')_
- **[기존 정책 충돌] 15초 주기와 수집 부하** — scrapeInterval 15s는 스크레이프 쪽에 반영됐다. OTel 내보내기 주기 15초는 앱 쪽 미구현이라 두 쪽이 불일치한 상태. 주기 단축으로 Mimir 저장 2Gi·보존 7d 용량이 늘어남. _(근거: k8s-monitoring `global.scrapeInterval: 15s`; Mimir 볼륨 2Gi, retention 7d)_
- **[미합의 사항] 관측 스택 합의 필요 항목** — PROJECT_SPEC에 관측 스택이 합의 필요 항목 5개 중 하나로 남아 있다. 앱 지표 경로(OTel 수집 대상) 확정 여부는 근거에 없다. _(근거: raw/sero-agent/specs/docs PROJECT_SPEC.md 합의 필요 항목)_

## 확인 필요 <!-- questions -->

- [ ] B-2의 선행 카드(order-api 5단계 OTel, A-4 장애 재현 등)는 무엇이며 현재 완료 상태인가?
- [ ] 앱 OTel 지표는 OTLP로 Alloy에 보내는가, 앱이 Prometheus 엔드포인트를 노출해 스크레이프하는가?
- [ ] order-api가 OTel을 내보낼 Alloy 수신 엔드포인트가 현재 k8s-monitoring 값에 구성되어 있는가?
- [ ] 지표 이름과 라벨 규약(서비스, 경로 템플릿, 상태 코드, 오류 유형)은 어떻게 정하는가?
- [ ] '처리 중 주문 수'의 정의는 무엇인가(결제 대기 중인 요청 수 등)?
- [ ] 경로 템플릿 라벨은 FastAPI 라우트 패턴에서 가져오는가, 별도 정규화 규칙을 쓰는가?
- [ ] 지표 목록 문서는 어느 저장소·경로에 두는가?
- [ ] 대시보드 `sero-order-api`(제목 'order-api 메모리와 재시작')에 패널을 추가하는가, 별도 대시보드를 만드는가?
- [ ] OTel 지표를 쓰는 알럿(OrderApiCpuHigh 등)이 새 지표 이름이나 15초 주기에 영향받는지 확인할 것인가?
- [ ] payment-mock도 지표 수집 범위에 포함되는가?
- [ ] 15초 주기에서 Mimir 저장 용량(2Gi)과 7d 보존이 충분한지 검증할 것인가?

## 근거(SSOT) <!-- basis -->

- `raw/sero-testbed/specs/k8s__observability` — 식별자 `container_oom_events_total`, 식별자 `B-0`, 식별자 `B-2`
- `raw/sero-order-api/specs/app` — 식별자 `orders`, 식별자 `Alert 1`, 별칭·의도 'order-api'
- `raw/sero-testbed/specs/k8s__base` — 식별자 `order-api`, 별칭·의도 'order-api 배포', 별칭·의도 'baemin 기본 매니페스트'
- `raw/sero-testbed/specs/k6` — 별칭·의도 '주문 부하 테스트', 별칭·의도 '주문 생성·조회 부하를 걸려면', 별칭·의도 '피크나 CPU 과부하 부하를 재현하려면'
- `raw/sero-agent/specs/docs__cards` — 식별자 `B-0`, 별칭·의도 'B-0 포함 71개 카드', 별칭·의도 '카드 인덱스 구조 확인'
- `raw/sero-agent/specs/docs` — 별칭·의도 '주문·결제 API 계약 확인', 별칭·의도 'AI 리뷰 설정 시크릿 확인', 별칭·의도 '리뷰 재요청 라벨 규칙'
- 모델 claude-sonnet-5-5 · 토큰 in 18,417 / out 2,914
