
## 현재 스펙 <!-- spec -->

# docs/reviews (추가분)

- `hg-review-20261104.md`: HG-1~4 별 현재·문제·해결책·예상 결과, 다중 경로 비용 분석과 절약안(조건부 다중 권장 등), 역할 수행 검증 방법, 짧은 재시작 런북(`#branch-transient-restart`) 평가.
  - HG-1 해결책: 비용 상한과 원시 상한을 함께 두고, claude-cli 는 원시 상한만 쓴다.
  - 런북 보강 제안: liveness 종료 판별을 Loki 이벤트로, error 로그 범위 축소, 사건을 넘는 반복 판정. C-1 팀 합의가 필요하다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #50](https://github.com/team-sero/sero-agent/pull/50) `9f0a15e58b86` — HG-1~4, 다중 경로 비용·역할 검증, 짧은 재시작 런북 평가를 다룬 검토 문서를 추가했다. (결정 배경: `raw/sero-agent/prs/50`)
- 2026-11-05 · [PR #49](https://github.com/team-sero/sero-agent/pull/49) `b8b3851c70ec` — C-1~C-4 replay 보고서 재생성(A2 필드 반영). (결정 배경: `raw/sero-agent/prs/49`)
- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — C-1~C-4 재생 보고서 재생성(모드 표시 변경) (결정 배경: `raw/sero-agent/prs/48`)
- 2026-10-27 · [PR #44](https://github.com/team-sero/sero-agent/pull/44) `0a8382cc58db` — D-2-selection.md 시험표 추가(자동 생성 문서). (결정 배경: `raw/sero-agent/prs/44`)
- 2026-10-22 · [PR #33](https://github.com/team-sero/sero-agent/pull/33) `8ed3e4c10d55` — 런북 v2 검증 요약 신규 추가. 실제 시험 결과, 추가 복구 조치, 실패·재시험, 검증 한계를 기록한다. (결정 배경: `raw/sero-agent/prs/33`)
