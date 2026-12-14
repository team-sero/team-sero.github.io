
## 변경 요약 <!-- summary -->

PR 리뷰 POST의 대표 본문을 한 줄 고정 문구에서 `review_overview()`가 만든 요약 본문으로 바꿨다. 본문에는 모델 요약, 발견한 문제의 제목·수정 방향, 상세 위치 안내, 미실행 고지가 들어간다. OpenAI 호출은 리뷰당 한 번 그대로다. `run()`은 더 이상 관련 카드 안내 댓글(`<!-- sero-pr-cards -->`)을 작성·갱신하지 않는다. 리뷰 요청이 없는 이벤트는 바로 종료한다. 카드 번호는 PR 본문에서 관리한다. 문서와 테스트를 함께 갱신했다.

## 모듈별 스펙 변경 <!-- spec_changes -->

### `tools` (common)
대표 리뷰 본문 생성 함수 `review_overview(review, inline)` 추가. `run()`에서 `card_guidance`/`issue_cards` 호출과 `CARD_MARKER` 댓글 upsert 제거. 요청이 없을 때 로그를 'Skipped: no OpenAI call requested'로 변경.

### `docs` (common)
docs/AI_REVIEW_SETUP.md에서 카드 안내 댓글 관련 서술을 제거했다. 커밋 추가·재오픈·설명 수정 시 라벨이 없으면 리뷰를 생략한다고 고쳤다. 관련 카드는 PR 본문에 기록한다고 명시했다.

### `tests` (common)
`test_first_review_only_once`에 검증 3가지를 추가했다. 리뷰 본문에 summary와 suggestion이 포함되는지, `CARD_MARKER` 댓글이 없는지 확인한다.

## 결정 배경 <!-- decisions -->

- **대표 리뷰 본문에 모델 요약, 발견한 문제와 수정 방향, 상세 댓글 안내를 표시한다.** — 한 줄 제목('S.E.R.O 코드 수정 제안 · 테스트 미실행')만으로는 결과를 파악하기 어려웠다. 기존 JSON 결과를 재사용하므로 OpenAI 호출은 한 번으로 유지된다. _(근거: PR 본문, tools/ai_review.py `review_overview`)_
- **관련 카드 안내 댓글을 더 이상 게시하지 않는다. 카드 번호는 PR 본문에서 관리한다.** — PR 본문은 카드 번호를 PR 본문에서 관리한다고만 적었다. 별도 댓글을 없앤 구체적 이유는 적지 않았다. _(근거: PR 본문, docs/AI_REVIEW_SETUP.md '카드와 실제 이슈 연결', tools/ai_review.py `run()`)_
- **리뷰 요청이 없는 이벤트는 GitHub 쓰기 없이 바로 종료한다.** — 카드 안내 갱신이 사라져 비요청 이벤트에서 할 일이 없어졌다. 로그도 'Skipped: no OpenAI call requested'로 바꿨다. _(근거: tools/ai_review.py `run()`, docs/AI_REVIEW_SETUP.md)_
- **구현 요약과 코드 줄별 수정안은 유지한다.** — 기존 표시 구조를 유지하고 대표 댓글만 보강하는 범위다. _(근거: PR 본문)_

## 리뷰 지적과 처리 <!-- review -->

- 자동 AI 리뷰는 검토 중 PR head가 바뀌어 outdated 상태가 됐다. 결과는 게시되지 않았다. → 미확인. 최신 커밋에 대한 리뷰 지적이 없다. PR 본문은 병합 후 SERO_SPEC_SHA 반영과 ai-review 라벨로 확인해야 한다고 적었다.
- 구 코드가 관련 카드 안내 댓글을 게시했다('제품 카드 없음: 협업 설정·문서 작업으로 선언됐습니다.'). → 정보성 댓글이다. 이 PR로 해당 댓글 게시 기능 자체를 제거했다.

## 사람 확인 필요 <!-- open_questions -->

- `card_guidance`, `issue_cards`와 관련 테스트가 남아 있지만 `run()`에서 호출되지 않는다. 제거할 예정인가?
- 문서는 여전히 '이슈 제목의 카드 번호를 읽어 해당 이슈에 연결한다', '자동 안내 링크'를 언급한다. 안내 댓글이 없어진 지금 이 설명이 유효한가?
- 기존 PR에 이미 게시된 `<!-- sero-pr-cards -->` 댓글은 그대로 두는가, 정리하는가?
- 병합 후 SERO_SPEC_SHA 갱신과 ai-review 라벨로 실제 새 대표 댓글을 확인했는가?

## 입력 범위 <!-- input -->

제목·본문·리뷰 0·댓글 2·줄 댓글 0·diff·변경 파일 3개 전체 (51,408자) · 모델 claude-opus-5-5 · 토큰 in 25,449 / out 5,581
