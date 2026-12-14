
## 현재 스펙 <!-- spec -->

# sero/consistency 추가분 — 궤적

- `calls_from_events`: 호출 ID 를 payload `call_id` 또는 trace `tool_call_id` 에서 읽는다. `mcp.called` 에 trace `agent_role`(없으면 payload role)을 `role` 로 남긴다. `check_trajectory` 는 role 을 쓰지 않는다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — calls_from_events 가 trace 에서 호출 ID·역할을 읽는다 (결정 배경: `raw/sero-agent/prs/48`)
- 2026-10-27 · [PR #43](https://github.com/team-sero/sero-agent/pull/43) `7d5c44c6c636` — 신규 모듈. 런북 키 라인과 스킬 노드·엣지를 from 앵커·ref 로 비교하는 check_consistency, C-7·C-9 훅, 보고서 생성기, 궤적 규격 검사 추가. (결정 배경: `raw/sero-agent/prs/43`)
