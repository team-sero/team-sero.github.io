
## 변경 요약 <!-- summary -->

리뷰 도구 개선 PR이다. 저장소의 S.E.R.O 리뷰 스킬(`.github/skills/sero-code-review/SKILL.md`)을 OpenAI 호출 instructions에 연결한다. 지적마다 재현 입력·기대/현재 결과·근거 코드·최소 교체 코드·회귀 테스트 제안을 요구한다. 수정 코드는 원본 매칭·diff 변경 구간 연결·Python 문법을 검사하고, 불일치하면 숨기고 '수정 확인 필요'를 표시한다. findings 상한은 12개에서 6개로 줄었다. base SHA의 변경 파일을 `base_changed_files`로 함께 전달한다. 카드 E-1, E-7 리뷰 검증 사례이며 제품 카드 구현 완료가 아니다.

## 모듈별 스펙 변경 <!-- spec_changes -->

### `.github/skills` (review)
신규 스킬 `sero-code-review` 추가. frontmatter(name, description)와 검토 절차 8단계, S.E.R.O 핵심 경계, 출력 원칙을 정의한다.

### `docs` (review)
`AI_REVIEW_SETUP.md`에 스킬 연결과 수정 코드 검증 설명을 추가하고, 신규 `REVIEW_METHOD.md`에 참고한 자료와 한계를 정리했다.

### `tests` (review)
`tests/test_review.py`를 신규 스키마에 맞게 수정하고, `tests/test_review_fixes.py`를 추가해 수정 코드 검증 로직을 시험한다.

### `tools` (review)
`ai_review.py`: 스킬을 instructions에 연결, 스키마에 `confidence`·`evidence`·`reproduction`·`fix` 추가, findings 상한 12→6, 수정 코드 검증(`checked_fix`)과 `base_changed_files` 수집 추가. `sync_kanban.py`는 변경 없음.

## 결정 배경 <!-- decisions -->

- **스킬을 별도 파일로 두고 기존 단일 OpenAI Responses 호출의 instructions에 포함한다.** — Plugin 후보들은 기존 OpenAI API 요청의 리뷰 정책을 자동으로 바꾸지 않는다. 추가 Agent/API 호출 없이 정책을 실제 리뷰에 적용하려 했다. _(근거: PR 본문; docs/REVIEW_METHOD.md; tools/ai_review.py `response_payload`)_
- **Sentry·Anthropic 리뷰 자료를 참고하되 설치·복사하지 않고 자체 지침을 작성한다.** — 외부 유료 서비스·플러그인 의존을 피하고 프로젝트 계약에 맞춘다. Django 전용 규칙, Claude 전용 도구, 멀티 Agent, 자동 승인 절차는 제외했다. _(근거: PR 본문; docs/REVIEW_METHOD.md)_
- **교체 코드는 원본 유일 일치·diff 변경 구간 연결·Python 문법 검사를 통과해야만 게시하고, 실패하면 숨기고 확인 필요 이유를 표시한다.** — 모델이 만든 잘못된 수정 코드가 그대로 게시되는 것을 막는다. 의미적 정확성은 보장하지 않으므로 '기능 동작은 미검증'을 명시한다. _(근거: tools/ai_review.py `checked_fix`; docs/REVIEW_METHOD.md; tests/test_review_fixes.py)_
- **회귀 테스트는 제안으로만 표시하고 PR 코드나 모델이 쓴 코드를 실행하지 않는다.** — 기존 원칙(PR 코드 미실행)을 유지하고 안전하지 않은 코드 실행을 피한다. _(근거: PR 본문; docs/REVIEW_METHOD.md)_
- **findings 상한을 12개에서 6개로 줄이고 `confidence`를 `high`만 허용한다.** — 증거로 경로가 확인되는 high-confidence 문제만 보고하도록 했다. 근거 부족한 지적은 `unresolved_questions`로 보낸다. _(근거: SKILL.md 5단계와 출력 원칙; tools/ai_review.py SCHEMA, `format_review`)_
- **base SHA의 변경 파일 원문을 `base_changed_files`로 함께 조회한다.** — 기존 결함과 신규 결함을 구분하기 위해 이전 코드와 비교한다. _(근거: PR 본문 '이전 변경 파일을 함께 조회'; tools/ai_review.py `run`)_
- **전체 71개 명세와 세 저장소 조회, GPT-6 Luna 단일 호출은 그대로 둔다.** — 기존 입력 범위와 호출 구조를 바꾸지 않는다. _(근거: PR 본문)_

## 리뷰 지적과 처리 <!-- review -->

- 자동 GPT 리뷰(low, `tools/ai_review.py:230`): 모델이 반환한 일반 텍스트(`summary`, `title`, `detail`, `suggestion`, 재현 필드)를 Markdown으로 그대로 렌더링해, 악의적 PR이 위장된 헤더·링크·멘션을 댓글에 넣을 수 있다. 이스케이프 또는 일반 텍스트 렌더링을 제안했다. → 미확인. 병합된 `format_review`는 해당 필드를 이스케이프하지 않는다. 코드 블록만 `code_block`으로 감싼다. PR 본문과 입력에서 처리 여부를 확인할 수 없다.
- 자동 리뷰 한계: 테스트를 실행하지 않았고 PR 본문의 테스트 결과를 독립 확인하지 않았다. 실제 Luna 응답도 확인하지 못했다. → PR 본문이 같은 한계(새 프롬프트의 실제 Luna 응답 미검증)를 이미 밝혔다. 병합 후 테스트 PR #4로 확인할 계획이다.

## 사람 확인 필요 <!-- open_questions -->

- 모델 출력 일반 텍스트의 Markdown 이스케이프(링크·헤더·멘션 위장 방지)를 후속으로 처리할 계획이 있는가? 어느 PR·카드에서 다루는가?
- 병합 후 테스트 PR #4에서 새 이벤트로 실제 Luna 응답을 확인한 결과는 무엇인가?
- `pull_request_target`이 main의 기존 리뷰기를 쓰므로 이 PR 자체의 리뷰는 새 지침으로 실행되지 않았다. 새 지침이 적용되는 첫 리뷰는 언제 확인하는가?
- `base_changed_files`가 context에 들어가면서 `MAX_CONTEXT`(600,000자)에 걸릴 가능성은 검토했는가?
- `checked_fix`는 `changed_files` 안에서 `finding['path']`와 일치하는 파일을 `next(...)`로 찾는다. 일치하는 파일이 없으면 예외가 나는데, 이 경우의 처리는 의도된 것인가? 입력에서는 `format_review`가 먼저 path를 검증하는 것까지만 확인된다.

## 입력 범위 <!-- input -->

제목·본문·리뷰 0·댓글 1·줄 댓글 0·diff·변경 파일 6개 · 변경 파일 전체 포함 (61,347자) · 모델 claude-sonnet-5-5 · 토큰 in 32,172 / out 9,175
