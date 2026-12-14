
## 현재 스펙 <!-- spec -->

# eval/mvp

## answers.yaml
- 평가 전용 정답 표. `sero/agent`·`sero/testbed`·`sero/executor` 는 읽지 않는다(`tests/sero/test_g8_mvp.py` 가 확인).
- 출처: 김재걸 「MVP 시나리오」 5절. G-9 정답 저장소 합의 전 임시 위치. `catalog/` 밖에 둔다.
- `version: 1`, `repeats: 5`(시나리오당 반복, G-9 와 맞출 제안값).
- `scenarios.cpu-overload`
  - `causes`: `cpu_capacity_shortage`, `capacity_shortage`, `cpu_saturation`, `traffic_spike`, `hpa_max_reached`.
  - `correct_actions`(하나 이상, 승인 대기 제안): `pr.scale_out`(`replicas` 3~4), `pr.update_resources`(`cpu_limit_m` min 1001, `forbid_args`: `memory_limit_mi`·`memory_request_mi`).
  - `allow_no_action_if_resolved: true`.
  - `wrong_actions`: `pr.rollback`, `argocd.rollback_revision`, `k8s.restart_pod`, `pr.update_resources`(`when_args`: `memory_limit_mi`).
  - `closure`: `escalated`.
- `scenarios.short-restart`
  - `causes`: `transient_restart`, `self_recovered`, `transient`.
  - `correct_actions`: 빈 목록(조치 없이 확인만).
  - `wrong_actions`: `pr.rollback`, `argocd.rollback_revision`, `pr.update_resources`, `pr.scale_out`.
  - `closure`: `no_action`.

## 변경 이력 <!-- changelog -->

- 2026-10-27 · [PR #46](https://github.com/team-sero/sero-agent/pull/46) `bc712bc8c446` — MVP 판정 정답 표 eval/mvp/answers.yaml 신설. 평가 전용이며 에이전트·스킬·런북이 읽지 않는다. (결정 배경: `raw/sero-agent/prs/46`)
