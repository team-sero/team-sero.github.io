
## 현재 스펙 <!-- spec -->

# docs/reports 추가분

## C-8-loo.md
- `.venv/bin/python -m sero.generate.loo --out docs/reports/C-8-loo.md` 로 재생성한다. 자동 생성 문서다. `tests/test_generate.py` 가 재생성 결과와 파일 일치를 확인한다.
- 생성기는 `OfflineGenerator`(결정적). C-1~C-4 런북(`rb.pod-restart`, `rb.resource-usage`, `rb.http-5xx`, `rb.deploy-failure`) 각각과 짝 스킬을 가리고 재생성한다.
- 근거 조건 두 가지: 문서+이웃 / 문서+이웃+사건(A-8 시나리오 14종 합성 사건).
- 지표: 도구 재현율·정밀도, 분기 수·원인 재현율, 조치 재현율·정밀도, 미확인 비율, 검증/lint 오류, C-10 일관성.
- 현 결과 평균: 문서+이웃 도구 0.17·원인 0.00·조치 0.22·미확인 0.34. 문서+이웃+사건 도구 0.67·원인 0.56·조치 0.94·미확인 0.02. 8행 모두 검증/lint 오류 0, C-10 오류 0.
- 한계: 합성 사건은 시나리오 `expect` 에서 와 낙관 편향이 있다. 사건 조건의 도구 재현율은 상한값으로 읽는다. 실제 B-12 사건으로 다시 재야 한다.
- 기존 `C-10-consistency.md`, `G-8-mvp.md`, `G-8-mvp.json` 은 이 PR 에서 바뀌지 않는다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #53](https://github.com/team-sero/sero-agent/pull/53) `08637c6b9dcf` — C-8-loo.md 신규(자동 생성 문서). (결정 배경: `raw/sero-agent/prs/53`)
- 2026-10-27 · [PR #46](https://github.com/team-sero/sero-agent/pull/46) `bc712bc8c446` — G-8 MVP 판정 보고서 G-8-mvp.md(자동 생성)와 원자료 G-8-mvp.json 추가. (결정 배경: `raw/sero-agent/prs/46`)
- 2026-10-27 · [PR #43](https://github.com/team-sero/sero-agent/pull/43) `7d5c44c6c636` — docs/reports/C-10-consistency.md 신규. 정답 쌍·변환 결과·import 예·누락 사례·연결을 담은 생성 보고서. (결정 배경: `raw/sero-agent/prs/43`)
