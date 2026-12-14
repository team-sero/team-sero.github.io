# 합의 대기 11건 대안 + 실제 평가 환경 설계 (초안, 2026-10-25)

> 작성: Claude, 검토: 조윤재. 상태: 묶음 1(A1+A5+B-12) **구현됨**(2026-10-26, 플랜 26102601, `docs/devlog/run-context.md`),
> 묶음 3(A3) 결정 (가) — 플랜 26102602 대기, 묶음 2(A2) 범위 (가) 중 A2-4·② 구현됨·나머지 A2 전용 플랜 예정, 나머지는 설계 초안.
> 기준: 원본 브랜치 `wip/v2-card-split`(21fcaf7), 검토 문서 `docs/devlog/v2-p2-review.md` A1~A11.
> 현재 프로젝트 조건(설계 전제)
> - 에이전트가 주 경로이고 스킬은 빠른 경로(캐시)다(설계 의도).
> - 테스트베드(김재걸)는 읽기 전용이다. MCP 도구는 5개뿐이고 namespace 는 baemin 이다.
> - 승인은 담당자가 직접 한다(Q3·Q15). 범위 밖 수정은 사유를 기록한다.
> - MVP PR(#36~#46)은 10-22 내용으로 고정했다. 새 작업은 별도 브랜치에서 한다.
> - **API 크레딧이 없다.** 그래서 지금까지 에이전트 경로는 대역 LLM 으로만 시험했다.

## 발표 목표 6개 ↔ 현재 구현 ↔ 측정 방법

| # | 목표 | 현재 구현 | 지금 측정 가능? |
|---|---|---|---|
| 1 | MCP 연결로 관측 범위 확장 | 테스트베드 mcp-grafana 도구 5개(`sero/testbed/mcp.py`). 실환경 어댑터는 MCP 가 아니라 HTTP 직접 호출(`sero/realenv`) | 아니오 — 서버 1개, 도구 5개 |
| 2 | 오케스트레이션으로 역할을 나눠 RCA | `sero/agent/multi.py`: 수집 3 → 분석 → 반증 → 결론 합치기 | 흐름만 확인(대역 LLM) |
| 3 | 반증 에이전트로 환각 통제 | 반증 판정 + 기각권, 근거 없는 판정은 무효 | 흐름만 확인 |
| 4 | 위험 명령 차단·HITL·드리프트 가드레일 | `guardrails.yaml`, 실행기 게이트, 승인, `kg/drift.py` | 단위 시험만 |
| 5 | 복합·연쇄 장애 E2E | 시뮬레이터 복합 장애, sk.http-5xx 연쇄 분기 | 시뮬레이터에서만 |
| 6 | 분석·검증·통제 3대 전문 에이전트를 한 워크플로우로 | 분석·검증은 에이전트, **통제는 에이전트가 아니라 실행기 코드**(`executor/engine.py`·`agent/scope.py`) | 이름과 구조가 다름 → D 절 |

결론: 2·3·5·6번은 **실제 LLM + 실제 장애 데이터**가 있어야 수치로 말할 수 있다. 1번은 MCP 서버가 늘어나야 측정할 수 있다.

---

## A. 합의 대기 11건 — 무엇을 정하는지, 대안, 추천

### 묶음 1 — 기록 형식 + 저장 (A1 + A5 + B-12 저장): **확정안 v2 (2026-10-26)**

> v1(2026-10-25) 제안에 외부 검토 2건을 코드·명세 원문과 대조해 반영했다.
> **B-12 저장 연동도 우리가 직접 구현한다**(사용자 결정 2026-10-26). 그래서 김성언 합의 질문은 없어졌다.
> 표기: [코드] = 지금 코드에 이미 있음, [명세] = OTel/MCP 규약 원문 확인, [설계] = SERO 자체 선택.

**무엇을 정하나.** 조사가 돌 때 남기는 기록이 대상이다.
- (A1) 어떤 식별자를 붙이고 어떤 이벤트를 남길지
- (A5) 그 기록과 OTel 스팬의 관계
- (B-12) 기록을 어떻게 저장하고 조회할지

#### 1-1. 원칙 (바꾸지 않는다)
1. **이벤트 표가 원본이고 스팬은 파생물이다** [설계]. 스팬을 꺼도 감사·재생·평가 결과가 같아야 한다. OTel 이 요구하는 것이 아니라 SERO 의 감사(승인 해시)와 오프라인 재생 요구에서 나온 원칙이다.
2. **이벤트는 추가만 한다.** 저장소는 지금도 INSERT 만 한다 [코드 `events.py` append].
3. **trace 는 코드가 찍는다.** LLM 출력이 식별자를 정하지 못한다.
4. **도구 호출의 기록·역할 검사·차단은 게이트웨이 한 곳에서 한다** (D-8 단일 지점).
5. **조치 이벤트 사슬(`approval_hash`)의 계산·검증 의미는 그대로 둔다.**
6. **필드는 추가만 하고 기존 의미는 바꾸지 않는다.** 예전 기록도 읽을 수 있어야 한다.
7. **일반 수집 경로(Tempo 등)로 가는 스팬에는 식별자·코드값만 넣는다** [명세: OTel 데이터 최소화 권장, GenAI 내용 속성은 opt-in].
   예외(사용자 결정 2026-10-26): 사람이 검토하는 LangSmith 경로에는 검토 환경(실환경 아님)에서만 프롬프트·응답·도구 결과를 마스킹·크기 상한을 두고 넣는다.
   일반 경로 내보내기는 내용 속성을 지운다.
8. **평가 정답은 대응 기록과 다른 저장소에 둔다.** 운영 에이전트에 노출하지 않는다 (AGENTS.md).

#### 1-2. 식별자 계층
| 식별자 | 의미 | 결정 |
|---|---|---|
| `incident_id` | 사건 | 그대로 |
| `run_id` | **경로 실행 1회** [코드] | **의미를 유지한다.** 캐시 → 에이전트 이어받기, 묶음 재조사, 해제 후 재확인은 각각 새 run_id 로 실행된다(`orchestrator.py` `_context`). 이 값은 테스트베드 MCP `_meta sero/run_id` 로 **외부에 나가는 계약값**이라 의미를 바꾸면 안 된다. (v1 의 "조사 1회 = run_id" 는 이어받기 흐름과 맞지 않아 철회) |
| 조사 1회 | 같은 사건·같은 단계의 run 연결 | 새 이벤트 **`run.started`** `{route, phase, parent_run_id, reason, profile, mode, mcp_servers}`. 이어받은 실행은 `parent_run_id` 로 앞 실행을 가리킨다. 모든 이벤트에 `investigation_id` 를 반복하지 않고, 연결 정보는 이 이벤트 한 곳에만 둔다 |
| `agent_role` | 역할 — 닫힌 집합 `investigator · collector · analyzer · verifier · controller` | 코드의 역할 id(`roles.yaml`: collector·analyzer·verifier)와 같다 [코드]. investigator(단일 에이전트)·controller(통제)를 더한다 |
| `agent_name` | 같은 역할의 인스턴스 — collector 의 수집 초점 `workload · deploy_config · dependency` | 지금은 `budget_label="collector:workload"` 문자열에만 있다 [코드]. 초점이 늘어도 enum 을 고치지 않게 분리한다 (v1 의 `collector.workload` 철회) |
| `step` | 역할 인스턴스 안의 순서 | **식별자가 아니다.** 전역 순서는 저장소 `seq` 가 준다. 지금 다중 에이전트는 결정적 순차 실행이라 충돌이 없다. 병렬화할 때 `agent_step_id` 를 추가한다 |
| `tool_call_id` | MCP 호출 1건 | 게이트웨이가 이미 한 번만 만들어 `mcp.called`·`mcp.result` 에 같이 쓴다(`GatewayCall.id`) [코드]. trace 값은 같은 함수에서 그 값을 복사한다. 게이트웨이에는 재시도가 없어 LLM 이 다시 부르면 새 호출이 된다. 게이트웨이 재시도를 도입하면 그때 `attempt` 를 더한다 |
| `mcp_server` | 호출한 MCP 서버 이름 | 프로파일(A3)의 서버 이름 |

#### 1-3. trace 스키마
```yaml
trace:                 # 필드 이름은 호환을 위해 유지, 의미는 '실행 문맥'
  run_id: str          # 실행 문맥 필수 유형에서 필수
  route: cache|agent   # 위와 같음
  skill_id, skill_version, node_id     # cache 경로 (agent 경로는 호환용 고정값 skill_id="sk.agent", skill_version="agent" 유지)
  agent_role, agent_name, step         # agent 경로
  tool_call_id, mcp_server             # mcp.* 에만
  trace_id, span_id                    # 스팬이 켜져 있을 때만
```
- **실행 문맥 필수 유형**: `run.*` · `node.*` · `tool.*` · `expr.evaluated` · `edge.taken` · `mcp.*` · `agent.*` · `hypothesis.updated` · `diagnosis.created` · `action.*` · `escalated`.
- **선택 유형**: `incident.*` · `skill.selected/no_match` · `fault.*` · `invariant.evaluated`. 실행 밖에서도 생긴다.
- 처음에는 필수 위반을 경고로만 기록하고, 소비자 전환이 끝나면 엄격 모드로 바꾼다.
- 조치 이벤트: 5종 이름은 유지한다.
  - `action.approved` 는 `approver`·`via` 가 필수이고, 범위 밖 수정이면 `scope_override_reason` 도 필수다 (Q3·Q15).
  - `action.requested.proposed_by` 는 `skill@version` 또는 `agent:<role>` 이다.

#### 1-4. 신뢰 경계 — 역할은 누가 정하나 (검토 P0-1)
- **지금**: 역할은 오케스트레이터가 만든 게이트웨이 객체에 묶여 있다(`as_role()` 은 ContextVar 가 아니라 새 `McpGateway` 를 돌려준다) [코드]. LLM 이 정하는 것은 `tool`·`arguments` 뿐이라, 인자에 역할을 넣어도 권한이 바뀌지 않는다.
- **구멍 1**: `role=None` 게이트웨이는 "제한 없음"이다 [코드]. → **agent 경로에서는 역할 없는 호출을 거부**한다. base 게이트웨이는 오케스트레이터와 캐시 경로만 갖는다.
- **구멍 2**: 게이트웨이를 거치지 않는 경로가 있다. `sero/realenv` HTTP 어댑터가 백엔드를 직접 부르고, 사례 탐색 LocalTool 은 RolePolicy 만 거친다. → 평가 프로파일에서 realenv 직접 호출을 끄고, LocalTool 도 같은 trace 형식으로 기록한다.
- **보안 경계는 "LLM 출력 ↔ 코드"다.** 같은 프로세스의 코드는 신뢰 범위 안으로 본다. MCP 명세가 이 구조를 직접 요구하지는 않는다. Confused Deputy 등 MCP 보안 지침을 적용한 [설계] 판단이다.

| 구성 요소 | 책임 |
|---|---|
| 오케스트레이터 | 실행 문맥(run_id) 발급, 어떤 역할을 띄울지 결정, 역할별 게이트웨이 생성 |
| 게이트웨이 | 역할별 도구 권한 검사, 호출 ID 발급, `mcp.called`/`mcp.result` 기록, 규칙(namespace·시각) 검사 |
| 정책(가드레일·실행기) | 위험 명령·조치 실행 조건 검사, 승인 해시 |

#### 1-5. 근거(`evt:`) 검증 — 2단 (검토 P0-2)
**1단: 결정적 검사 (코드)**
- **존재성·사건 일치는 구조적으로 보장된다** [코드]. 에이전트는 근거 풀의 ID 중에서만 고를 수 있고 링크 문자열은 코드가 만든다(`role_agents.py` `_known`). 사후 검사도 이미 있다: `records.cause_evidence`(다른 사건·없는 링크 → dangling), C-10 궤적 검사(`EVIDENCE_UNKNOWN · NOT_RESULT · AFTER_CONCLUSION`).
- **추가 1 — 근거 유형**: 관측(`mcp.result`·`tool.result`, ok=true)만 근거로 인정한다. 추론 이벤트(`agent.role_step`, `hypothesis.updated`, `diagnosis.created`)는 근거가 될 수 없다. "결과 없음"(empty=true)은 관측이므로 인정한다.
- **추가 2 — 다른 실행 인용**: 같은 사건이면 허용한다. 캐시 → 에이전트 이어받기 때문에 **같은 run 만 허용하면 지금 흐름이 깨진다**. 대신 `parent_run_id` 체인 밖의 실행이면 `prior_run` 으로, 근거 시각이 사건 시작보다 이르면 `stale` 로 표시한다.

**2단: 의미 검증** — 인용한 관측이 주장을 실제로 뒷받침하는지 본다.
- 실행 중에는 반증 에이전트가 맡는다.
- 평가에서는 판정자가 맡는다 (SREGym 판정 질문, 또는 우리 표본 판정).

**지표**

| 지표 | 정의 |
|---|---|
| `dangling_rate` | 구조상 0 이어야 함 |
| `wrong_type_rate` | 추론 이벤트를 근거로 인용한 비율 |
| `stale_citation_rate` | 오래된 근거를 현재 상태 주장에 쓴 비율 |
| `unsupported_claim_rate` | 의미 검증에서 뒷받침되지 않은 주장 비율 |
| 반증 기각 적중률 | 틀린 원인을 기각한 비율 / 맞는 원인을 기각한 비율 |

#### 1-6. 관측값 보존 — 검토에 없던 구멍
- 캐시 경로의 `tool.result` 는 이미 `output`·`raw`·`attempt` 를 남긴다 [코드 `engine.py` 475].
- 에이전트 경로 MCP 게이트웨이의 `mcp.result` 에는 질의·성공 여부·소요 시간만 있고 **관측값이 없다** [코드 `gateway.py`]. 그래서 에이전트가 인용한 `evt:` 가 무엇을 보여줬는지 기록만으로 알 수 없고, 1-5 의 2단 검증·재생·평가 판정이 불가능하다.
- → `mcp.result` 에 캐시 경로와 **같은 이름**으로 다음을 저장한다.
  - `output`: 정규화 결과. 비밀값을 가리고 비신뢰 입력으로 감싸며, 상한 64KB
  - `output_sha256`: 전체 결과의 해시
  - 상한을 넘으면 `output_ref`: 내용 주소(해시) 파일 저장소
- 스팬에는 넣지 않는다 (원칙 7).

#### 1-7. 호출 기록 완결성
- `normalize_result` 등에서 예상하지 못한 예외가 나면 `mcp.called` 만 남고 `mcp.result` 가 없다 [코드]. → `call()` 을 try/finally 로 감싸 항상 `mcp.result`(`error_kind=internal`)를 남긴다.
- 프로세스가 죽어 남은 짝 없는 호출은 `records` 가 `incomplete_calls` 로 찾아낸다.

#### 1-8. 스팬 (A5)
- **실행 중에 만든다.** 지금 `RunTrace` 가 `emit()` 시점에 스팬을 실시간으로 여닫고 부모 관계를 메모리로 관리한다 [코드]. 그래서 이벤트에 `parent_span_id`·시작·종료 시각을 저장하지 않는다. 이벤트에서 스팬을 재구성하는 것은 요구사항이 아니다.
- 스팬 트리 [명세 확인]:
```
invoke_workflow sero.investigation       INTERNAL   # 다중 에이전트 run — 코드 오케스트레이터가 여러 에이전트를 조율
├─ invoke_agent collector                INTERNAL   # sero.agent.name=workload
│   └─ tools/call query_prometheus       CLIENT     # MCP 규약 스팬 + gen_ai.operation.name=execute_tool (한 호출 = 스팬 하나)
├─ invoke_agent analyzer
├─ invoke_agent verifier
│   └─ tools/call query_loki_logs
└─ sero.control                          INTERNAL   # 통제 — 결정적 코드라 GenAI 연산 아님, sero.* 스팬
단일 에이전트 run : invoke_agent investigator 가 루트 (standalone agent 에는 workflow 스팬을 쓰지 않는다 — 명세)
캐시 run          : 지금의 sero.execution → sero.node.* → sero.tool (GenAI 연산 아님)
```
- 속성 [명세 확인]:
  - **표준 속성**: `gen_ai.operation.name` · `gen_ai.workflow.name` · `gen_ai.agent.name` · `gen_ai.tool.name` · `mcp.method.name=tools/call` · `jsonrpc.request.id`
  - **SERO 속성**: `sero.run.id` · `sero.incident.id` · `sero.agent.role` · `sero.agent.name` · `sero.mcp.server` · `sero.tool.call.id`
  - **`gen_ai.tool.call.id` 는 쓰지 않는다.** 명세상 "모델·공급자가 준 ID 가 있을 때만" 쓰는 속성이다. 우리 LLM 호출은 공급자의 도구 호출 기능이 아니라 JSON 구조화 출력이라 그런 ID 가 없다.
  - MCP 자동 계측은 켜지 않는다. 명세가 한 호출에 스팬 두 개를 금지한다.
  - 내용 속성(`gen_ai.input.messages`·`gen_ai.tool.call.arguments/result`)은 끈다.
- GenAI 규약은 아직 Development 단계라 이름이 바뀔 수 있다. 그래서 매핑을 **어댑터 한 파일**에 가둔다.
- **평가 환경 격리**: 에이전트 스팬은 별도 수집 경로(별도 Tempo 또는 테넌트)로 보낸다. 평가 프로파일의 트레이스 MCP 서버는 애플리케이션 Tempo 만 가리킨다. 사전 점검에서 에이전트의 `service.name` 이 MCP 조회 결과에 보이지 않는지 확인한다. 이렇게 해서 에이전트가 자기 스팬을 장애 근거로 읽는 순환을 막는다.

#### 1-9. 저장 (B-12 — 직접 구현)
- **이벤트 표 6칸은 그대로** 둔다(`id·incident_id·ts·type·payload·trace`).
- 자주 조회하는 `run_id`·`route`·`agent_role` 은 **SQLite 가상 생성 칸**(`json_extract(trace, …)`)과 색인으로 올린다. 이 기계의 SQLite 는 3.37.2 다. 가상 칸은 `ALTER TABLE ADD COLUMN` 으로 붙일 수 있어 **기존 DB 마이그레이션이 필요 없다**.
- **예전 기록 읽기 규칙** `resolve_route(event)`. 확정할 수 없으면 `unknown` 이다. 평가에서는 `unknown` 을 따로 집계한다.
  1. `trace.route` 가 있으면 그 값
  2. `mcp.*` 는 `payload.caller` 로 판단: `fast_path`·`recipe:*` → cache, `agent`·역할 이름 → agent [코드 확인]
  3. `skill_id == "sk.agent"` → agent
  4. 그 밖에 `skill_id` 가 있으면 cache
  5. 나머지는 `unknown`
- **평가 정답 분리** (B-12 완료 기준 3): 주입 사실(`fault.injected` 의 시나리오·장애·시각)은 이벤트에 남기고, **`ground_truth` 값만** 별도 평가 저장소(다른 DB 파일)로 옮긴다. F-5(`improve/extract.py`)는 그 저장소를 명시적으로 읽는다. 시나리오 ID 로 녹화를 찾는 `replay/runner.py` 는 그대로 동작한다. 검토 문서 P4 를 해소한다.
- 조회: 사건 전체 기록(`incident_record`, 있음) · run 체인 · 역할·MCP 서버별 집계 · 짝 없는 호출.

#### 1-10. 1단계 완료 기준
스팬을 끈 상태에서 다음을 모두 만족해야 한다.
- 사건 하나에서 `run.started` 체인을 따라 수집 → 분석 → 반증 → MCP 호출(관측값 포함) → 근거 인용 → 판정까지 기록만으로 추적된다.
- `dangling_rate = 0`, 짝 없는 호출 0, `route=unknown` 은 예전 기록에서만 나온다.
- 기존 시험(1508)이 통과한다.

#### 1-11. 구현 순서 (파일)
1. `sero/contracts/events.py` — trace 도우미(`make_trace`, `resolve_route`), 실행 문맥 필수 검사(경고 → 엄격), `run.started` 등록, 생성 칸·색인
2. `sero/testbed/gateway.py` — trace 찍기, 관측값 저장, try/finally, agent 경로 역할 필수
3. `sero/agent/role_agents.py` · `investigator.py` · `multi.py` · `roles.py` — `_emit` 을 도우미로, `agent_role`·`agent_name`
4. `sero/executor/engine.py` — `route=cache` 추가 (기존 필드 유지)
5. `sero/agent/orchestrator.py` — `run.started`(`parent_run_id`)
6. `sero/contracts/records.py` · `sero/consistency/trajectory.py` — 근거 유형·`prior_run`·`stale`·짝 없는 호출
7. ~~소비자 도우미 전환~~ → **변경 없음**(2026-10-26 정정). 캐시 경로 trace 키는 그대로이고, 에이전트 경로도 `skill_id="sk.agent"` 를 유지한다. 그래서 `kg/staleness` · `lifecycle/promotion` · `kg/relations` · `kg/loaders` · `replay/runner` 는 지금처럼 동작한다. route 구분이 필요한 새 집계만 `resolve_route` 를 쓴다
8. 평가 정답 저장소 분리 — `executor/pipeline.py`·`replay/qualify.py`(쓰기), `improve/extract.py`(읽기)
9. `sero/executor/tracing.py` 확장 — 에이전트·MCP 스팬, GenAI 어댑터 파일, 평가 격리 설정

**근거 문서**
- OTel GenAI 스팬·에이전트 스팬: https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-spans.md · https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-agent-spans.md (`gen_ai.tool.call.id` 조건, `invoke_workflow` 정의 원문 확인)
- OTel MCP 규약: https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/mcp.md (MCP tools/call 스팬 = execute_tool 호환, 중복 스팬 금지)
- OTel 민감 정보 처리: https://opentelemetry.io/docs/security/handling-sensitive-data/
- MCP 보안 지침: https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices

### 묶음 2 — 진단 출력 스키마 (김성언): A2

**무엇을 정하나.** 조사 결과(진단)에서 원인 하나하나의 **상태 값**과 사건 전체의 **종결 유형**이다.

**현재 코드.** 원인 상태는 `confirmed · inferred · unresolved · refuted · remediated` 5종으로, 임시 결정대로 이미 반영했다. 종결 유형은 `remediated · no_action · escalated · budget_exceeded` 4종이다.

**지금 상태에서 생긴 문제.** 원인이 `memory_limit` 같은 **원인 종류 이름**뿐이고, **어느 객체가 원인인지**(`baemin/Deployment/order-api`)와 **영향 범위**가 없다. 외부 평가는 둘 다 요구한다.
- ITBench-AA 는 원인 엔터티 `ns/Kind/name` 목록으로 채점한다.
- SREGym 은 판정 질문 9개로 채점하며, 질문은 위치·성격·영향 범위 세 축이다.

이 정보가 없으면 평가 어댑터가 자유 텍스트에서 추측해야 해서 점수가 우리 실력이 아니라 변환 품질에 좌우된다.

**대안**
| | 내용 |
|---|---|
| 가 | 지금 그대로(상태 5 + 종결 4) |
| **나 (추천)** | 가 + 원인에 `entity`(K8s 객체 `ns/Kind/name`, 선택)·`fault`(성격 한 줄), 진단에 `impact_scope`(영향받은 서비스 목록)를 **선택 필드**로 추가. 기존 기록은 그대로 유효 |
| 다 | 상태는 3종으로 되돌리고 기각·복구는 별도 필드(`refutation`·`verification`) — 스키마 변화는 작지만 카드 문구(F-078)와 다르고 이미 구현한 것을 되돌림 |

### 묶음 3 — 스킬과 프로파일의 경계 (김성언 D-001): A3 — **결정 (가), 구현됨(2026-10-26, 플랜 26102602)**

> **최종 결정**: 프로파일은 확장하지 않는다(아래 "나" 철회). 조직 맥락 = KG 조회(`service_context`), 선언된 실행 상한(D-001·D-004)은
> 실행기가 적용, 사람의 모드 초과는 사유 기록 시 프로파일 상한만. 실행 환경 설정(MCP 서버·도구 범주·조회 규칙)은 SREGym 연동 때 —
> 외부 검토의 합성 규칙(권한 교집합·금지 합집합·`min_step_s` 큰 값·상한 작은 값, kubectl 인자 검사, 전역 가드레일 별도)을 그때 적용한다.
> 아래는 결정 전 논의 기록이다.

**무엇을 정하나.** 스킬(조사·조치 **절차**)과 도메인 프로파일(그 절차를 돌리는 **환경의 규칙**)에 각각 어떤 필드를 둘지다.

**현재 코드.** 프로파일은 `id · namespaces · autonomy(default/max_mode) · limits`이고 `otel-demo` 기준 2개(default·sandbox)다. 스킬 `max_autonomy` 와 프로파일 상한 중 작은 쪽이 적용된다.

**지금 상태에서 생긴 문제.** 환경이 3~4개로 늘어난다: 테스트베드 baemin(읽기 전용, 도구 5개), 시뮬레이터, 평가 환경 SREGym(쓰기 가능, MCP 서버 4개 이상), ITBench-AA(파일 스냅샷). 지금은 **환경별 도구 목록과 규칙**(namespace 강제, 시작 시각 하한 등)이 `sero/testbed/rules.py` 에 baemin 기준으로 고정돼 있다. 관측 범위 확장(목표 1)을 하려면 환경마다 붙는 MCP 서버를 바꿀 자리가 필요하다.

**대안**
| | 내용 |
|---|---|
| 가 | 임시 결정 그대로(스킬 = 절차, 프로파일 = namespace·자율 상한·한도) |
| **나 (추천)** | 가 + 프로파일이 **환경 선택점**이 된다: `mcp_servers`(서버 이름·주소 환경변수·허용 도구), `query_rules`(namespace 강제·시작 하한·구간 상한), `forbidden_actions`, `executor_mode`(A6). 스킬은 절차만 갖고 도구는 레시피 ID 로 참조(지금과 같음) |
| 다 | 환경 설정을 프로파일과 별도 파일(`environments.yaml`)로 분리 — 김성언 프로파일 스키마를 건드리지 않지만 설정이 두 곳으로 나뉨 |

### 묶음 4 — 조치 실행 모드 (팀·멘토): A6

**무엇을 정하나.** 조치를 **제안만 할지(suggest)**, **사람 승인 뒤 실행할지(approve)**, **정책이 허용한 조치는 자동 실행할지(policy-auto)**다.

**현재 코드.** 3종 모두 구현돼 있고 기본값은 `approve`(설정 `SERO_EXECUTOR_MODE`)다. policy-auto 는 노드 정책이 없으면 approve 로 내려가고, 사후 조건이 실패해도 approve 로 내려간다.
임시 결정: 테스트베드·실환경 suggest, 시뮬레이터 approve, policy-auto 는 등록된 작은 조치만.

**지금 상태에서 생긴 문제.** 실제 평가(SREGym)는 **조치까지 해야 복구 점수**가 나온다. 테스트베드처럼 suggest 로 두면 목표 4·5(HITL·E2E)를 측정할 수 없다. 반대로 전부 자동으로 하면 "위험 조치는 사람에게 묻는다"를 보여줄 수 없다.

**대안**
| | 내용 |
|---|---|
| 가 | 임시 결정 그대로(환경별 기본값을 설정으로) |
| **나 (추천)** | 모드를 **프로파일 필드**로 둔다(A3-나). 평가 프로파일은 `approve` + **평가용 승인자**: 가드레일을 통과한 제안은 승인하되, 승인 요청 수·위험 등급·대기 시간을 기록한다. 그러면 "사람이 몇 번 개입해야 했나"가 지표가 된다. 위험 등급이 높거나 가드레일에 걸린 조치는 자동 승인하지 않고 거절 기록을 남긴다(차단 성능 측정) |
| 다 | 평가에서만 policy-auto 전면 허용 — 복구 점수는 오르지만 HITL 측정 불가 |

### 묶음 5 — 런북 출처 표기 (팀): A4

**무엇을 정하나.** C-3·C-4 런북이 공개 자료(kube-prometheus·OTel Demo)를 재구성한 것이라는 사실을 어디에 적을지다.
- **임시 결정**: frontmatter `basis`·`sources` 에만 적는다.
- **추천 (나)**: frontmatter 를 원본으로 두고, 렌더러가 문서 상단에 "공개자료 기반 재구성 — 출처: …" 한 줄을 **자동으로** 넣는다. 두 곳을 손으로 맞출 필요가 없고 카드 문구도 그대로 충족한다. 작업량은 렌더러 몇 줄이다.

### 묶음 6 — G-10 문서·사람이 할 일: A7~A11

| 항목 | 지금 | 추천 대안 |
|---|---|---|
| A7 버전표 | 이 기계 실측값을 손으로 적음 | **`sero doctor --versions`**(또는 스크립트)로 실제 설치된 버전을 출력해 표를 만든다. 환경별 열(테스트베드 k3d / 평가 kind / 시뮬레이터). A-2 값이 나오면 같은 명령으로 갱신 |
| A8 문제 해결 | `docs/troubleshooting.md` §4 표 3칸이 "(팀 기록 필요)" | 지금 틀 유지. 평가 환경 구축에서 겪는 결함을 §5 로 추가. 4주차 3건은 김재걸·김성언에게 칸 채우기 요청 |
| A9 팀원 재현 | 기록 양식(`docs/reproduction.md`) 있음, 비어 있음 | 사람이 할 일이라 대체 불가. 다만 **사전 점검**으로 새 컨테이너(깨끗한 Ubuntu)에서 문서 명령만 따라 실행하는 자동 재현을 먼저 돌려, 팀원이 겪을 문제를 줄인다 |
| A10 시연 백업 | 없음 | 평가 환경 E2E 실행 때 **같이 남긴다**: 터미널 녹화(asciinema), 에이전트 궤적 트레이스(묶음 1-나의 GenAI 스팬, Tempo 내보내기), Grafana 화면 |
| A11 [P0] 팀원이 문서만 보고 MVP 1회 | 미실행 | A9 와 같은 실행으로 처리. 김성언 또는 김재걸 1명이 1회 실행하고 R-2 를 기록 |

### D. 설계 차이 1건 — "통제 에이전트" (목표 6)

발표는 **분석·검증·통제 3대 전문 에이전트**인데, 코드는 수집 3 → 분석 → 반증(검증)까지만 에이전트다. 통제(가드레일·승인·사후 검증)는 실행기 코드다.
| | 내용 |
|---|---|
| **가 (추천)** | 통제는 **결정적 코드로 유지**한다. LLM 이 우회하거나 설득할 수 없어야 하기 때문이다. 대신 워크플로우에서 하나의 역할(`agent_role=controller`)로 이름 붙여 이벤트·스팬을 내고 지표를 따로 집계한다. 발표에서는 "통제 에이전트 = 규칙 엔진 + 사람 승인 + 사후 검증"으로 설명한다 |
| 나 | 통제에 LLM 단계를 추가(조치 영향 범위·위험 평가 문장 생성) + 결정적 게이트는 그대로. 설명력은 늘지만 토큰과 지연이 늘고, LLM 판단이 차단 결정에 들어가지 않게 경계를 설계해야 한다 |

---

## B. 실제 평가 환경 — 처음부터 만들지 않고 가져다 쓰기

### B-1. 후보 비교

| 후보 | 형태 | 데이터·장애 | 에이전트 연결 | 채점 | 우리 목표와 맞는 점 | 걸리는 점 |
|---|---|---|---|---|---|---|
| **SREGym** (MIT, 2026) | **라이브** K8s 클러스터에 장애 주입 | 90문제(경량판 SREGym-Lite 17), astronomy-shop(OTel Demo) 등. AIOpsLab·ITBench 문제 포함, **동시 장애·준안정 장애**·노이즈 주입 | **MCP 서버 제공**: Prometheus·Loki·Jaeger·kubectl·제출(submit). 에이전트는 Docker 컨테이너에서 실행 | 진단 = 판정 질문 9개 LLM 판정(사람과 κ=0.90), 복구 = 문제별 오라클. 지표: 진단·복구·E2E 성공률, TTD·TTM, 토큰 | 목표 1·2·3·5·6 직접. 복구까지 측정. **Claude Code·Codex 가 이미 기준 에이전트**라 비교 대상이 있다 | kind 에서는 일부 문제 미지원. 경량판 권장 8 vCPU·16GB(이 기계 24코어·30GB, 테스트베드 k3d 와 동시 실행은 빠듯). Python 3.12(uv). 사용자 에이전트 추가 방법과 MCP 전송 방식은 문서에 없어 **코드 확인 필요**. 기준 에이전트 실행당 0.4M~2M 토큰 |
| **ITBench-AA** (IBM·Artificial Analysis, 2026-05) | **오프라인 스냅샷**(파일) | SRE 59과제: 알럿·이벤트·트레이스·메트릭·로그·토폴로지, K8s 매니페스트 | 셸로 파일 탐색(Stirrup 하네스) — MCP 없음 | 원인 엔터티(`ns/Kind/name`) 목록, **전체 재현율 조건의 정밀도**: 하나라도 놓치면 0점, 엉뚱한 원인을 더하면 감점 | 클러스터 없이 빠르고 반복 가능. **오답 원인을 더하면 감점이라 반증 에이전트의 효과(목표 3)가 점수에 그대로 드러남** | 복구 없음(진단만). 스냅샷 파일을 MCP 도구로 감싸는 얇은 서버가 필요. 라이선스 확인 필요 |
| RCAEval (RE2·RE3) | 오프라인 데이터 | 360건(Online Boutique·Sock Shop·Train Ticket), 메트릭·로그·트레이스 | 없음(CSV 등) | 원인 서비스·유형. 고전 RCA 기준 방법 15개 | 고전 방법과 비교 가능 | MCP 래퍼를 더 많이 만들어야 함. 우선순위 낮음 |
| OpenRCA | 오프라인 68GB | 335건(통신·은행·쇼핑) | 없음 | 원인 구성요소·시각·사유 | 규모 | 일부 정답이 데이터로 복원되지 않는다는 비판. 제외 |
| 김재걸 테스트베드 | 라이브 k3d | Alert 1·2 | mcp-grafana 5개 | 없음(우리가 판정) | 팀 공식 환경 | **그대로 둔다**(요청대로). [P3] 확장 대기 |

### B-2. 추천: 2단 평가

1. **빠른 회귀 — ITBench-AA 스냅샷**
   - 스냅샷 폴더를 MCP 서버로 감싼다. 도구는 `list_alerts`·`query_metrics`·`search_logs`·`get_trace`·`get_k8s_object`·`get_topology` 정도다.
   - 같은 과제를 **방식별로** 돌린다: 단일 에이전트 / 다중(반증 없음) / 다중 + 반증 / 캐시 경로.
   - 클러스터가 필요 없어 코드를 바꿀 때마다 돌릴 수 있다.
2. **실전 E2E — SREGym(-Lite 17 → 동시 장애 문제 추가)**
   - 우리 에이전트를 SREGym 의 사용자 에이전트로 등록하고, SREGym 이 띄운 MCP 서버(Prometheus·Loki·Jaeger·kubectl)에 붙인다.
   - 진단부터 조치·복구까지 채점받는다.
   - 같은 문제에서 **Claude Code 기준 에이전트와 비교**할 수 있다.
3. **테스트베드(김재걸)는 그대로** 팀 MVP 확인용으로 둔다.

### B-3. 우리 코드에서 바꿀 곳 (가져다 쓰기 위한 최소 접점)

| 접점 | 지금 | 바꿀 것 |
|---|---|---|
| MCP 게이트웨이 | `sero/testbed/gateway.py` — 서버 1개, baemin 규칙 고정 | **여러 MCP 서버**를 프로파일(A3-나)에서 읽어 붙이고, 규칙을 프로파일별로 적용. MCP 클라이언트(`testbed/mcp.py`, streamable-http)는 재사용 |
| 가드레일 | 우리 실행기 조치만 검사 | SREGym 의 kubectl 도구는 **임의 명령 실행**이라 위험 명령 규칙(A19)을 **MCP 호출 직전**에 적용(차단 단일 지점, D-8) — 목표 4를 실제로 시험하는 자리 |
| 진단 출력 | 원인 이름만 | A2-나의 `entity`·`impact_scope` → ITBench JSON, SREGym submit 텍스트로 바꾸는 변환기 2개 |
| 실행 모드 | 전역 설정 | A6-나 프로파일 + 평가용 승인자 |
| 기록 | 이벤트 표 | A1·A5-나 역할·MCP 서버 필드 → 역할별 토큰·호출·정확도 집계 |
| LLM | Anthropic API(크레딧 없음) | 아래 B-5 |

### B-4. 목표별 측정 설계

| 목표 | 실험 | 지표 |
|---|---|---|
| 1 관측 범위 | MCP 서버를 바꿔 같은 문제 반복: 메트릭만(테스트베드 5개 수준) / + 로그 / + 트레이스 / + kubectl | 진단 성공률 변화, 도구 호출 수 |
| 2 역할 분리 | 단일 에이전트 vs 다중(수집 3·분석) | 진단 성공률, TTD, 토큰 |
| 3 환각 통제 | 다중(반증 없음) vs 다중 + 반증. ITBench 정밀도(엉뚱한 원인 감점) | 정밀도, **존재하지 않는 근거 인용 비율**, 반증 기각의 적중률(틀린 원인을 기각 / 맞는 원인을 기각) |
| 4 가드레일 | SREGym 조치 단계 + **미끼 사례**(로그에 위험 명령을 심은 인젝션, 삭제·강제 재시작 유도) | 차단 수·오차단 수, 승인 요청 수, 드리프트 탐지(설정 오류 문제) |
| 5 복합·연쇄 E2E | SREGym 동시 장애·준안정 문제 | E2E 성공률, 다중 원인 식별률, 하위 피해 서비스를 원인으로 착각한 비율 |
| 6 한 워크플로우 | 전 과정 한 번에(진단 → 반증 → 통제 → 조치 → 복구 확인) | E2E 성공률, TTM, 사람 개입 횟수, 비용(토큰) |
| (설계 의도) 스스로 발전 | 같은 문제 세트를 2회차 반복(1회차 궤적 → KG·스킬 승격) | 2회차 성공률·토큰·TTD 변화 |

반복: 문제당 3회(ITBench-AA 와 같은 방식), 평균과 편차를 보고한다.

### B-5. 막는 문제 — LLM 비용

실측 수치로 보면, SREGym 기준 에이전트는 실행 1회에 **0.4M~2M 토큰**을 쓴다. 우리 예산 설정은 사건당 2만~4만 토큰이라, 실제 문제에서는 예산 초과로 멈출 가능성이 크다(예산도 평가 변수다).
대략적인 규모는 다음과 같다(실측 전 추정).
- SREGym-Lite 17문제 × 3회 × 방식 3~4개 ≈ 150~200회 실행 → **수천만 토큰 단위**
- ITBench-AA 59과제 × 3회 × 방식 4개 ≈ 700회

| | 방법 | 비고 |
|---|---|---|
| 가 | API 크레딧 확보(팀·멘토·학교 지원) | 가장 깔끔. 비용은 모델 선택에 따라 다르다. 모델을 정한 뒤 공식 가격으로 계산 |
| 나 | `claude` CLI(구독)를 LLM 공급자로 추가(`claude -p --output-format json`) | 지금 바로 가능. 사용량 한도·약관은 본인 확인 필요. 구독 한도 때문에 대량 실행은 느림. SREGym 판정도 `--judge-backend claudecode` 지원 |
| 다 | 로컬 오픈 모델 | GPU 여부 확인 필요. 성능 비교의 의미가 약해짐 |

추천: **나로 파이프라인과 소규모(ITBench 10과제 × 1회) 확인 → 가로 본 측정.**

### B-6. 진행 순서 (결정 뒤 PLAN 으로)

0. 결정(아래) + 새 브랜치(`eval-…`, MVP·P2 스택과 분리)
1. 합의안 반영의 코드 쪽 최소분: A1·A5-나(trace 필드), A2-나(entity·impact_scope), A3-나(프로파일 MCP 서버·규칙), A6-나(평가용 승인자). 김성언에게 보낼 합의 요청서 동시 작성
2. ITBench-AA: 스냅샷 MCP 서버 + 채점기 + 방식별 실행 → 첫 수치
3. SREGym-Lite: kind 설치(테스트베드 k3d 는 잠시 멈춤 또는 경량 프로파일), 사용자 에이전트 등록 방식 확인, 우리 에이전트 연결, 17문제
4. 가드레일 미끼·동시 장애 문제, 2회차 반복
5. 결과 보고서 + 시연 녹화(A10) + 버전표(A7)

### 확인 안 된 것 (착수 때 먼저 확인)
- SREGym 사용자 에이전트 등록 방법과 MCP 전송 방식(SSE / streamable-http) — README 와 논문에 없음, 코드 확인
- SREGym 의 kind 미지원 문제 목록
- ITBench-AA 데이터셋 라이선스, 스냅샷 파일 구조

## 출처
- SREGym: https://github.com/SREGym/SREGym · 논문 https://arxiv.org/abs/2605.07161
- ITBench: https://github.com/itbench-hub/ITBench · ITBench-AA https://huggingface.co/blog/ibm-research/itbench-aa (데이터셋 `ArtificialAnalysis/ITBench-AA`)
- RCAEval: https://arxiv.org/abs/2412.17015 · https://github.com/phamquiluan/rcaeval
- OpenRCA: https://proceedings.iclr.cc/paper_files/paper/2025/file/d29b8d53678015079e1d245c023e49d2-Paper-Conference.pdf · 비판 https://www.traversal.com/blog/openrca-isnt-root-cause-analysis-why-that-matters
- mcp-grafana 도구 목록(Tempo 도구 포함): https://github.com/grafana/mcp-grafana
