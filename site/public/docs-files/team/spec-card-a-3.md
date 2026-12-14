
## 목표 <!-- goal -->

A-3 카드 범위(k6 주문 생성/조회 스크립트, 클러스터 밖 실행, baemin 안에 부하 리소스 없음)는 sero-testbed 의 k6/orders.js 로 상당 부분 이미 구현됨. 남은 것은 평시/피크 프로세스 분리와 러너 연동, 실행별 결과 저장, 재현 허용 오차 명시, 7:3 비율 입력 방식이다. 러너는 '앞으로 더할 것'이라 미구현이며 선행 여부가 불명확하다.

## 범위 <!-- scope -->

- `raw/sero-testbed/specs/k6` — 실행별 요청 수·오류율·지연 결과를 저장(예: --summary-export/--out)하고 프로파일·시각을 함께 기록하는 방식 추가. 평시(계속 켬)와 피크(추가분만, 러너가 켜고 끔) 프로파일을 분리. 생성:조회 비율 7:3 지정을 CREATE_RATE/READ_RATE 로 계산할지 비율 입력을 둘지 정하고, 목표 요청량 재현 허용 오차를 명시.
- `raw/sero-testbed/specs/root` — '부하와 알럿 절차'에 평시/피크 분리 실행, 피크 유지·내렸다 재적용 검증 절차, 결과 저장 위치, 반복 재현 허용 오차를 반영. 구성의 '앞으로 더할 것(러너)'과 연결.

## 제외 범위 <!-- out_of_scope -->



## 인터페이스·계약 변경 <!-- contracts -->



## 경계 조건 <!-- boundaries -->



## 확인 사항 결정 <!-- decisions -->

- [ ] A-3 의 선행 카드(러너, 클러스터 구성 등)가 무엇이며 완료됐는가? 러너 카드 미완료 시 피크 on/off 연동은 선행 미완료로 둘 것인가?
  - 결정: 
- [ ] 생성:조회 7:3 비율은 요청량 총합 기준 입력 방식으로 바꿀 것인가, 기존 CREATE_RATE/READ_RATE 직접 지정을 유지할 것인가?
  - 결정: 
- [ ] 평시와 피크는 각각 별도 k6 프로세스로 돌리는 것으로 확정인가, 평시 기본 프로파일 값은 무엇인가?
  - 결정: 
- [ ] 목표 요청량 재현의 허용 오차(예: ±몇 %)와 dropped 발생 시 실행 무효 처리 여부는?
  - 결정: 
- [ ] 실행별 결과(프로파일, 시각, 요청 수, 오류율, 지연)는 어디에 어떤 형식으로 저장할 것인가?
  - 결정: 
- [ ] k6 숫자는 Mimir 에 넣지 않는다는 정책을 결과 저장 방식에도 그대로 유지할 것인가?
  - 결정: 
- [ ] 조치 반영 시 피크를 내리고 다시 거는 동안 평시 부하와 검증 판정 기준은 누가 어떻게 정하는가?
  - 결정: 
- [ ] 반복 부하로 쌓인 orders 데이터는 정리할 것인가, 한다면 어떤 방식인가?
  - 결정:

## 보존할 구현 맥락 <!-- preserve -->



## 검증 계획 <!-- verify -->



## 구현 기록(자동) <!-- tracking -->

_자동 갱신 — 카드 A-3 의 PR·직접 커밋·일지·CI 를 모은 칸. 사람이 고치지 않는다(다음 갱신에서 바뀜)._

**진행 상태**: 진행 기록 있음(PR 없음)

**PR 없이 올라온 커밋 — 분석 이후(계획 모듈을 건드림)**
- 2026-10-27 [k8s 관측: Loki 추가, baemin 파드 로그와 K8s 이벤트, 종료 코드 지표 수집](https://github.com/team-sero/sero-testbed/commit/ecfc2d0d6d52c8a36ef6ff996fc3cff4878211ad) — sero-testbed/root
- 2026-11-03 [직접 커밋 2건: README: Tempo 반영 (직접 질의, OTLP 주소, 7일 보관, 남는 볼륨)](https://github.com/team-sero/sero-testbed/commit/668596a8caa056129cfe17fdf5a0395bf4db43ee) — sero-testbed/root
- 2026-11-03 [공용 서버: MCP 서버(mcp-grafana 2.0.2)와 Let's Encrypt 인증서, order-api 입구는 80만](https://github.com/team-sero/sero-testbed/commit/86751ac06952d63f722bd7c96fa141f2dc08e2f2) — sero-testbed/root
- 2026-11-04 [직접 커밋 2건: check-alerts.py: --follow가 200이 아니거나(401 빼고) 연결이 끊기면 5초 뒤 같은 번호부터 다시 부르게](https://github.com/team-sero/sero-testbed/commit/c4e1ab342ad756c57459d91b193c4558eb299ce3) — sero-testbed/root

**분석 전 커밋 1건** — 사전 영향도(2026-10-19)가 이미 '구현됨'으로 반영한 부분: [2026-10-18 직접 커밋 3건: 부하와 알럿 시험: k6 부하 스크립트, 임시 웹훅 수신기, order-api 알럿 규칙](https://github.com/team-sero/sero-testbed/commit/479673f6b75d46de78619a0e2bd8727bfd286be7)

**계획 vs 실제**

| 모듈 | 계획(사전 영향도) | 실제 변경 |
|---|---|---|
| `sero-testbed/k6` | ✓ | — |
| `sero-testbed/root` | ✓ | ✓ 직접 커밋 |
