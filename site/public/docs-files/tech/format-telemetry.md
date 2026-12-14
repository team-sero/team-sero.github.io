# 트레이스 속성·조치 이벤트 (C-6, B-12·E-8 합의 대상)

## 1. 트레이스 속성

스킬 실행(D-3)이 남기는 모든 이벤트(`sero.contracts.events.Event.trace`)와 OpenTelemetry span 에 다음 속성을 단다.
스킬 `telemetry.span_attributes` 는 최소 이 세 개를 포함해야 한다(스키마 검사).

| 속성 | 값 | 예 |
|---|---|---|
| `skill_id` | 스킬 ID | `sk.pod-restart` |
| `skill_version` | 실행 중 고정된 버전(F-8: 실행 중 포인터 전환과 무관) | `1.0.0` |
| `node_id` | 현재 노드 ID (노드 밖 이벤트는 `null`) | `check_termination` |

D-2 선택 결과(`skill.selected`)도 같은 속성 + 선택 사유를 payload 에 둔다. span 이름 권장: `sero.node/<kind>`.

### 1-1. 실행 문맥 확장 (A1+A5 확정안 v2.1, 2026-10-26)

`trace` 는 `sero.contracts.events.make_trace` 로만 만든다(LLM 출력이 정하지 않는다). 위 세 속성은 cache 경로에서 그대로 남는다.

| 속성 | 언제 | 값 |
|---|---|---|
| `run_id` | 실행 문맥 필수 유형(아래) | 경로 실행 1회. 이어받기·재조사·재확인마다 새로 발급(테스트베드 MCP `_meta sero/run_id` 와 같은 값) |
| `route` | 실행 문맥 필수 유형 | `cache` ｜ `agent` |
| `agent_role` | agent 경로 | `investigator`·`collector`·`analyzer`·`verifier`·`controller`(닫힌 집합) |
| `agent_name` | 같은 역할의 인스턴스 | collector 수집 초점 `workload`·`deploy_config`·`dependency` |
| `step` | 역할 인스턴스 안 순서 | 정수(식별자 아님 — 전역 순서는 저장 `seq`) |
| `tool_call_id`·`mcp_server` | `mcp.called`·`mcp.result` | 게이트웨이 호출 ID(payload `call_id` 와 같다)·서버 이름 |
| `trace_id`·`span_id` | 스팬이 켜져 있을 때만 | 이벤트 ↔ 스팬 상호 참조 |

- agent 경로는 호환값 `skill_id=sk.agent`·`skill_version=agent` 를 함께 남긴다(기존 소비자 무변경).
- **실행 문맥 필수 유형**: `run.*`·`node.*`·`tool.*`·`mcp.*`·`agent.*`·`action.*`·`expr.evaluated`·`edge.taken`·`hypothesis.updated`·
  `diagnosis.*`·`escalated`. 빠지면 `SERO_EVENTS_RUN_CONTEXT_CHECK`(warn 기본·strict·off).
- 예전 기록의 경로는 `resolve_route` 로 읽는다(명시값 → `mcp.*` 의 `payload.caller` → `sk.agent` → `skill_id` → `unknown`).
- `run.started` payload: `route, phase, parent_run_id, reason, agent_mode, profile, requested_mode, mcp_servers, allowed_tools,
  config_hash`. "조사 1회" = `parent_run_id` 로 이어진 실행들(`records.run_chain`).
- 저장: 이벤트 표 6칸 그대로 + 가상 생성 칸 `run_id`·`route`·`agent_role`(색인). 평가 정답은 옆 파일 `<db>.truth.db`(`EventStore.truth`).

### 1-2. 스팬 (OTel GenAI·MCP 규약, 이름은 `sero/executor/genai_semconv.py` 에만)

