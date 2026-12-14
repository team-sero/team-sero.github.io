
## 본문 <!-- body -->

## 무엇을 하나
- OpenAI·GitHub 호출은 모두 mock이며 실제 호출은 하지 않는다.
- 실행: `python3 -m unittest discover -s tests -v`.

## 흐름
- `test_review.py`: 카드 71개, 파일 제외, 요청 구성, 응답 검증, GitHub 페이지네이션, `collect_review`(OpenAI 1회, 저장소 3개, 카드 71개).
- `test_review_fixes.py`: `checked_fix`·`changed_lines`·`code_block`·`format_review`·`load_review_skill`·`response_payload`.
- `test_collaboration.py`: `FakeGitHub`로 최초 리뷰·라벨 재요청·실패·outdated·인라인 거절·렌더링.
- `test_review_source.py`(신규): `ai-review.yml`의 `python3 - <<'PY'` 스크립트를 `exec`로 실행해 신뢰 소스 해석을 검증한다.

## 규칙·한도
- 최초 리뷰는 `opened`에서 1회, 이후 `synchronize`·`edited`·`reopened`·`ready_for_review`는 호출하지 않는다. Draft 후 `ready_for_review`는 1회.
- 라벨은 요청마다 1회 호출하고 소비한다. 같은 이벤트 재처리와 다른 라벨(`docs`)은 호출하지 않는다. 대기 이벤트가 대체돼도 붙은 라벨은 요청을 이어간다.
- 실패는 `failed` 기록, 원본 오류 숨김, 재시도는 라벨. head 변경은 `outdated`. fork·closed PR은 쓰기 없이 건너뛴다.
- 인라인 422는 모델 재호출 없이 '인라인 위치 확인 필요'로 대체한다.
- 게시 차단 사례: 틀린·중복 `original`, hunk 밖 수정, 문법 오류, `test_code` 누락, head 원문 누락.
- 신규(2026-10-12): '코드 근거:\n\n```\n' 형태 검증, findings 없을 때 '수정안은 Files changed' 및 '제안한 수정과 회귀 테스트' 문구 제외 검증.
- `test_review_source.py`: 요청 URL은 `.../git/ref/heads/main`. `test_latest_main_ignores_stale_pr_and_variable`은 40자리 SHA면 `ref=<sha>`를 출력하고 `SPEC_SHA`·`BASE_SHA`는 무시한다. `test_invalid_sha_cannot_be_checked_out`은 잘못된 SHA면 `SystemExit`.
- 모델 텍스트의 Markdown·HTML·링크·멘션이 무력화되는지 검증한다.

## 다른 영역과의 관계
- 대상은 `review-tools`(코드)와 `review-docs`/워크플로(신뢰 소스)다.

## 미합의·확인 필요
- PR 본문의 테스트 40개가 diff에서 확인되는 구성과 일치하는지 확인되지 않는다.
- 모의 시험만 했고 실제 Actions·API 흐름은 테스트 PR #4에서 확인한다고 했다.
- `card_guidance`·`issue_cards` 테스트가 남아 있다. 호출되지 않는 함수를 검증 중이다.

## 확인 필요 <!-- questions -->

- 이 문서는 더 이상 갱신되지 않습니다: 재구성에서 빠짐(다른 문서로 합쳐짐)
