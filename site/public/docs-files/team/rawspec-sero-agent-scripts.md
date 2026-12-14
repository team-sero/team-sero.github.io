
## 현재 스펙 <!-- spec -->

# scripts/testbed_live.py (추가분)

- 변형 `agent-multi-base`: 모드 multi, 수집 효율 4가지를 모두 끈 조건이다(`agent_clamp_start` False, `agent_precollect` False, `agent_share_evidence` False, `agent_batch_calls` 1). 개선 후 `agent-multi`와 같은 알럿을 나란히 조사해 비교한다.
- 변형 표 값에 선택적 6번째 항목(testbed.agent_* 덮어쓰기)이 생겨 `Orchestrator(agent_options=)`로 전달된다.
- `summary.json`의 경로별 항목에 `budgets`(사건별 `TokenBudget.to_dict()`: 가중치 반영 `total`, 가중치 없는 `raw_total`)를 남긴다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #51](https://github.com/team-sero/sero-agent/pull/51) `38c0c422eb66` — testbed_live.py에 agent-multi-base 변형과 agent_options 전달, summary.json의 budgets 기록 추가. (결정 배경: `raw/sero-agent/prs/51`)
- 2026-11-05 · [PR #50](https://github.com/team-sero/sero-agent/pull/50) `9f0a15e58b86` — 실측 실행기에 agent-single·agent-multi 경로를 추가하고 LLM 공급자를 환경변수로 고를 수 있게 했다. (결정 배경: `raw/sero-agent/prs/50`)
- 2026-11-05 · [PR #49](https://github.com/team-sero/sero-agent/pull/49) `b8b3851c70ec` — testbed_live 에 에이전트 변형 경로와 다중 경로 훅 연결. (결정 배경: `raw/sero-agent/prs/49`)
- 2026-10-27 · [PR #46](https://github.com/team-sero/sero-agent/pull/46) `bc712bc8c446` — 조사 대상 범위 비교 시험 scripts/compare_target_scope.py 추가. (결정 배경: `raw/sero-agent/prs/46`)