```
invoke_workflow sero.investigation      (다중 에이전트)   | invoke_agent investigator (단일)
├─ invoke_agent collector:workload … / analyzer / verifier
│   ├─ tools/call <도구>   CLIENT — mcp.method.name=tools/call, gen_ai.operation.name=execute_tool, 호출 하나에 스팬 하나
│   └─ chat <모델>          gen_ai.operation.name=chat, 사용 토큰
└─ sero.control            결론 합치기·조치 순서·충돌 조치 제외(결정적 코드, sero.agent.role=controller)
캐시 경로: sero.execution → sero.node.<kind> → sero.tool (기존)
```
- `gen_ai.tool.call.id` 는 쓰지 않는다(모델·공급자가 준 ID 일 때만 — 게이트웨이 ID 는 `sero.tool.call.id`).
- LangSmith(`telemetry.langsmith`): OTLP `…/otel/v1/traces`, 키는 환경변수(`LANGSMITH_API_KEY`)에서만.
  `langsmith.span.kind`·`langsmith.metadata.{incident_id,run_id,agent_role,route,thread_id}`. 사건 하나 = LangSmith 스레드 하나
  (`thread_id` = 사건 ID, 자식 스팬이 물려받아 모든 스팬에 있다). 프로젝트는 `Langsmith-Project` 헤더(`telemetry.langsmith.project`)로만 정한다 —
  `langsmith.trace.session_name` 은 프로젝트를 바꾸므로 쓰지 않는다.
- 내용 속성(`gen_ai.input/output.messages`·`gen_ai.system_instructions`·`gen_ai.tool.call.arguments/result`)은
  `langsmith.enabled` + `langsmith.content` + 실환경 아님일 때만, 마스킹·32KB 상한. **일반 수집 경로(console·otlp)는 내용 속성을 지운다.**
- 에이전트 스팬 수집 주소 `telemetry.agent_endpoint` — 평가 환경에서 애플리케이션 Tempo 와 분리(에이전트가 자기 스팬을 근거로 읽지 않게).

## 2. 조치 이벤트 4종

스키마: `schemas/action_event.schema.json` (B-12 Event 모양 `{id, incident_id, ts, type, payload, trace}` + payload 규칙).
검증: `sero.formats.diagnosis.validate_action_event(event)`. 모든 조치 이벤트는 **`approval_hash`** 로 같은 조치 묶음에 연결된다.

| 단계 | type | payload 필수 | 비고 |
|---|---|---|---|
| 요청 | `action.requested` | `action, args, args_hash, target, tool_chain, approval_hash, mode` | 선택 `bind, policy, reason, cause, evidence_links, pr_diff_hash` |
| 승인 | `action.approved` | `approval_hash, decision(approved｜modified), approver, via(human｜policy)` | `via=policy` → `policy` 필수(정책 ID로 승인 기록, E-7). `modified` → `modified_args, modified_from`(원래 해시) + `diff` |
| (거절) | `action.rejected` | `approval_hash, approver, reason` | 승인 단계의 부정 결과 |
| 실행 | `action.executed` | `approval_hash, action, args, ok, executor` | `message, changes, reference(PR 번호 등), error, at` |
| 검증 | `action.verified` | `approval_hash, outcome(success｜failure｜unknown), invariants[{id,status}], postconditions[{expr,result}]` | E-9 결과 형식. `stable_for, observed_for_s` |

## 3. 승인 해시 (approval binding)

```
args_hash     = "sha256:" + sha256(canonical_json(args))
approval_hash = "sha256:" + sha256(canonical_json({f: v for f in bind}))   # bind 기본 [action, args_hash, target, tool_chain]
canonical_json = json.dumps(sort_keys=True, separators=(",", ":"), ensure_ascii=False)
```

- `target`: 조치 대상(`<namespace>/<service>` 권장). `tool_chain`: 제안에 이른 도구 결과 근거(`evt:<tool.result 이벤트 ID>` 순서대로).
- `pr_diff_hash`(선택, E-1): GitOps PR diff 의 해시 — bind 에 넣으면 PR 내용이 바뀌면 승인이 무효.
- 실행 직전 같은 입력으로 다시 계산해 다르면 실행하지 않는다. 함수: `approval_hash`, `approval_material`(화면 표시용), `verify_approval_hash`.

## 4. 진단 출력

