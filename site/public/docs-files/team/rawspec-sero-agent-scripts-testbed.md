
## 현재 스펙 <!-- spec -->

# scripts/testbed/compare_routes.py

- `python scripts/testbed/compare_routes.py data/testbed-live/<실행> [--json out.json]`
- 입력은 실행 폴더의 `summary.json`과 `events.db`다. 통과 여부는 `judge`와 `load_answers` 정답 표로 정한다.
- 경로×사건별 지표:
  - `passed`: 통과 여부.
  - `tokens_raw`, `budget_cost`, `budget_raw`: 가중치 없는 토큰, 예산에 센 비용.
  - `llm_calls`: 다중은 역할별 합, 단일은 `agent.step` 수.
  - `llm_queries`: 역할이 있는 MCP 호출 수.
  - `code_queries`: 역할 없는 MCP 호출(선수집·조치 제안기, LLM 토큰 0).
  - `dup_queries`: LLM 조회 중 같은 도구·식(시각 무시).
  - `rule_violations`, `clamped`.
  - `seconds`: `run.started`에서 `diagnosis.created`까지.
  - `roles`, `precollected`.
- 표를 stdout에 출력하고 `--json`이면 파일로 쓴다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #51](https://github.com/team-sero/sero-agent/pull/51) `38c0c422eb66` — compare_routes.py 신규: 같은 알럿을 나란히 조사한 경로의 효율 지표 집계. (결정 배경: `raw/sero-agent/prs/51`)
- 2026-11-05 · [PR #49](https://github.com/team-sero/sero-agent/pull/49) `b8b3851c70ec` — E1 집계 스크립트와 비용 계산 스크립트 추가. (결정 배경: `raw/sero-agent/prs/49`)
- 2026-10-27 · [PR #46](https://github.com/team-sero/sero-agent/pull/46) `bc712bc8c446` — 실측 기록 채점 scripts/testbed/judge.py 추가. (결정 배경: `raw/sero-agent/prs/46`)
