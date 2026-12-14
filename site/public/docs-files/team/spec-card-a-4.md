
## 목표 <!-- goal -->

A-4는 OOMKilled 반복 재시작을 원인 A(피크 용량 부족, v1+점심 피크)와 원인 B(캐시 만료 누락 v2)로 재현하는 작업이다. 현재 근거상 order-api에는 처리 중 주문 수 비례 메모리 사용이나 캐시 로직이 없고 v2 이미지도 없어 order-api 코드와 testbed 시나리오 절차 변경이 필요하다. 메모리 지표를 구분할 관측 구성과 알럿 규칙은 확인이 필요하다.

## 범위 <!-- scope -->

- `raw/sero-order-api/specs/app` — 원인 A용으로 처리 중 주문 수에 비례해 메모리를 쓰는 동작을 추가한다. 원인 B용으로 만료 없는 주문 캐시가 있는 v2 빌드를 만들며 APP_VERSION 태그는 평범한 버전명으로 한다.
- `raw/sero-testbed/specs/root` — 시나리오별 초기화(부하 중지, baemin 네임스페이스 재생성)와 실행 순서(v1 배포, 평시 부하, 안정 구간, 주입, 원인 B는 v2 배포) 절차를 추가한다. 금지어 규칙을 지켜야 한다.
- `raw/sero-testbed/specs/k8s__base` — v1/v2 이미지 태그 전환 방식을 정하고, 메모리 limit 512Mi가 원인 A 피크에서만 초과되는 값인지 확인한다. limit은 시나리오 중 바꾸지 않는다.
- `raw/sero-testbed/specs/k6` — 평시(CREATE_RATE 10, READ_RATE 4)와 점심 피크(CREATE_RATE=50, READ_RATE=21) 프로파일을 시나리오 절차에 맞춰 사용한다. 필요하면 처리 중 주문 수를 늘릴 방법을 추가한다.

## 제외 범위 <!-- out_of_scope -->



## 인터페이스·계약 변경 <!-- contracts -->



## 경계 조건 <!-- boundaries -->



## 확인 사항 결정 <!-- decisions -->

- [ ] 선행 카드(A-1 order-api, 관측 스택, 알럿 규칙 등)의 완료 여부와 이 카드와의 선행 관계를 확인했는가?
  - 결정: 
- [ ] 원인 A의 메모리 증가는 어떤 방식(주문당 버퍼 크기 등)으로 구현하고, 512Mi limit에서 평시는 버티고 피크는 못 버티는 값은 얼마인가?
  - 결정: 
- [ ] 원인 B의 주문 캐시는 어디에 어떻게 구현하고, 어떤 증가율이면 평시 부하에서 10분 안에 OOMKilled가 되는가?
  - 결정: 
- [ ] v2는 별도 이미지 태그(예: 평범한 버전명)로 하고 APP_VERSION도 같이 바꾸는가? 배포는 이미지 교체 방식인가?
  - 결정: 
- [ ] v2 코드는 order-api 저장소 한 곳에 플래그 없이 두는가, 별도 브랜치나 빌드 인자로 분리하는가?
  - 결정: 
- [ ] 점심 피크 부하는 기존 k6 피크 예시(CREATE_RATE=50, READ_RATE=21)를 그대로 쓰는가?
  - 결정: 
- [ ] 시나리오 초기화와 실행 순서를 스크립트로 자동화하는가, 문서 절차로만 두는가, 어느 저장소에 두는가?
  - 결정: 
- [ ] 원인 A와 B를 지표로 구분할 때 사용할 지표와 대시보드 패널은 무엇인가?
  - 결정: 
- [ ] OOMKilled·재시작 확인에 OrderApiPodRestarting 알럿을 쓰는가, 별도 규칙이 필요한가?
  - 결정: 
- [ ] k6 숫자를 Mimir에 넣지 않는다는 규칙에서 '처리 중 주문 수' 같은 앱 내부 지표는 어떻게 노출하는가?
  - 결정:

## 보존할 구현 맥락 <!-- preserve -->



## 검증 계획 <!-- verify -->



## 구현 기록(자동) <!-- tracking -->

_자동 갱신 — 카드 A-4 의 PR·직접 커밋·일지·CI 를 모은 칸. 사람이 고치지 않는다(다음 갱신에서 바뀜)._

**진행 상태**: 진행 기록 있음(PR 없음)

**PR 없이 올라온 커밋 — 분석 이후(계획 모듈을 건드림)**
- 2026-10-27 [k8s 관측: Loki 추가, baemin 파드 로그와 K8s 이벤트, 종료 코드 지표 수집](https://github.com/team-sero/sero-testbed/commit/ecfc2d0d6d52c8a36ef6ff996fc3cff4878211ad) — sero-testbed/root
- 2026-11-03 [직접 커밋 2건: README: Tempo 반영 (직접 질의, OTLP 주소, 7일 보관, 남는 볼륨)](https://github.com/team-sero/sero-testbed/commit/668596a8caa056129cfe17fdf5a0395bf4db43ee) — sero-testbed/root
- 2026-11-03 [공용 서버: MCP 서버(mcp-grafana 2.0.2)와 Let's Encrypt 인증서, order-api 입구는 80만](https://github.com/team-sero/sero-testbed/commit/86751ac06952d63f722bd7c96fa141f2dc08e2f2) — sero-testbed/k8s__base, sero-testbed/root
- 2026-11-04 [직접 커밋 2건: check-alerts.py: --follow가 200이 아니거나(401 빼고) 연결이 끊기면 5초 뒤 같은 번호부터 다시 부르게](https://github.com/team-sero/sero-testbed/commit/c4e1ab342ad756c57459d91b193c4558eb299ce3) — sero-testbed/root

**분석 전 커밋 2건** — 사전 영향도(2026-10-19)가 이미 '구현됨'으로 반영한 부분: [2026-10-14 직접 커밋 6건: Dockerfile: 컨테이너 이미지 (Python 3.13, tini)](https://github.com/team-sero/sero-order-api/commit/5fa8eff206fa7345af91d0c61e5653719dea4bf5) · [2026-10-18 직접 커밋 3건: 부하와 알럿 시험: k6 부하 스크립트, 임시 웹훅 수신기, order-api 알럿 규칙](https://github.com/team-sero/sero-testbed/commit/479673f6b75d46de78619a0e2bd8727bfd286be7)

**계획 vs 실제**

| 모듈 | 계획(사전 영향도) | 실제 변경 |
|---|---|---|
| `sero-order-api/app` | ✓ | — |
| `sero-testbed/root` | ✓ | ✓ 직접 커밋 |
| `sero-testbed/k8s__base` | ✓ | ✓ 직접 커밋 |
| `sero-testbed/k6` | ✓ | — |

**관련 일지** 이 카드가 주제 0건 · 언급만 1건
