
## 현재 스펙 <!-- spec -->

# sero/replay 추가분

- `qualify._run_once` 는 `fault.injected` 에 주입 사실만 남기고 `events.truth.put(inc, ground_truth, scenario_id=)` 로 정답을 분리한다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — qualify 가 정답을 정답 저장소에 기록 (결정 배경: `raw/sero-agent/prs/48`)
- 2026-10-27 · [PR #46](https://github.com/team-sero/sero-agent/pull/46) `bc712bc8c446` — sero.replay.mvp 추가(MVP 판정). 패키지 __init__ 은 이름 첫 접근 때 하위 모듈을 읽는 지연 import 로 변경. (결정 배경: `raw/sero-agent/prs/46`)
