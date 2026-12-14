
## 목표 <!-- goal -->

B-0 중 지표 경로(Mimir 모놀리식, Grafana, k8s-monitoring 4.5.3)는 sero-testbed 479673f로 이미 구현됐다. 남은 것은 Loki·Tempo 설치와 세 데이터 소스 조회 확인이다. 진행 메모에 따르면 이 둘은 8주차 서버 단계로 미뤄졌고, 그 전까지 완료 기준 중 '세 데이터 소스 조회'는 충족되지 않는다. 현재 직접 수정 대상은 sero-testbed의 k8s/observability와 root README이다.

## 범위 <!-- scope -->

- `raw/sero-testbed/specs/k8s__observability` — Loki(단일 바이너리)와 Tempo(모놀리식)를 로컬 디스크 볼륨으로 추가하고 보관 기간·resources를 설정한다. Grafana 데이터 소스에 Loki, Tempo를 파일로 더한다(현재는 uid `mimir` 하나). k8s-monitoring 값에 로그·트레이스 destination이 필요할지는 미정이다. 현재 스펙은 '지표만 모은다'이므로 갱신이 필요하다.
- `raw/sero-testbed/specs/root` — '구성'과 '관측 스택' 절의 '지표만 모은다', '앞으로 더할 것: Loki, Tempo'를 갱신한다. Loki·Tempo 접근법과 삭제 절차(볼륨 잔존 여부)를 추가한다. '설정 파일만으로 재설치'와 '재시작 후 데이터 유지'를 검증하는 절차를 적는다.

## 제외 범위 <!-- out_of_scope -->



## 인터페이스·계약 변경 <!-- contracts -->



## 경계 조건 <!-- boundaries -->



## 확인 사항 결정 <!-- decisions -->

- [ ] Loki·Tempo 설치는 8주차 서버 단계로 미루는 것으로 확정인가, 아니면 B-0 범위 내에서 로컬에도 올리는가?
  - 결정: 
- [ ] B-0 카드를 닫는 기준을 지표 스택(Mimir·Grafana)만으로 낮출 것인가, 세 데이터 소스 조회까지 필수인가?
  - 결정: 
- [ ] 카드에 선행 작업 절이 없다. Loki·Tempo 설치가 의존하는 선행 카드(서버 환경, order-api 계측의 trace 단계 등)는 무엇인가? 선행 미완료로 보류한다.
  - 결정: 
- [ ] Loki와 Tempo의 보관 기간과 볼륨 크기, 자원 limit은 얼마로 하는가?
  - 결정: 
- [ ] 로그·트레이스 수집 대상 네임스페이스는 어디까지인가? `pg-external`, `chaos-mesh` 제외 규칙을 로그·트레이스에도 적용하는가?
  - 결정: 
- [ ] '장애 시나리오 중에도 관측 스택 정상 동작'은 어떤 시나리오와 지표로 검증하는가?
  - 결정: 
- [ ] '재시작 후 데이터 유지'의 재시작 범위(파드 재시작, k3d stop/start, 관측 스택 삭제 후 재설치)는 무엇인가?
  - 결정: 
- [ ] helm으로 따로 까는 k8s-monitoring 차트를 '설정 파일만으로 재설치'에 포함한다면 설치 스크립트나 Makefile을 둘 것인가?
  - 결정: 
- [ ] Grafana 관리자 비밀번호와 데이터 소스 접속 정보를 서버 단계에서 어떻게 분리·관리하는가?
  - 결정:

## 보존할 구현 맥락 <!-- preserve -->



## 검증 계획 <!-- verify -->



## 구현 기록(자동) <!-- tracking -->

_자동 갱신 — 카드 B-0 의 PR·직접 커밋·일지·CI 를 모은 칸. 사람이 고치지 않는다(다음 갱신에서 바뀜)._

**진행 상태**: 진행 기록 있음(PR 없음)

**PR 없이 올라온 커밋 — 분석 이후(계획 모듈을 건드림)**
- 2026-10-27 [k8s 관측: Loki 추가, baemin 파드 로그와 K8s 이벤트, 종료 코드 지표 수집](https://github.com/team-sero/sero-testbed/commit/ecfc2d0d6d52c8a36ef6ff996fc3cff4878211ad) — sero-testbed/k8s__observability, sero-testbed/root
- 2026-11-03 [직접 커밋 2건: README: Tempo 반영 (직접 질의, OTLP 주소, 7일 보관, 남는 볼륨)](https://github.com/team-sero/sero-testbed/commit/668596a8caa056129cfe17fdf5a0395bf4db43ee) — sero-testbed/k8s__observability, sero-testbed/root
- 2026-11-03 [공용 서버: MCP 서버(mcp-grafana 2.0.2)와 Let's Encrypt 인증서, order-api 입구는 80만](https://github.com/team-sero/sero-testbed/commit/86751ac06952d63f722bd7c96fa141f2dc08e2f2) — sero-testbed/root
- 2026-11-04 [직접 커밋 2건: check-alerts.py: --follow가 200이 아니거나(401 빼고) 연결이 끊기면 5초 뒤 같은 번호부터 다시 부르게](https://github.com/team-sero/sero-testbed/commit/c4e1ab342ad756c57459d91b193c4558eb299ce3) — sero-testbed/root

**분석 전 커밋 1건** — 사전 영향도(2026-10-19)가 이미 '구현됨'으로 반영한 부분: [2026-10-18 직접 커밋 3건: 부하와 알럿 시험: k6 부하 스크립트, 임시 웹훅 수신기, order-api 알럿 규칙](https://github.com/team-sero/sero-testbed/commit/479673f6b75d46de78619a0e2bd8727bfd286be7)

**계획 vs 실제**

| 모듈 | 계획(사전 영향도) | 실제 변경 |
|---|---|---|
| `sero-testbed/k8s__observability` | ✓ | ✓ 직접 커밋 |
| `sero-testbed/root` | ✓ | ✓ 직접 커밋 |

**관련 일지** 이 카드가 주제 0건 · 언급만 1건
