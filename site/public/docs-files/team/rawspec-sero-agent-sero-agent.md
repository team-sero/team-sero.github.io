
## 현재 스펙 <!-- spec -->

# sero/agent (D-3 수집 효율·스킬 기준 정렬 추가분)

## 선수집 (orchestrator._precollect)
- `agent_precollect`가 켜져 있고 스킬과 원인 정의가 있으면, 원인 조건 신호를 내는 스킬 확인(check) 노드를 LLM 없이 빠른 경로와 같은 실행기로 돌린다.
- 대상 노드는 `signal_defs.skill_checks(skill, names)`로 고른다. 같은 도구·인자는 한 번만 실행한다.
- 레시피 하나가 근거 하나다.
  - 근거 본문은 `skill_signals`, 조회 불가 정보, `queries` 수다.
  - ID와 링크는 첫 MCP 호출을 따른다.
  - `by=precollect`다.
- 조회 불가 레시피는 건너뛴다.
- 근거 수는 `MultiRun.precollected`와 `detail()`의 `precollected`에 남는다.

## 다중 조사기 (multi.py)
- `MultiAgentInvestigator`가 `share_evidence`, `batch_calls`를 받는다.
- `run()`이 `initial_evidence`, `post_steps`를 받는다.
- 선수집 근거가 있으면 수집 역할 질문에 `[선수집]` 안내를 붙인다.
- `share_evidence`가 켜져 있으면 뒤 수집 역할은 앞 수집 근거 전체를 '이미 조회한 것'으로 받는다. 꺼져 있으면 선수집 근거만 받는다.
- 역할 행에 `cost`, `llm_calls`를 추가했다.

## 수집 역할 (role_agents.py)
- `CollectorAgent.run(prior=, batch=)`: 이미 모인 근거를 `evidence_line` 한 줄씩 보여 준다(최대 `PRIOR_MAX`=40건).
- `batch>1`이면 스키마에 `more_calls`(최대 batch−1개)가 생긴다. 같은 LLM 응답의 독립 조회를 차례로 실행하고 조회마다 기록한다.
- 앞 근거(선수집)가 있으면 조회 0회 finish를 되묻지 않는다.
- `RoleRun.cost`, `RoleRun.llm_calls`를 추가했다.
- 분석 역할은 `post_steps`를 받아 `POST_STEP_GUIDE`와 함께 프롬프트에 넣는다.

## signal_defs.py
- `CAUSE_DEF_GUIDE`를 role_agents에서 옮겨 단일·다중이 같이 쓴다.
- `skill_checks`: 원인 조건 신호를 내는 check 노드를 `[(도구 ID, 인자 템플릿)]`로 돌려준다.
- `post_steps(skill)`: 원인 코드별로 분기 뒤 스킬이 실행하는 단계를 그래프에서 결정적으로 뽑는다(재발 확인·사전 확인·조치·복구 확인).
  - 한 줄 형식은 `id(kind: tool → out)`이다.
  - 기본 한도는 8줄이다.
- `POST_STEP_GUIDE`: 원인을 고를 때는 원인 조건 신호만 쓰고, 뒤 단계가 맡은 판단은 진단에서 대신하지 않는다.

## 단일 조사 에이전트 (investigator.py)
- `SKILL_MD_MAX`=12000을 단일·다중이 공용한다. 단일은 예전 4500자였다.
- `run()`이 `cause_defs`, `signal_defs`, `post_steps`, `proposer`, `skill_causes`를 받는다. 프롬프트에 원인 정의·신호 계산법·원인 확정 뒤 단계를 넣는다.
- 조치안 규칙(어휘 원인이고 조치가 필요할 때):
  - 스킬 원인이면 LLM이 쓴 인자를 쓰지 않고 `proposer(cause)`가 주는 같은 원인의 스킬 분기 조치안을 쓴다(상한·사전 확인 포함).
  - 사유는 '스킬 분기 조치안(같은 원인) — 승인 대기'다.
  - 조치가 필요한 경우는 에이전트가 propose했거나, 스킬 그래프상 그 원인 뒤에 act 단계가 있을 때다.
  - 에이전트가 propose했는데 스킬이 그 원인에 도달하지 않았으면 `skill_action_mismatch`로 oncall에 인계한다.
  - 어휘 밖 새 코드만 에이전트 제안(승인 대기)으로 둔다.
- 도구 결과 `_compact`에 `window_clamped`를 싣는다.

## 오케스트레이터
- `agent_options`로 `testbed.agent_*`를 경로별로 덮어쓴다(`_opt`).
- 에이전트 게이트웨이는 `clamp_start`를 `agent_clamp_start`로 만든다.
- 단일 경로에도 `cause_defs`, `sig_defs`, `post_steps`, `_skill_proposer`를 넘긴다.
- `_run_multi`는 `agent_share_evidence`, `agent_batch_calls`를 조사기에 전달하고, `agent_precollect`가 켜져 있으면 선수집 근거를 `initial_evidence`로 넘긴다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #51](https://github.com/team-sero/sero-agent/pull/51) `38c0c422eb66` — 다중 경로 선수집·근거 공유·묶음 조회 추가. 단일 경로를 스킬 기준으로 정렬(원인 정의·신호 계산법·post_steps, 조치안은 스킬 분기에서). skill_action_mismatch 인계 추가. (결정 배경: `raw/sero-agent/prs/51`)
- 2026-11-05 · [PR #50](https://github.com/team-sero/sero-agent/pull/50) `9f0a15e58b86` — 다중 경로가 5범주를 전부 판정한다. 지지 판정이 없거나 가드레일을 못 넘은 원인은 cannot_verify 로 빼고, 조치가 필요 없는 원인 하나는 해제 대기(no_action)로 둔다. 수집·분석·반증 역할에 스킬 신호와 SKILL.md 전문을 주고, 토큰 절감 장치(ledger·cache_prefix·soft budget·가중 예산)를 붙였다. (결정 배경: `raw/sero-agent/prs/50`)
- 2026-11-05 · [PR #49](https://github.com/team-sero/sero-agent/pull/49) `b8b3851c70ec` — 다중 경로 주 원인 규칙·영향 귀속·원인 어휘 전달, 기본 MultiHooks 조립(build_multi_hooks), 프롬프트 캐시 배치·단계 기록(ledger)·no_p4 지시문 옵션. (결정 배경: `raw/sero-agent/prs/49`)
- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — run.started·진단 이벤트·역할 trace·에이전트 게이트웨이 require_role·스팬·TracedLLM, 단일 조사 근거 링크를 evt: 로 (결정 배경: `raw/sero-agent/prs/48`)
