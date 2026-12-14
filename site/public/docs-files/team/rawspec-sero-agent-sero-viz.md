
## 현재 스펙 <!-- spec -->

# sero/viz/session.py 추가분

- 주입 시 `fault.injected` 에는 정답을 넣지 않고 `events.truth.put` 으로 정답 저장소에 기록한다.
- `_relay` 는 payload 의 ground_truth 를 항상 제거하고, 답 숨김이 아닐 때만 `ground_truth_of` 로 읽어 붙인다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — 정답을 정답 저장소에 쓰고 답 보기일 때만 중계에 붙인다 (결정 배경: `raw/sero-agent/prs/48`)
