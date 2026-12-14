
## 현재 스펙 <!-- spec -->

# docs/devlog (추가분)

- `hypothesis-guardrail-tokens.md`: 고정 가설·가드레일·토큰 절감 작업 기록과 실제 테스트베드(k3d, claude-cli sonnet, 사건 예산 150k) 단일·다중 실측 1~10차 표.
  - 10차에서 단일 CPU 50k, 단일 재시작 163k, 다중 CPU 370k, 다중 재시작 300k 로 네 경우가 모두 통과했다(토큰은 가중치 없는 값).
  - 개념 정리: 다중 경로 조치는 스킬과 같은 원인에서만 나온다 / 빈 결과 vs 모름 / 창 하한 / 실측에서만 드러난 것.
  - 남은 일: 다중 토큰 비용, 다중 재시작 반복 안정성, Tempo 연결.
- `collect-efficiency.md`: 수집 효율 4가지+HG-4 기록(2026-11-05).
  - 커밋별 내용과 설정 기본값.
  - `agent-multi-base`(개선 전)와 `agent-multi`(개선 후) 비교 실측.
  - CPU 원시 토큰 321,811→136,800, 재시작 367,655→165,692. LLM 호출 21→8, 23→9.
  - 해석: 비용의 원인은 LLM 단계 수다. 코드 조회는 26→44로 늘었다. 남은 비용의 약 45%는 분석·반증이다.
  - 단일 재시작 실패 분석: 알럿 뒤 재발 오판.
  - 스킬 기준 정렬(8503c3e)과 검증 2차(330927f) 네 경우 모두 통과.
  - 검증 1차의 `spec_clean` 실패 원인과 수정.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #51](https://github.com/team-sero/sero-agent/pull/51) `38c0c422eb66` — collect-efficiency.md 추가: 수집 효율·HG-4 개선 전·후 실측과 단일 경로 정렬 기록. (결정 배경: `raw/sero-agent/prs/51`)
- 2026-11-05 · [PR #50](https://github.com/team-sero/sero-agent/pull/50) `9f0a15e58b86` — 실측 1~10차 결과와 수정 이력을 담은 devlog 를 추가했다. (결정 배경: `raw/sero-agent/prs/50`)
- 2026-11-05 · [PR #49](https://github.com/team-sero/sero-agent/pull/49) `b8b3851c70ec` — A2·다중 경로 개발 기록 2건 추가, v2-p2-review 에 10-29 사용자 결정표 추가. (결정 배경: `raw/sero-agent/prs/49`)
- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — run-context·claude-cli-provider·profile-cap-org-context 작업 기록 추가 (결정 배경: `raw/sero-agent/prs/48`)
