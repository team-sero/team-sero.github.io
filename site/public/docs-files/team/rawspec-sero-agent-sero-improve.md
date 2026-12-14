
## 현재 스펙 <!-- spec -->

# sero/improve 추가분

- `extract.collect_runs` 와 `agent_input` 은 정답을 `ground_truth_of()` 로 읽는다: 정답 저장소 우선, 예전 DB 는 `fault.injected` payload.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — 정답을 ground_truth_of 로 읽는다 (결정 배경: `raw/sero-agent/prs/48`)
