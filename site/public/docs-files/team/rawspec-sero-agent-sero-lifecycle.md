
## 현재 스펙 <!-- spec -->

# sero/lifecycle/promotion.py (추가분)

- `_cause_from_diagnosis` 의 원인 우선순위: remediated > confirmed > inferred(없으면 `unknown`). A2-2 로 캐시 경로에도 remediated 가 생겨 승격 후보가 해당 원인을 놓치던 문제를 고쳤다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #49](https://github.com/team-sero/sero-agent/pull/49) `b8b3851c70ec` — 승격 후보의 원인 판정이 remediated 를 최우선으로 읽는다. (결정 배경: `raw/sero-agent/prs/49`)
- 2026-10-27 · [PR #42](https://github.com/team-sero/sero-agent/pull/42) `395767e61ecf` — 신규 모듈. 상태 전이, 등급 판정, 불변 버전 저장, 검토 기록, 활성 포인터, 원천 런북 변경 표시, C-10 일관성 연결, 반복 승격, 카탈로그 시드 활성화. (결정 배경: `raw/sero-agent/prs/42`)
