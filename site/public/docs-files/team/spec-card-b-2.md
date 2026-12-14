
## 목표 <!-- goal -->

B-2는 앱 OTel 지표 노출, Alloy 컨테이너 지표 수집(15초), 지표 목록 문서화, 운영 대시보드를 요구한다. 컨테이너 지표 수집(scrapeInterval 15s)과 order-api 메모리·재시작 대시보드는 sero-testbed k8s/observability에 구현됐다. 반면 order-api의 OTel 지표 노출, 경로 템플릿 라벨, 요청량·오류율·지연 패널, 지표 목록 문서는 근거에 없고 미구현이다.

## 범위 <!-- scope -->

- `raw/sero-order-api/specs/app` — OTel 앱 지표 추가: 요청 수, 오류, 지연, 주문 생성 수, 처리 중 주문 수. 경로 라벨은 원본 URL이 아닌 템플릿(`/orders/{id}`). OTel 메트릭 내보내기 주기 15초와 내보낼 곳(OTLP 엔드포인트) 설정 추가. 현재 스펙에는 메트릭 관련 설정·코드가 없다.
- `raw/sero-testbed/specs/k8s__observability` — 앱 OTel 지표를 Alloy/Mimir로 받는 경로 추가 여부 확인. 대시보드 `sero-order-api`에 요청량·오류율·지연 패널 추가(현재 패널 7개는 메모리·재시작·CPU·노드 메모리뿐). 지표 목록 문서(이름·의미·출처·라벨) 작성. `scrapeInterval: 15s`와 container_oom_events_total 수집은 이미 반영됨.
- `raw/sero-testbed/specs/k8s__base` — order-api Deployment에 OTel 내보내기 설정(엔드포인트, 15초 주기) 환경변수/ConfigMap(`order-api-config`) 추가가 필요할 수 있음. 값 변경 시 해시로 새 배포 버전이 생김.

## 제외 범위 <!-- out_of_scope -->



## 인터페이스·계약 변경 <!-- contracts -->



## 경계 조건 <!-- boundaries -->



## 확인 사항 결정 <!-- decisions -->

- [ ] B-2의 선행 카드(order-api 5단계 OTel, A-4 장애 재현 등)는 무엇이며 현재 완료 상태인가?
  - 결정: 
- [ ] 앱 OTel 지표는 OTLP로 Alloy에 보내는가, 앱이 Prometheus 엔드포인트를 노출해 스크레이프하는가?
  - 결정: 
- [ ] order-api가 OTel을 내보낼 Alloy 수신 엔드포인트가 현재 k8s-monitoring 값에 구성되어 있는가?
  - 결정: 
- [ ] 지표 이름과 라벨 규약(서비스, 경로 템플릿, 상태 코드, 오류 유형)은 어떻게 정하는가?
  - 결정: 
- [ ] '처리 중 주문 수'의 정의는 무엇인가(결제 대기 중인 요청 수 등)?
  - 결정: 
- [ ] 경로 템플릿 라벨은 FastAPI 라우트 패턴에서 가져오는가, 별도 정규화 규칙을 쓰는가?
  - 결정: 
- [ ] 지표 목록 문서는 어느 저장소·경로에 두는가?
  - 결정: 
- [ ] 대시보드 `sero-order-api`(제목 'order-api 메모리와 재시작')에 패널을 추가하는가, 별도 대시보드를 만드는가?
  - 결정: 
- [ ] OTel 지표를 쓰는 알럿(OrderApiCpuHigh 등)이 새 지표 이름이나 15초 주기에 영향받는지 확인할 것인가?
  - 결정: 
- [ ] payment-mock도 지표 수집 범위에 포함되는가?
  - 결정: 
- [ ] 15초 주기에서 Mimir 저장 용량(2Gi)과 7d 보존이 충분한지 검증할 것인가?
  - 결정:

## 보존할 구현 맥락 <!-- preserve -->



## 검증 계획 <!-- verify -->



## 구현 기록(자동) <!-- tracking -->

_자동 갱신 — 카드 B-2 의 PR·직접 커밋·일지·CI 를 모은 칸. 사람이 고치지 않는다(다음 갱신에서 바뀜)._

**진행 상태**: 진행 기록 있음(PR 없음)

**PR 없이 올라온 커밋 — 분석 이후(계획 모듈을 건드림)**
- 2026-10-27 [k8s 관측: Loki 추가, baemin 파드 로그와 K8s 이벤트, 종료 코드 지표 수집](https://github.com/team-sero/sero-testbed/commit/ecfc2d0d6d52c8a36ef6ff996fc3cff4878211ad) — sero-testbed/k8s__observability
- 2026-11-03 [직접 커밋 2건: README: Tempo 반영 (직접 질의, OTLP 주소, 7일 보관, 남는 볼륨)](https://github.com/team-sero/sero-testbed/commit/668596a8caa056129cfe17fdf5a0395bf4db43ee) — sero-testbed/k8s__observability
- 2026-11-03 [공용 서버: MCP 서버(mcp-grafana 2.0.2)와 Let's Encrypt 인증서, order-api 입구는 80만](https://github.com/team-sero/sero-testbed/commit/86751ac06952d63f722bd7c96fa141f2dc08e2f2) — sero-testbed/k8s__base

**분석 전 커밋 2건** — 사전 영향도(2026-10-19)가 이미 '구현됨'으로 반영한 부분: [2026-10-14 직접 커밋 6건: Dockerfile: 컨테이너 이미지 (Python 3.13, tini)](https://github.com/team-sero/sero-order-api/commit/5fa8eff206fa7345af91d0c61e5653719dea4bf5) · [2026-10-18 직접 커밋 3건: 부하와 알럿 시험: k6 부하 스크립트, 임시 웹훅 수신기, order-api 알럿 규칙](https://github.com/team-sero/sero-testbed/commit/479673f6b75d46de78619a0e2bd8727bfd286be7)

**계획 vs 실제**

| 모듈 | 계획(사전 영향도) | 실제 변경 |
|---|---|---|
| `sero-order-api/app` | ✓ | — |
| `sero-testbed/k8s__observability` | ✓ | ✓ 직접 커밋 |
| `sero-testbed/k8s__base` | ✓ | ✓ 직접 커밋 |

**관련 일지** 이 카드가 주제 0건 · 언급만 1건
