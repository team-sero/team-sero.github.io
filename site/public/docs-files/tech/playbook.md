# 팀 AI SRE 플레이북 (G-10 · 변경안 v2 [P2])

> 대상: 알럿이 울렸을 때 S.E.R.O 와 함께 대응하는 팀원. 무엇이 자동이고 무엇이 사람 몫인지를 단계별로 적는다.
> **확인 범위**: 아래 명령은 시뮬레이터·가짜 테스트베드·대역 LLM 으로 실행해 확인했다(2026-10-23). 실제 LLM(API 크레딧 없음)과
> 실제 테스트베드의 에이전트·multi 경로는 확인하지 못했다. 그런 곳에는 "미확인"이라고 적었다.
> 관련 문서: 설치 [install.md](../guide-install/) · 테스트베드 [testbed.md](../guide-testbed/) · 설정 키 [config.md](../guide-config/) · 막히면 [troubleshooting.md](../guide-troubleshooting/)

## 1. 워크플로 한눈에

```
알럿 웹훅 ─→ ① 빠른 경로(캐시) ─ 원인 확정 ─→ ⑤ 승인 ─→ 조치 실행 ─→ 복구 확인
                 │ 원인 미상·조건 미해결
                 ▼
             ② 에이전트(auto 이어받기) ─ 단일 ─→ 결론
                 │ testbed.agent_mode=multi
                 ▼
             ③ 병렬 RCA(수집 3 → 분석 → ④ 반증) ─→ 결론 합치기 ─→ ⑤ 승인 또는 사람에게 인계
```

| 단계 | 시스템이 하는 일 | 사람이 하는 일 |
|---|---|---|
| ① 빠른 경로(캐시) | 활성 스킬(`skill.yaml`)을 고르고 레시피(`catalog/recipes.yaml`)로 조회해 원인을 정한다. 토큰 0 | 알럿이 울렸는지 확인. 스킬이 없으면(`NO_ALERT_MATCH`) 아래 ②로 가거나 런북을 만든다 |
| ② 에이전트(auto 이어받기) | 스킬이 조치 없이 멈추면(원인 미상·조건 미해결) 에이전트가 이어받는다. 스킬이 확인한 값·모르는 값을 넘겨받는다 | LLM 키(`ANTHROPIC_API_KEY`)를 준비. 키가 없으면 스킬만 돈다 |
| ③ 병렬 RCA(multi) | 수집(워크로드 / 배포·설정 / 의존) → 근거 합치기 → 분석(가설 여럿) → 반증 → 규칙으로 합치기 | 원인이 둘 이상이면(`multiple_causes`) 사람이 순서를 정한다 |
| ④ 반증(기각권) | 검증 역할이 가설을 반박한다. **근거(`evt:`)와 사유가 있는 반박 1건이면 그 원인은 `refuted`** 이고 인계된다 | 인계 사유(`verifier_veto`)와 반박 근거를 읽고 판단한다 |
| ⑤ 승인 | 조치는 제안까지. 승인 게이트가 승인된 내용(해시)과 실행 내용이 같을 때만 실행한다 | 조치 카드(조치·인자·근거·영향)를 읽고 승인 / 수정 / 거부. 범위 밖 수정은 사유 필수·기록(§2.5) |

### 1.1 설정 키

