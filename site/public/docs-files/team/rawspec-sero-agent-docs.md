
## 현재 스펙 <!-- spec -->

# docs (추가분)

- `REVIEW_CHECKLIST.md`: HG-1(예산 캐시 읽기 0.1배, 의미가 비용 기준으로 변경), HG-2(분석 역할 원인 미특정 시 unknown), HG-3(수집 역할에 스킬 분기 신호 제공, 독립성 약화), HG-4(`sero serve` 단일 경로 기본값을 ledger 로 바꿀지) 추가.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #50](https://github.com/team-sero/sero-agent/pull/50) `9f0a15e58b86` — REVIEW_CHECKLIST 에 HG-1~4 확인 항목을 추가했다. (결정 배경: `raw/sero-agent/prs/50`)
- 2026-11-05 · [PR #49](https://github.com/team-sero/sero-agent/pull/49) `b8b3851c70ec` — REVIEW_CHECKLIST 에 A2-1~A2-8 확인 항목 추가. (결정 배경: `raw/sero-agent/prs/49`)
- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — decisions·llm-real 갱신 (결정 배경: `raw/sero-agent/prs/48`)
- 2026-10-27 · [push d7547ea..44d271c](https://github.com/team-sero/sero-agent/commit/44d271c78d3d467e089d1b5266a7dcf3ed623f00) `44d271c78d3d` — AI_REVIEW_SETUP.md 에 리뷰 입력 범위, 파일 제한, 런북 검토 원칙, 응답 미완료 진단 절을 반영했다. (결정 배경: `raw/sero-agent/pushes/d7547ea-44d271c`)
- 2026-10-27 · [PR #46](https://github.com/team-sero/sero-agent/pull/46) `bc712bc8c446` — docs/testbed.md 신설: 가짜·실제 테스트베드 MVP 실행, k3d 재현 절차, 판정표 재생성 안내. (결정 배경: `raw/sero-agent/prs/46`)
- 2026-10-22 · [PR #34](https://github.com/team-sero/sero-agent/pull/34) `1b8d5c76cac2` — AI_REVIEW_SETUP.md를 갱신했다. 리뷰 입력 카드를 Project #4 실시간 조회로 바꿨고, PROJECT_READ_TOKEN 설정과 조회 실패 시 중단 규칙, 리뷰 범위 제외 항목을 추가했다. (결정 배경: `raw/sero-agent/prs/34`)
- 2026-10-12 · [push 3a21513..2a6a0ab](https://github.com/team-sero/sero-agent/commit/2a6a0abe319714fdfcb5a1d29bafdaa9cf918ff8) `2a6a0abe3197` — AI_REVIEW_SETUP.md: SERO_SPEC_SHA 변수 설명 제거, 최신 main SHA 고정 방식 기술. 카드 안내 댓글을 쓰지 않는다는 문구와 이슈 연결 문구 수정 (결정 배경: `raw/sero-agent/pushes/3a21513-2a6a0ab`)
- 2026-10-12 · [PR #7](https://github.com/team-sero/sero-agent/pull/7) `db1e0aa1701e` — AI_REVIEW_SETUP.md에 최초 자동 리뷰·라벨 재요청 규칙, 카드와 실제 이슈 연결, CI 범위를 반영했다. REVIEW_METHOD.md에 구현 요약·수정 제안 분리와 일반 텍스트 렌더링 규칙을 추가했다. (결정 배경: `raw/sero-agent/prs/7`)
- 2026-10-12 · [PR #6](https://github.com/team-sero/sero-agent/pull/6) `f17e9d86c37c` — `AI_REVIEW_SETUP.md`에 스킬 연결과 수정 코드 검증 설명을 추가하고, 신규 `REVIEW_METHOD.md`에 참고한 자료와 한계를 정리했다. (결정 배경: `raw/sero-agent/prs/6`)
- 2026-10-12 · [PR #3](https://github.com/team-sero/sero-agent/pull/3) `9d456d801ba9` — PROJECT_SPEC.md, AI_REVIEW_SETUP.md, repositories.json 신규. 전체 명세, 리뷰 설정 안내, 저장소 목록을 정의한다. (결정 배경: `raw/sero-agent/prs/3`)
- 2026-10-12 · [PR #8](https://github.com/team-sero/sero-agent/pull/8) `601103c5e634` — docs/AI_REVIEW_SETUP.md에서 카드 안내 댓글 관련 서술을 제거했다. 커밋 추가·재오픈·설명 수정 시 라벨이 없으면 리뷰를 생략한다고 고쳤다. 관련 카드는 PR 본문에 기록한다고 명시했다. (결정 배경: `raw/sero-agent/prs/8`)
