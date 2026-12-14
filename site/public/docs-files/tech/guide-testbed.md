# 테스트베드 연결·MVP 실행 (G-10 · 변경안 v2 [P0])

> 대상: 다른 팀원이 이 문서만 보고 MVP 1회를 끝까지 돌린다. 기준: 김재걸 「에이전트 인터페이스」·「MVP 시나리오」
> (2026-10-16, sero-testbed 6fb7a91, Grafana 13.2.3, mcp-grafana 2.0.2). 토큰 값은 이 문서·저장소에 넣지 않는다.
> 흐름: [1 준비](#1-준비) → [2 가짜 테스트베드로 MVP](#2-가짜-테스트베드로-mvp-연결-없이) → [3 실제 테스트베드 연결](#3-실제-테스트베드-연결)
> → [4 판정표](#4-mvp-판정표-g-8) → [5 막히면](#5-막히면)

## 0. 구조 한 장

```
Grafana Alerting ─웹훅→ POST /webhooks/grafana ─→ 사건 장부(TB-1: 사건 = 알럿·서비스·네임스페이스, 구성원 = 파드 fingerprint)
                                                      │ created                     │ closed(구성원 모두 resolved)
                                                      ▼                             ▼
                                   오케스트레이터(RUN-1: incident_id·run_id·RUN_STARTED_AT)  종결 유형(closure)
                                     ├ cache: skill.yaml 빠른 경로 — 레시피(catalog/recipes.yaml) → MCP
                                     └ agent: 조사 에이전트(SKILL.md 참고, LLM) → MCP
                                                      │ 모든 조회
                                                      ▼
                     게이트웨이(_meta 부착 · v1 규칙 사전 검사 · 30초 · 오류 분류 · mcp.called/result 기록)
                                                      ▼
                                   테스트베드 MCP(streamable-http, Bearer) — 도구 5개만
```

- 읽기 전용: 조치는 **제안만**(승인 대기). 실행 경로 없음.
- 종결: 조치 없이 지켜본 사건은 구성원이 모두 해제된 뒤 재발이 없으면 `no_action`, 승인 대기 제안이 남은 채 해제되면
  `escalated`(용량 검토 기록), 사람에게 넘기면 `escalated`, 토큰 상한을 넘으면 `budget_exceeded`.

## 1. 준비

[install.md](../guide-install/) 를 따라 `.venv` 를 만든다. 에이전트 경로(LLM)를 쓰려면 `pip install -e '.[llm]'` 과 `ANTHROPIC_API_KEY`.

| 설정 키(`sero.yaml` `testbed:`) | 환경변수 | 기본 | 의미 |
|---|---|---|---|
| `testbed.mcp_url` | `SERO_TESTBED_MCP_URL` | (빈 값) | `https://<서버 주소>/mcp` — 재걸 님에게 받는다 |
| `testbed.token_env` | — | `SERO_TESTBED_MCP_TOKEN` | MCP 접속 토큰이 **들어 있는 환경변수 이름**(값은 `.env`/셸에만) |
| `testbed.run_started_at` | `SERO_TESTBED_RUN_STARTED_AT` | (빈 값) | 테스트베드 실행 시작 시각(RFC3339 UTC) = 조회 시작 하한. 실행마다 받는다 |
| `testbed.namespace` | — | `baemin` | 조회 범위 |
| `testbed.route` | `SERO_TESTBED_ROUTE` | `auto` | `auto`(스킬이 맞으면 cache) · `cache` · `agent` |
| `testbed.token_budget` | `SERO_TESTBED_TOKEN_BUDGET` | `150000` | 사건당 LLM 토큰 상한(제안값) |
| `testbed.agent_max_steps` | — | `12` | 조사 에이전트 단계 상한 |
| `testbed.timeout_s` | — | `30` | 호출하는 쪽에서 끊는 시간(규격 4.4) |
| `testbed.llm_candidates` | — | `false` | 조건 매칭 결과가 없을 때만 LLM 이 description 으로 스킬 후보를 제시(`llm_candidates`, 확정은 사람) |
| `testbed.incident_group_window_s` | — | `300` | 사건 묶기 **기본 켬**. 0 = 꺼짐. >0 이면 호출 관계(call)로 이어진 알럿을 이 창(초, 두 알럿 시작 시각 간격) 안에서 한 조사 단위로 묶음 (direct·shared 에서는 모든 관계의 창) |
| `testbed.incident_group_same_service_window_s` | — | `600` | directional 의 same_service(같은 서비스·다른 알럿) 창(초) |
| `testbed.incident_group_link` | — | `directional` | `directional`(호출 방향을 봄: same_service + 둘 다 울린 call, 형제 서비스는 안 묶음, 원인 후보·하위 알럿 표시) · `direct`(직접 이웃만)·`shared`(공통 이웃도) = 기존 방식, 비교용 |
| — | `SERO_WEBHOOK_TOKEN` | (없음) | 있으면 웹훅에 `Authorization: Bearer <값>` 이 맞아야 받는다 |

사건 묶기 보조 규칙(코드: `sero/selection/grouping.py`·`manual.py`·`nodes.py`):

- **노드 관계 `same_node`(창 600초)**: 두 사건의 파드가 같은 노드에 있고, 그 노드에 **노드 알럿 또는 노드 압박 조건**이 있을 때만 잇는다. 같은 노드라는 것만으로는 묶지 않는다.
  파드 → 노드는 읽기 도구 `k8s.get_pod_nodes`(테스트베드 레시피 = Mimir `kube_pod_info{namespace="baemin", pod=~"<서비스>-.+"}` 의 `node` 라벨, 2026-10-25 실측 `node="k3d-sero-server-0"`,
  시뮬레이터는 노드 3개 대역). 노드 압박은 `k8s.get_node_conditions` — 테스트베드 v1 에서는 노드 조건 지표를 확인하지 못해 unavailable 이므로 **노드 알럿이 없으면 same_node 는 동작하지 않는다**.
  **k3d 한계: 노드가 1개라 모든 파드가 같은 노드다.** 압박 신호 없이 같은 노드로 묶으면 모든 사건이 한 묶음이 되므로, 위 조건이 필수다. 오케스트레이터에는 `Orchestrator(nodes=NodeInfo)` 로 주입하고(기본 없음), 기본 배선은 노드 조건 지표 확인 뒤에 한다.
- **사람의 나누기·합치기**: API `GET /testbed/incident-groups` · `POST /testbed/incident-groups/{묶음 ID}/split`(`parts`·`by`·`reason`) · `POST /testbed/incident-groups/merge`(`incident_ids`·`by`·`reason`),
  CLI `sero testbed groups | group-split | group-merge`(`--by`·`--reason` 필수). 이벤트 `incident.group_split` / `incident.group_merged`(누가·왜·대상 사건)가 곧 저장소다 —
  사람이 나눈 짝은 자동으로 다시 묶지 않고(새 사건을 거치는 사슬도 막음), 합친 묶음은 시간 창이 지나도 유지된다(묶기를 꺼도). API 는 바로 lead 를 다시 조사하고, CLI 는 판단만 기록한다(서버가 다음 평가 때 반영).
- 묶기 평가: `python -m sero.replay.grouping_eval --out docs/reports/G-8-grouping.md` → [G-8-grouping.md](../report-g-8-grouping/).

비밀값 3종(`ANTHROPIC_API_KEY`·`SERO_TESTBED_MCP_TOKEN`·`SERO_WEBHOOK_TOKEN`)은 `.env` 에만 두고 커밋하지 않는다(`.gitignore`).

### GPT로 조사하기

공통 `LLMProvider`에 OpenAI Responses API가 등록돼 있다. 기존 시연 CLI 없이 `scripts/testbed_live.py`가
원본 `catalog/`와 조사 오케스트레이터를 사용한다. Claude CLI·Anthropic API·OpenAI API는 대안이며 하나만 선택한다.

루트 `.env`에 다음 값을 둔다. 키는 커밋하거나 화면에 출력하지 않는다.

```dotenv
OPENAI_API_KEY=발급받은_키
SERO_LLM_PROVIDER=openai
SERO_LLM_MODEL=gpt-6-luna
SERO_LLM_REASONING_EFFORT=low
SERO_TESTBED_AGENT_ENGINE=standard
SERO_TESTBED_ROUTE=agent
SERO_TESTBED_AGENT_MODE=single
SERO_LANGSMITH_ENABLED=true
SERO_LANGSMITH_MODE=native
SERO_LANGSMITH_PROJECT=sero-agent
LANGSMITH_API_KEY=발급받은_키
SERO_TESTBED_MCP_TOKEN=현재_MCP_서버_토큰
SERO_WEBHOOK_TOKEN=Grafana_연락처와_동일한_토큰
```

```bash
.venv/bin/python -m dotenv run -- .venv/bin/python scripts/testbed_live.py \
  --mcp-url http://127.0.0.1:8099/mcp --port 8010 --routes agent
```

먼저 `.venv/bin/python -m dotenv run -- .venv/bin/python scripts/check_llm.py`로 짧은 요청 한 건의 응답을 확인할 수 있다.
이 점검도 API를 호출하므로 토큰 요금이 발생한다. HTTP 429는 표시되는 오류 코드로 잔액·지출 한도와 처리량 제한을 구분한다.

표준 엔진은 `SERO_TESTBED_AGENT_MODE=multi`로 다중 역할 조사를 선택한다. 이 엔진에서는 `--routes agent-multi` 대신
설정의 `agent_mode`를 사용한다. 결과는 `data/testbed-live/`의 `events.db`, `mcp.jsonl`, `summary.json`에 남는다.
`loop`·`graph`는 기존 비교용 실행 경로이며, 기존 방식으로 실행할 때는 `--routes agent-single`·`agent-multi`를 쓴다.

LangSmith 입력·출력 본문까지 보려면 테스트 환경에서 `SERO_LANGSMITH_CONTENT=true`를 추가한다. 기본값은 본문 숨김이며,
실환경(`SERO_ENV_MODE=real`)에서는 이 설정과 무관하게 본문을 전송하지 않는다.

`cache_prefix`·`history_blocks`는 지시문과 입력에 순서대로 전달하고, 응답의 캐시 토큰·입출력 토큰을 사건 예산과
추적에 반영한다. 속성이 고정된 JSON 스키마는 strict 구조화 출력으로 요청한다. 자유 형식 객체가 포함된 스키마는
JSON 모드로 요청하고 원래 스키마로 로컬 검증한다. HTTP·연결·시간 초과·미완료 응답은 공통 LLM 오류로 반환한다.
API 형식: [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses).

## 2. 가짜 테스트베드로 MVP (연결 없이)

`sero/testbed/fake.py` 가 규격 v1 을 흉내 낸다: 지표(15초)·알럿 규칙 2개(20초 평가·pending 1분)·웹훅 묶음(group wait 10초·
interval 1분)·MCP HTTP(Bearer·세션·SSE)·서버 `SERO_RULE`. 시나리오 이름은 에이전트 입력에 들어가지 않는다.

```bash
.venv/bin/sero testbed run --scenario cpu-overload            # 빠른 경로
.venv/bin/sero testbed run --scenario short-restart
.venv/bin/sero testbed run --scenario cpu-overload --overrides '{"pod_offsets_s": [0, 60]}'   # 한 파드가 1분 먼저
SERO_LLM_PROVIDER=anthropic .venv/bin/sero testbed run --scenario short-restart --route agent  # 에이전트 경로(비용)
```

기대 출력(빠른 경로, 2026-10-19 실행):

```
[cpu-overload · cache] 사건 1개(구성원 [2]) ['resolved'] · 원인 ['cpu_capacity_shortage'] · 제안 ['pr.scale_out'] · 종결 ['escalated'] · MCP 25회 · 서버 SERO_RULE 0 · _meta 누락 0 · 토큰 0
[short-restart · cache] 사건 1개(구성원 [1]) ['resolved'] · 원인 ['transient_restart'] · 제안 [] · 종결 ['no_action'] · MCP 44회 · 서버 SERO_RULE 0 · _meta 누락 0 · 토큰 0
```

`--json` 이면 실행 ID(`run_ids`)·게이트웨이 차단 수·토큰까지 나온다. 종결이 정해지면 종료 코드 0.

## 3. 실제 테스트베드 연결

### 3.1 MCP 연결 확인

```bash
export SERO_TESTBED_MCP_URL='https://<서버 주소>/mcp'
export SERO_TESTBED_MCP_TOKEN='<재걸 님에게 받은 토큰>'     # 셸 기록에 남기지 않으려면 .env 에 둔다
.venv/bin/sero testbed check
```

`v1_missing` 이 빈 목록이어야 한다(도구 5개). `extra_out_of_spec` 에 보이는 도구(지표 이름 목록 등)는 **쓰지 않는다** — 게이트웨이가 막는다.
401 이면 토큰, 연결 실패면 주소·방화벽을 확인한다.

### 3.2 웹훅 받기 + 자동 조사

```bash
export SERO_TESTBED_RUN_STARTED_AT='2026-10-20T11:40:00Z'   # 이번 테스트베드 실행 시작 시각(재걸 님 러너가 알려 준다)
export SERO_WEBHOOK_TOKEN='<임의의 긴 값>'                 # Grafana contact point 에 같은 값을 Bearer 로 넣는다
.venv/bin/sero serve --host 0.0.0.0 --port 8000
```

Grafana Alerting contact point(Webhook): URL `http://<sero 주소>:8000/webhooks/grafana`, Authorization header `Bearer <SERO_WEBHOOK_TOKEN>`,
알림 정책 group_by 기본값(`grafana_folder, alertname`). `testbed.mcp_url` 이 설정돼 있으면 서버가 사건 장부에 오케스트레이터를 붙여
firing 웹훅에서 조사하고, 구성원이 모두 resolved 되면 종결한다.

확인:

```bash
curl -s localhost:8000/testbed/incidents | python3 -m json.tool        # 사건·구성원·상태
sqlite3 data/sero.db "select type, count(*) from events group by type"  # mcp.called·mcp.result·incident.closure …
```

### 3.3 RUN_STARTED_AT·incident_id 전달 경로 (합의 대기)

| 값 | 지금(제안값) | 합의 상대 |
|---|---|---|
| `incident_id` | 웹훅 수신 때 `INC-YYYYMMDD-NNN` 발급(TB-1 스텁) | 김성언(B-10) |
| `run_id` | 실행마다 `run-<10자리>` 발급(종결 재확인도 새 실행) | — |
| `RUN_STARTED_AT` | 설정·환경변수로 받음(테스트베드 실행마다 바꿔 넣는다) | 김재걸(러너가 웹훅·파일로 넘길지) |

### 3.4 내 기계에 실제 테스트베드를 띄워 재현 (k3d, 2026-10-22 확인)

김재걸 sero-testbed README 의 k3d 절차를 그대로 따르고, 그 위에 MCP·웹훅·알럿 규칙을 붙이는 것까지 스크립트로 묶었다.
리눅스(Ubuntu 22.04.5, docker 29, k3d 5.8.3, kubectl 1.37, helm 3.22) 한 대에서 확인했다. **윈도우(Docker Desktop·PowerShell)는 확인하지 않았다** —
스크립트가 bash 라 WSL2 에서 돌리는 것을 전제로 한다.

준비물: docker · k3d · kubectl · helm · python3, sero-testbed 저장소(`TESTBED_DIR`, 기본 `~/sero-testbed`),
`sero-order-api:dev`·`sero-payment-mock:dev` 이미지(각 저장소에서 빌드), 이 저장소의 `.venv`(1절).

```bash
# 1) 클러스터·관측 스택·Grafana 토큰·mcp-grafana·알럿 규칙·웹훅 연락처·알림 정책 (다시 돌려도 됨)
TESTBED_DIR=~/sero-testbed scripts/testbed/up.sh

# 2) 수신기 — 웹훅을 받아 조사한다. 토큰은 ~/.config/sero-testbed(권한 600)에만 있고 저장소에는 쓰지 않는다
export SERO_TESTBED_MCP_TOKEN=$(cat ~/.config/sero-testbed/mcp_token)
export SERO_WEBHOOK_TOKEN=$SERO_TESTBED_MCP_TOKEN
export ANTHROPIC_API_KEY=...        # 선택: 본인 키. 없으면 빠른 경로(스킬)만 돈다
.venv/bin/python scripts/testbed_live.py --mcp-url http://127.0.0.1:8099/mcp --routes auto

# 3) 다른 창에서 장애를 일으킨다 — 수신기를 켠 지 10분, 앞 시나리오가 끝난 지 10분 뒤부터(스크립트가 막아 준다)
scripts/testbed/scenario.sh cpu       # k6 컨테이너 → 8081 입구, 조회 8000건/초·동시 40·5분 (READ_RATE 로 조절)
scripts/testbed/scenario.sh restart   # order-api 파드 하나에 kill 1 을 2분 간격 두 번

# 4) 채점 — 사건이 닫힌 뒤(시나리오 시작부터 CPU 약 7분, 재시작 약 12분). 정답 표(eval/mvp/answers.yaml)로 판정한다
.venv/bin/python scripts/testbed/judge.py data/testbed-live/<수신기를 켠 시각>
```

`--routes` 고르기
- `auto`(권장): 스킬(빠른 경로)을 먼저 돌리고, 원인 미상·조건 미해결로 조치 없이 멈추면 에이전트가 이어서 조사한다.
  스킬이 이미 확인한 값·모르는 값을 넘겨받는다. 키가 없으면 스킬만 돈다.
- `cache,agent`: 두 경로를 따로 돌려 비교한다(같은 웹훅을 각각 조사). `agent` 는 키가 있어야 한다.

수신기는 `data/testbed-live/<시각>/` 에 웹훅 원문(`webhooks.jsonl`)·MCP 요청/응답 원문(`mcp.jsonl`)·이벤트(`events.db`)·
요약(`summary.json`)을 남긴다. 수신기·에이전트는 정답 표를 읽지 않고, 채점은 `judge.py` 만 한다.

README 와 다른 점과 이유
- **k6 를 이 기계의 docker 로 돌린다**(`grafana/k6:0.54.0` → `http://127.0.0.1:8081`): README 는 윈도우에서 돌린다. 입구(traefik)가
  두 파드에 나눠 주는 것은 같다. 클러스터 안 Job 으로 돌리면 k6 컨테이너 이름·이미지가 수집 지표에 남아 부하 시험인 게 드러나므로 쓰지 않는다.
  k6 와 클러스터가 CPU 를 나눠 쓰고, 이 기계는 README 값 2200건/초로 limit 에 닿지 않아 8000 을 쓴다. 기계마다 다르니 `READ_RATE` 로 맞춘다
  (부하 1분 뒤 두 파드가 `kubectl top pod -n baemin` 으로 1000m 근처면 된다).
- **웹훅 주소** `http://host.k3d.internal:8010/webhooks/grafana`: 클러스터 안 Grafana 가 호스트의 수신기로 보낸다(k3d 가 넣어 주는 이름).
  README 의 임시 수신기(alert-receiver)는 쓰지 않는다.
- **시간 간격 10분**: 조사 질의 시작 시각은 `RUN_STARTED_AT + 구간` 보다 앞설 수 없다(시험 규칙, 게이트웨이가 미리 막는다).
  재시작 횟수는 `increase[10m]` 이라 수신기를 켜고 10분 안에 장애를 내면 그 질의가 막혀 스킬이 원인을 못 정한다(2026-10-22 실측에서 한 번 겪음).
  앞 시나리오와 10분을 띄우는 것은 앞 사건의 CPU 급등·재시작이 다음 사건 근거에 섞이지 않게 하려는 것이다.

실측(10-18판 문서와 비교)과 실제에서만 드러난 차이(Loki 없음·서버 SERO_RULE 없음·웹훅 resolved 잔류)는
[devlog/v2-p0-card-split.md](https://github.com/team-sero/sero-agent/blob/main/docs/devlog/v2-p0-card-split.md) '실제 환경 재확인', 확인이 필요한 결정은 `REVIEW_CHECKLIST.md` V2-T5~T13.
기록한 웹훅 원문은 시험 픽스처 `tests/sero/fixtures/testbed/live_webhooks_20261020.json`.

## 4. MVP 판정표 (G-8)

```bash
.venv/bin/python -m sero.replay.mvp --out docs/reports/G-8-mvp.md                       # 빠른 경로 P0·P1 (에이전트는 LLM 없으면 미실행)
SERO_LLM_PROVIDER=anthropic .venv/bin/python -m sero.replay.mvp --llm anthropic --agent-stages P0   # 에이전트 P0 5회씩(비용 약 100만 토큰)
```

정답 표는 `eval/mvp/answers.yaml` — 에이전트·스킬·런북이 읽지 않는 위치다(정답 은닉, G-9 합의 전 임시). 결과: [reports/G-8-mvp.md](../report-g-8-mvp/).

## 5. 막히면

| 증상 | 원인 | 조치 |
|---|---|---|
| `testbed.mcp_url ... 이 없습니다` | 주소 미설정 | §3.1 |
| `testbed.run_started_at ... 이 없습니다` | 조회 하한 미설정 | §3.2 첫 줄 |
| `MCP 인증 실패(HTTP 401)` | 토큰 환경변수 이름·값 | `testbed.token_env` 가 가리키는 변수 확인 |
| 결과에 `gateway_blocked` 가 있음 | 에이전트가 규칙을 어긴 질의를 보냄(시작 하한·namespace 등) — 서버로 가기 전에 막힘 | 정상. 서버 `SERO_RULE` 은 0 이어야 한다 |
| 에이전트 경로가 `llm_unavailable` | `llm.provider: offline` | `SERO_LLM_PROVIDER=anthropic` + `.[llm]` |
| 에이전트 응답 `refusal`(reasoning_extraction) | 모델 출력 문장을 다음 프롬프트에 다시 넣으면 생긴다 | 이전 단계는 도구·인자·결과만 넣는다(현재 구현) |
| 사건이 닫히지 않음 | 구성원 중 하나가 아직 firing | `GET /testbed/incidents/{id}` 의 `members` 확인 — 모두 resolved 여야 닫힌다 |
