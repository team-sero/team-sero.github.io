
## 현재 스펙 <!-- spec -->

# sero (D-3 수집 효율 추가분)

## sero/config.py (testbed)
- `agent_clamp_start`: 기본 true. 에이전트 조회의 시작 하한 위반을 막지 않고 잘라 보낸다(표시 남김).
- `agent_precollect`: 기본 true. 다중 경로에서 원인 조건 신호의 스킬 레시피를 LLM 없이 먼저 실행해 근거 풀에 넣는다.
- `agent_share_evidence`: 기본 true. 다중 경로에서 앞 수집·선수집 근거를 뒤 수집 역할에 한 줄씩 보여 준다.
- `agent_batch_calls`: 기본 3. 수집 역할이 한 단계에 보낼 수 있는 조회 수(1이면 하나씩).
- `agent_prompt_layout` 기본값은 `cached`, `agent_history` 기본값은 `ledger`(HG-4). `legacy`·`window`는 비교 실험용으로 남긴다.

## sero/testbed/rules.py
- `clamp_start(tool, args, run_started_at)`는 `(인자, 표시 | None)`을 돌려준다.
  - 시작이 하한(+ 구간 함수·offset)보다 앞이면 시작을 하한으로 자른다.
  - 대상은 `query_prometheus`(range는 `startTime`, instant는 `endTime`), `query_loki_logs`·`list_prometheus_label_values`(`startRfc3339`), `get_annotations`(`from`)이다.
  - 끝 시각이 하한보다 앞이면 자르지 않는다. 원래 규칙 검사가 막는다.
  - 표시는 `{param, from, to, reason}`이다.

## sero/testbed/gateway.py
- `McpGateway.clamp_start`(기본 False)가 True이면 `call()`에서 `mcp.called` 기록 전에 인자를 자른다. 기록과 궤적 검사는 실제로 보낸 인자를 본다.
- `GatewayCall.clamped`를 추가했다.
- 잘렸으면 `mcp.called`·`mcp.result` 이벤트에 `clamped`를 싣는다.
- 결과 데이터에는 `window_clamped`를 싣는다. 창이 짧아졌을 뿐 모름이 아니다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #51](https://github.com/team-sero/sero-agent/pull/51) `38c0c422eb66` — 설정 4개 추가(agent_clamp_start·agent_precollect·agent_share_evidence·agent_batch_calls). 기본 배치를 cached·ledger로 변경. 게이트웨이에 시작 하한 자르기 추가. rules.clamp_start 추가. (결정 배경: `raw/sero-agent/prs/51`)
- 2026-11-05 · [PR #50](https://github.com/team-sero/sero-agent/pull/50) `9f0a15e58b86` — 설정에 token_budget_cache_read_weight·agent_evidence_guardrail·agent_soft_budget_frac 을 추가했다. (결정 배경: `raw/sero-agent/prs/50`)