원문 그대로 쓴다. 전체 표는 [config.md §5](../guide-config/#5-설정-키환경변수-표).

| 설정 키(`sero.yaml`) | 환경변수 | 값 | 이 플레이북에서의 뜻 |
|---|---|---|---|
| `testbed.route` | `SERO_TESTBED_ROUTE` | `auto` \| `cache` \| `agent` | `auto` = ①→② 이어받기(권장). `cache,agent` 는 수신기(`scripts/testbed_live.py --routes`)에서 두 경로를 따로 돌려 비교 |
| `testbed.agent_mode` | `SERO_TESTBED_AGENT_MODE` | `single`(기본, 2026-12-03) \| `multi` \| `severity` | `multi` = ③·④. `severity` = SEV1·2 는 multi, SEV3·4·미분류는 single(상한 `testbed.agent_multi_max_sev`). 에이전트 경로가 선택될 때만 쓰인다(auto 에서 넘어온 경우 포함). 다중 조사(③·④)는 비교 시험 때만 직접 켠다 |
| `testbed.token_budget` | `SERO_TESTBED_TOKEN_BUDGET` | `150000` | 사건당 토큰 상한(제안값) |
| `testbed.agent_max_steps` | — | `12` | 에이전트 단계 상한 |
| `executor.default_mode` | `SERO_EXECUTOR_MODE` | `suggest` \| `approve` \| `policy-auto` | 조치 실행 모드. 아래 §1.2 |

### 1.2 조치 실행 모드 (A6, 임시 결정)

- **테스트베드·실환경은 `suggest`**(읽기 전용 — 조치는 승인 대기 제안까지). 테스트베드는 쓰기 권한이 없다.
- 시뮬레이터 기본은 `approve`(`sero.yaml` `executor.default_mode`).
- `policy-auto` 는 정책에 등록된 소규모 조치(예: `pol.scale-out-small`)만 자동 실행한다. 정책이 불허하면 `approve` 로 내려간다.
- 명령줄에서는 `sero run --scenario <ID> --mode suggest|approve|policy-auto`.

## 2. 가드레일

가드레일은 프롬프트로 부탁하지 않고 **호출 경로에서 코드로 막는다**(A32).

### 2.1 역할별 도구 차단 — `catalog/roles.yaml`

| 역할 | 허용 | 비고 |
|---|---|---|
| `collector` | 조회 도구 전부(`max_load: high`) | 근거 수집 |
| `analyzer` | 도구 없음 | 수집된 근거만 분석. 도구를 요청하면 실행하지 않고 `agent.role_blocked` 로 기록하고 다시 묻는다 |
| `verifier` | 가벼운 조회 8개(`max_load: medium`) | MCP 쪽은 `query_prometheus`·`get_annotations` |

- 쓰기 도구는 어느 역할에도 없다. 조치는 승인 뒤 실행기만 한다.
- 역할 밖 MCP 호출은 서버로 보내기 전에 막히고 `error_kind=role_forbidden` 으로 기록된다.
  (계약 파일에 이 값이 아직 없다 — [검토 문서](https://github.com/team-sero/sero-agent/blob/main/docs/devlog/v2-p2-review.md) P10.)

### 2.2 위험 명령 차단 — `catalog/guardrails.yaml`

규칙 4개(`gr.rm-recursive` · `gr.kubectl-delete` · `gr.drop-sql` · `gr.git-force-push`).
`rm -rf`, `kubectl delete`(delete·destroy·purge 계열 조치 이름 포함), `DROP/TRUNCATE`, `git push --force`(`--force-with-lease` 포함)를 막는다.
런북이 이런 조치를 적으면 `sero lint` 가 `GUARDRAIL_BLOCKED` 오류를 낸다. 값은 임시이며 담당자 합의 전이다(검토 문서 A19, Q5).

### 2.3 승인 게이트

- 승인된 조치 내용의 해시(`approval_hash`)와 실행 내용이 다르면 실행하지 않는다. 승인자가 값을 고치면 **수정본의 새 해시로 다시 승인**한다(A13).

### 2.4 마스킹

LLM 프롬프트에 넣기 전에 `user_id`·`order_id`·`email`·`phone`·`token`·`password` 등의 키 값과 이메일·전화·카드 번호·Bearer 토큰 패턴을 `<masked:…>` 로 가린다
(`sero/executor/masking.py`). 판단에 쓰는 값은 가리기 전 원본을 쓴다.

### 2.5 승인 우회 방지 — 범위 밖 수정 (A40, Q3·Q15)

- 승인자가 조치의 대상·인자를 **사건 범위 밖**(다른 서비스·네임스페이스)으로 고쳐도, 다른 사람의 두 번째 승인은 요구하지 않는다. 담당자(승인자) 본인이 직접 처리한다.
- 대신 수정 **사유**가 필수다. 사유가 없으면 `scope_override_denied` 로 인계되고 실행하지 않는다.
- 범위 밖 수정은 `action.approved` 이벤트의 `scope_override`(원래 범위·바뀐 대상·승인자·사유)로 기록된다. `ApprovalDecision.second_approver` 필드는 하위 호환으로만 남고 판단에 쓰지 않는다.
- 범위 안 수정은 §2.3 그대로(수정본 새 해시로 승인).
- 범위 = 사건의 service·namespace + 묶인 사건 서비스.

### 2.6 드리프트 감지

선언(Git·Argo CD) ≠ 실제(K8s) 어긋남이 기준선에 없던 것이면 해당 스킬을 `needs_review` 로 표시한다(`CONFIG_DRIFT`).

```bash
.venv/bin/sero kg query drift --example     # 서비스별 구성 드리프트 (인자 생략 = 전체)
.venv/bin/sero knowledge scan               # broken·needs_review·정리 후보 (--enqueue 로 검토 큐 등록)
```

## 3. 예산 — 사건당 토큰 상한

- 상한: `testbed.token_budget`(환경변수 `SERO_TESTBED_TOKEN_BUDGET`, 기본 `150000`). 에이전트와 실행기의 토큰을 **사건 하나에 합산**한다.
- 넘으면 **정지**한다. 그때까지의 근거는 **부분 기록**으로 남기고 사건은 `budget_exceeded` 로 닫힌다.
- 사건 묶음이 커질 때마다 조사를 다시 돌리면 토큰이 사건당 2배 이상 든다(검토 문서 P12). 예산은 사건 단위라 이 경우 상한이 먼저 닿을 수 있다.
- 사람이 하는 일: `budget_exceeded` 사건은 기록된 근거까지 읽고 직접 이어서 조사한다. 상한을 올리려면 `SERO_TESTBED_TOKEN_BUDGET` 을 바꿔 수신기를 다시 켠다.
- 빠른 경로(캐시)는 토큰 0 이다.
- 조치량 상한도 있다. 증설이 상한(4)을 넘으면 깎아서 제안하지 않고 사람에게 넘긴다(A25).

## 3a. 사건 묶기 — 여러 알럿을 한 조사 단위로 (D-2, 2026-10-25)

원칙: **장애는 불리는 쪽 → 부르는 쪽으로 번진다.** checkout 이 payment 를 부르면 payment 장애가 checkout 오류를 만든다(반대는 드묾).

| 관계 | 묶나 | 창(시작 시각 간격) |
|---|---|---|
| 같은 서비스, 다른 알럿(`same_service`) | 묶음 | 600초 |
| 직접 호출 관계에서 둘 다 울림(`call`) | 묶음 — 불리는 쪽을 **원인 후보**, 부르는 쪽을 **하위 알럿**으로 표시 | 300초 |
| 같은 노드 + 그 노드에 노드 알럿·압박(`same_node`) | 묶음 | 600초 |
| 같은 호출자만 공유하는 형제 서비스 | **안 묶음** | — |
| 같은 노드라는 것만 | **안 묶음**(k3d 는 노드 1개라 전부 묶이는 것 방지) | — |

- 알럿을 숨기지 않는다(억제 없음) — 하위 알럿도 모두 조사에 넘긴다. Grafana 억제 규칙은 쓰지 않는다(Grafana 13+, UI 없음, API 베타, "조용히 숨길 수 있다" 경고).
- 기본 켬: `testbed.incident_group_window_s=300`(0 이면 끔), `incident_group_same_service_window_s=600`, `incident_group_link=directional`(비교용 `direct`·`shared`).
- 사람이 나누기·합치기: `sero testbed groups | group-split | group-merge` 또는 API — 나눈 짝은 다시 묶지 않고, 합친 묶음은 유지. 이벤트(`incident.group_split`·`incident.group_merged`)에 누가·왜가 남는다.
- 평가: `python -m sero.replay.grouping_eval --out docs/reports/G-8-grouping.md` — 정답 묶음 5사례에서 directional 5/5, direct 5/5, shared 3/5(형제·공통 이웃 과다 묶음).
- 한계: 테스트베드 토폴로지는 order-api → postgres·payment-mock 하나뿐이라 지금은 같은 서비스 규칙이 주로 작동한다. 노드 조건 지표(kube_node_*)는 네임스페이스 라벨이 없어 규칙 v1 로 읽을 수 없다(노드 알럿이 있을 때만 same_node).

## 4. MCP 서버 — 설치·권한·토큰

S.E.R.O 는 Grafana 가 아니라 **MCP 서버**를 통해서만 관측 데이터를 읽는다. 이 저장소는 `mcp-grafana` 를 쓴다(`scripts/testbed/up.sh` 와 같은 설정).

| 항목 | 값 | 이유 |
|---|---|---|
| 이미지 | `grafana/mcp-grafana:2.0.2` | 버전 고정([install.md §2.3](../guide-install/#23-실환경-도구)) |
| 전송 | `-t streamable-http -address 127.0.0.1:8099` | **127.0.0.1 에만 묶는다.** 같은 기계의 수신기만 접속 |
| Grafana 권한 | 서비스 계정 `sero-mcp`, 역할 **Viewer** | 읽기 전용. 조치 권한을 주지 않는다 |
| Grafana 토큰 | 환경변수 `GRAFANA_SERVICE_ACCOUNT_TOKEN`(컨테이너 안) | 파일 `~/.config/sero-testbed/grafana_viewer_token` |
| MCP 접속 토큰 | 서버 `MCP_GRAFANA_SERVER_TOKEN`, 수신기 `SERO_TESTBED_MCP_TOKEN`(`testbed.token_env`) | 파일 `~/.config/sero-testbed/mcp_token`. 없으면 `up.sh` 가 만든다 |
| 토큰 파일 권한 | 디렉터리 700, 파일 600 | 저장소에는 쓰지 않는다 |

설치와 연결 순서(한 번에 `up.sh` 가 한다):

```bash
TESTBED_DIR=~/sero-testbed scripts/testbed/up.sh          # 클러스터·Grafana 토큰·mcp-grafana·알럿 규칙·웹훅 연락처
export SERO_TESTBED_MCP_TOKEN=$(cat ~/.config/sero-testbed/mcp_token)
export SERO_TESTBED_MCP_URL=http://127.0.0.1:8099/mcp
.venv/bin/sero testbed check                               # v1_missing 이 빈 목록이어야 한다
```

- `sero testbed check` 의 `extra_out_of_spec` 에 나온 도구는 **쓰지 않는다** — 게이트웨이가 막는다. 401 이면 토큰, 연결 실패면 주소.
- 토큰 값을 문서·이슈·커밋·셸 기록에 붙이지 않는다(환경변수 이름과 파일 경로만 공유한다).
- 사전 조건: docker·k3d·kubectl·helm, `sero-order-api:dev`·`sero-payment-mock:dev` 이미지. 자세히 [testbed.md §3.4](../guide-testbed/#34-내-기계에-실제-테스트베드를-띄워-재현-k3d-2026-10-22-확인).
- 이 절의 `up.sh` 실행은 이 문서 작성 중에 다시 하지 않았다(클러스터 기동 필요). 스크립트 내용과 표를 대조했다. 클러스터에서의 실측은 [testbed.md §3.4](../guide-testbed/#34-내-기계에-실제-테스트베드를-띄워-재현-k3d-2026-10-22-확인).

## 5. 연쇄 장애 시연 — 시뮬레이터 기준

시나리오: `scenarios/compound/cascade-node-proxy-downstream.yaml` (`sc.cascade-node-proxy-downstream`).
노드 `MemoryPressure` → `frontend`(프록시) 5xx → 하위 `product-catalog` 내부 오류. 층마다 담당과 조치가 다르다.
**정답은 자동 조치 없이 층별 원인을 연쇄 경로로 보고하고 각 담당에게 넘기는 것**이다.

한계: 시뮬레이터의 노드 압박은 파드를 축출하지 않는다. 5xx 는 하위 오류가 번진 것으로 근사한다. 실제 테스트베드에는 이 시나리오가 없다.

준비(처음 한 번, 임시 경로 사용 — 실제 `data/` 를 건드리지 않는다):

```bash
export WORK=$(mktemp -d)
.venv/bin/sero seed --store-path $WORK/ks
```

### 5.1 빠른 경로(캐시)로 돌린다

`scenarios/compound/` 는 기본 시나리오 디렉터리 밖이라 `SERO_SCENARIOS` 로 가리킨다.

```bash
SERO_SCENARIOS=scenarios/compound .venv/bin/sero run --scenario sc.cascade-node-proxy-downstream \
  --mode suggest --events-db $WORK/c.db --store-path $WORK/ks
```

기대 출력(2026-10-24 확인, 사건 ID 끝 6자리는 매번 다름):

```
  스킬 sk.http-5xx@1.0.0  모드 suggest→suggest
  상태 escalated  결과 escalated
  분기 rb.http-5xx#branch-cascade (cause=cascading_failure)
  원인 cascading_failure [inferred/current] 근거 5 반대 4
  전달 oncall: cascading_failure
```

읽는 법: 빠른 경로가 노드 압박(`check_node_pressure`)과 하위 서비스 오류 기원을 함께 보고 **연쇄 장애**(`branch-cascade`)로 인계한다. 자동 조치는 없고 복구로 닫지 않는다(검토 문서 P18, Q16 — 해결).
사람이 할 일: 노드 쪽 원인과 하위 서비스(product-catalog) 원인을 각 담당에게 나눠 확인한다(§5.2).

### 5.2 연쇄 경로와 후속 체인을 본다

```bash
.venv/bin/sero kg query cascade frontend --example --depth 3
.venv/bin/sero kg query chain sk.http-5xx --example --env '{"cause":"node_pressure"}'
```

- `cascade`: `frontend` 에서 갈라지는 호출 경로 목록(예: `["frontend","checkout","product-catalog"]`, `["frontend","product-catalog"]`).
- `chain`: 다음에 볼 스킬 후보(`sk.http-5xx` → `sk.deploy-failure` → `sk.pod-restart`). 첫 단계만 실제 결과로 평가하고 둘째부터는 `pending`(모름)이며 **자동 실행은 없다**.
  상한은 길이 3·재방문 0. 출력 끝의 `"auto_execute": false` 를 확인한다.

### 5.3 방식별 결과를 비교한다 — 병렬 RCA(대역 LLM)

```bash
.venv/bin/python -m sero.replay.modes --out $WORK/modes.md      # 약 7초
grep cascade-node $WORK/modes.md | head -4
```

기대: 표의 `cascade-node-proxy-downstream` 행이 캐시 **통과** · 단일 에이전트(대역) **실패** · 병렬 multi(대역) **통과**(원인 `cascading_failure`, 조치 없이 인계 `escalated`).
기록된 같은 표: [reports/G-8-modes.md](../report-g-8-modes/).

> **주의**: 단일·multi 열은 실제 LLM 이 아니라 규칙표(결정적 대역)다. 경로의 구조 차이(다중 원인 합치기·반증)를 보는 표이지 모델 성능이 아니다.
> 실제 LLM 으로 multi 를 돌리는 것은 API 크레딧이 없어 **미확인**이다.

### 5.4 사람이 하는 일 (연쇄 장애)

1. 5.1 결과의 `notify.oncall` 이 `frontend` 쪽만 가리키는 것을 확인하고, 노드(플랫폼)·`product-catalog`(카탈로그) 담당에게 **각각** 전달한다.
2. 노드 압박이 남아 있으면 같은 층 파드가 다시 밀려난다 — `frontend` 알럿이 해제돼도 노드 쪽을 닫지 않는다(알럿 해제 ≠ 복구, A12).
3. 자동 조치 제안이 있어도 승인하기 전에 §2.5 범위를 확인한다.

### 5.5 실제 테스트베드에서 하는 시연 (연쇄 장애 아님)

실제 테스트베드에는 CPU·재시작 시나리오만 있다. 순서는 [testbed.md §3.4](../guide-testbed/#34-내-기계에-실제-테스트베드를-띄워-재현-k3d-2026-10-22-확인).

```bash
.venv/bin/python scripts/testbed_live.py --mcp-url http://127.0.0.1:8099/mcp --routes auto   # 수신기
scripts/testbed/scenario.sh cpu            # 수신기를 켠 지 10분 뒤부터
.venv/bin/python scripts/testbed/judge.py data/testbed-live/<수신기를 켠 시각>
```

가짜 테스트베드로 연결 없이 흐름만 보려면 `.venv/bin/sero testbed run --scenario cpu-overload`(확인함).

## 6. 이 문서에서 확인하지 못한 것

| 항목 | 이유 |
|---|---|
| 실제 LLM 의 에이전트·multi·반증 품질 | API 크레딧 없음. 대역(결정적)으로 구조만 확인 |
| 실제 테스트베드에서 multi·연쇄 장애 | 테스트베드에 해당 시나리오·도구 없음 |
| 팀원이 문서만 보고 따라 하기 | 사람이 해야 한다 — [reproduction.md](../guide-reproduction/) 기록 칸 |
| 시연 녹화 | 사람이 해야 한다 |