`schemas/diagnosis.schema.json` (CONTEXT 계약 5, D-5 와 통일). 규칙: `confirmed` 원인은 `evidence_links` 필수,
`source=past_case` 원인은 `confirmed` 불가(F-2, inferred 강제), `proposals[].approval_hash` 는 위 해시.
모델: `sero.formats.diagnosis.Diagnosis/Cause/Proposal(Proposal.build 가 해시 계산)/Escalation`, 검증 `validate_diagnosis`.

## 5. D-3 실행 이벤트 (Phase 10 — `sero/executor/engine.py`)

모든 이벤트 trace = `{skill_id, skill_version, node_id, run_id, route=cache}`(+스팬 켜짐 시 trace_id·span_id), ts = 실행 시계(시뮬레이터는 가상 시간).
이벤트 ID = `evt-<run_id>-<NNNN>`(실행 안에서 순서대로). payload 핵심 키(시각화·F-5·G-8 이 읽는 값):

| type | payload 핵심 키 |
|---|---|
| `node.entered` | `node_id, kind, from(런북 앵커), step, visit, state` (첫 노드는 `inputs`) |
| `node.exited` | `node_id, kind, state, result(ok｜error｜unresolved_condition｜…), next, via` + 선택 `note{text, source, tokens, used_for_branching=false}`(interpret), act 는 `action_result, approval_hash` |
| `tool.called` | `tool, args, attempt, node_id` (verify 재조회는 `phase=verify, source_node`) |
| `tool.result` | `tool, args, ok, output`(비신뢰 필드 감쌈), **`raw`**(원시 응답 원문 — G-8 기록 재생), `error, error_kind, attempt, elapsed_s, out{별칭: 값}, missing[키], untrusted_fields` |
| `expr.evaluated` | `expr, result(true｜false｜"UNKNOWN"), bindings{이름: 값}, edge{from,to,ref,cause,index}, atoms[{expr,name,tool,key,op,value,actual,result}], evidence[evt:…], error, phase(decide｜verify)` — 단일 비교식이면 `tool,key,op,value` 최상위(C-8 구조 조건) |
| `edge.taken` | `from, to, via(default｜condition｜else｜on_error), ref, cause, when, expr_event` |
| `hypothesis.updated` | `decide_node, phase(investigating｜decided｜unresolved), after_node, candidates[{cause, status(supported｜refuted｜unknown｜selected｜fallback), edges, evidence, unknown_names}], remaining, selected, past_cases(감쌈)` |
| `action.*` | 2절 표(스키마 준수) |
| `invariant.evaluated` | `invariants[{id,status,value,reason}], all_ok, ok_for_s, observed_s, stable_for_s, approval_hashes` (verify 관찰 주기마다) |
| `escalated` | `to, reason, evidence_links, node_id, path, detail` |
| `diagnosis.created` | 4절 진단 전체 (`status`: resolved｜unresolved｜escalated｜stopped｜awaiting_resolution) — 실행의 확정 진단. 캐시·에이전트 경로 모두 `record_diagnosis` 로 남긴다 |
| `diagnosis.revised` | 실행이 끝난 뒤(사건 종결 때 범위 복구 확인 등) 진단이 바뀐 경우: 진단 전체 + `supersedes`(앞 진단 이벤트 ID)·`revision_reason`. 앞 이벤트는 수정하지 않는다 |
| `mcp.called` / `mcp.result` | `call_id, tool, arguments, meta, caller, role` / `ok, error_kind, error, sent, request_id, elapsed_s, query` + 성공 시 **`output`**(정규화 결과, 마스킹·비신뢰 감쌈, 64KB)·`output_sha256`·(초과 시) `output_ref`(blob) |
| `run.finished` / `run.stopped` | `state, outcome, path, mode, mode_final, counters{steps,tool_calls,tokens,elapsed_s,tool_latency_s}` / `stop_reason, limit, value, node, partial=true, limits` |

실행 상태: `selected → investigating → proposing → handed_off｜escalated｜stopped｜closed`.
결과(outcome): `recovered｜not_recovered｜verification_unknown｜rejected｜suggested｜approval_unavailable｜unresolved｜escalated｜binding_mismatch｜action_failed｜stopped`.
