
## 현재 스펙 <!-- spec -->

# tests (추가분 — C-8)

- 신규 `tests/sero/test_generate.py`: 문서 토큰화·청크·BM25 검색, 사건 합성·매칭 수준, 이웃 스킬, 근거 3종 단독·조합 초안, 근거 없음 시 전부 미확인, 결정성, LLM 생성기 형식 위반·지어낸 출처 거부, `status` draft 강제, `propose_runbook` 의 draft·실행 차단(`NOT_REVIEWED`), API(미리보기·저장·422), CLI, leave-one-out 보고서와 파일 일치.
- 신규 `tests/sero/test_p2_c8_agent_report.py`: 에이전트 조사 보고서 구조(문제·절차·기대 결과·조치), 보고서가 근거 묶음에 실림, 보고서에 없는 이벤트 인용 거부, MCP 도구 미매핑 시 사람 확인 목록, 연쇄 장애 층 구성·소유권·draft 강제·실행 차단.
- 이 PR 단의 검증은 `pytest tests/sero` 통과로만 PR 본문에 적혀 있다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #53](https://github.com/team-sero/sero-agent/pull/53) `08637c6b9dcf` — test_generate.py, test_p2_c8_agent_report.py 신규. (결정 배경: `raw/sero-agent/prs/53`)
- 2026-11-05 · [PR #51](https://github.com/team-sero/sero-agent/pull/51) `38c0c422eb66` — test_collect_efficiency.py 신규. 기본 배치 변경에 맞춰 기존 시험의 LLM 대역과 배치 고정을 수정. (결정 배경: `raw/sero-agent/prs/51`)
- 2026-11-05 · [PR #50](https://github.com/team-sero/sero-agent/pull/50) `9f0a15e58b86` — 실측 수정 회귀 시험과 다중 경로 가드레일·soft budget·재사용 시험을 추가했다. 기대값 몇 개를 바꿨다. (결정 배경: `raw/sero-agent/prs/50`)
- 2026-11-05 · [PR #49](https://github.com/team-sero/sero-agent/pull/49) `b8b3851c70ec` — A2 진단·어휘·다중 경로·프롬프트 캐시 시험 추가, 원인 상태 기대값 변경. (결정 배경: `raw/sero-agent/prs/49`)
- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — 실행 문맥·프로파일 상한·KG 조직 맥락·claude CLI 시험 추가, 기존 시험 기대값 조정 (결정 배경: `raw/sero-agent/prs/48`)
- 2026-10-27 · [push d7547ea..44d271c](https://github.com/team-sero/sero-agent/commit/44d271c78d3d467e089d1b5266a7dcf3ed623f00) `44d271c78d3d` — 리뷰 범위·진단용 테스트를 추가·수정했다. 입력 용량 상한 테스트는 만들었다가 삭제했다. (결정 배경: `raw/sero-agent/pushes/d7547ea-44d271c`)
- 2026-10-27 · [PR #46](https://github.com/team-sero/sero-agent/pull/46) `bc712bc8c446` — MVP 판정·실측 채점 시험 추가(test_g8_mvp.py, test_testbed_judge.py). (결정 배경: `raw/sero-agent/prs/46`)
- 2026-10-27 · [PR #44](https://github.com/team-sero/sero-agent/pull/44) `0a8382cc58db` — D-2 선택·웹훅 시험 2개 파일 추가. (결정 배경: `raw/sero-agent/prs/44`)
- 2026-10-27 · [PR #43](https://github.com/team-sero/sero-agent/pull/43) `7d5c44c6c636` — test_consistency.py(일관성 검사·C-7·C-9·API·CLI·보고서)와 test_c10_trajectory.py(궤적 규격 검사) 신규. (결정 배경: `raw/sero-agent/prs/43`)
- 2026-10-27 · [PR #42](https://github.com/team-sero/sero-agent/pull/42) `395767e61ecf` — tests/sero/test_lifecycle.py 신규(C-9). 전이·불변·등급·자격·포인터·원천 변경·승격·seed·API 시험. (결정 배경: `raw/sero-agent/prs/42`)
- 2026-10-27 · [PR #41](https://github.com/team-sero/sero-agent/pull/41) `c74d7c1d8098` — tests/sero/test_runbooks.py 추가: 서비스·API·seed·별칭 lint 시험. 기존 C-2 시험은 변경 없음. (결정 배경: `raw/sero-agent/prs/41`)
- 2026-10-27 · [PR #38](https://github.com/team-sero/sero-agent/pull/38) `218830a93e32` — tests/sero/test_c2_testbed.py 추가. CPU 과부하 4변형과 노이즈 금지 시험. (결정 배경: `raw/sero-agent/prs/38`)
- 2026-10-27 · [PR #37](https://github.com/team-sero/sero-agent/pull/37) `145a35e6ce51` — tests/sero/test_c1_testbed.py 와 tests/sero/test_catalog.py 신규. 가짜 테스트베드 짧은 재시작 3종과 시뮬레이터 시나리오 14종·형식 검증을 추가했다. (결정 배경: `raw/sero-agent/prs/37`)
- 2026-10-22 · [PR #35](https://github.com/team-sero/sero-agent/pull/35) `1d5c4327dc6f` — test_live_project.py의 권한 실패 시험을 실제 stderr 노출 확인으로 바꾸고 마스킹 시험을 추가 (결정 배경: `raw/sero-agent/prs/35`)
- 2026-10-22 · [PR #34](https://github.com/team-sero/sero-agent/pull/34) `1b8d5c76cac2` — tests/test_live_project.py를 신규로 추가했다. test_review.py의 collect_review 테스트는 load_current_project를 mock하도록 바꿨다. (결정 배경: `raw/sero-agent/prs/34`)
- 2026-10-12 · [push 3a21513..2a6a0ab](https://github.com/team-sero/sero-agent/commit/2a6a0abe319714fdfcb5a1d29bafdaa9cf918ff8) `2a6a0abe3197` — test_review_source.py 신규(신뢰 소스 해석 검증). test_collaboration.py에 코드 근거 펜스 줄바꿈과 findings 없음 문구 검증 추가 (결정 배경: `raw/sero-agent/pushes/3a21513-2a6a0ab`)
- 2026-10-12 · [PR #7](https://github.com/team-sero/sero-agent/pull/7) `db1e0aa1701e` — tests/test_collaboration.py를 새로 추가했다. tests/test_review.py의 `run()` 테스트 2개를 `collect_review` 테스트 1개로 교체하고 `implementation_summary`를 반영했다. (결정 배경: `raw/sero-agent/prs/7`)
- 2026-10-12 · [PR #6](https://github.com/team-sero/sero-agent/pull/6) `f17e9d86c37c` — `tests/test_review.py`를 신규 스키마에 맞게 수정하고, `tests/test_review_fixes.py`를 추가해 수정 코드 검증 로직을 시험한다. (결정 배경: `raw/sero-agent/prs/6`)
- 2026-10-12 · [PR #3](https://github.com/team-sero/sero-agent/pull/3) `9d456d801ba9` — tests/test_review.py 신규. ai_review와 sync_kanban의 unittest 14개. (결정 배경: `raw/sero-agent/prs/3`)
- 2026-10-12 · [PR #8](https://github.com/team-sero/sero-agent/pull/8) `601103c5e634` — `test_first_review_only_once`에 검증 3가지를 추가했다. 리뷰 본문에 summary와 suggestion이 포함되는지, `CARD_MARKER` 댓글이 없는지 확인한다. (결정 배경: `raw/sero-agent/prs/8`)
