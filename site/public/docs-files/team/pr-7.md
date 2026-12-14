
## 변경 요약 <!-- summary -->

AI 리뷰 흐름을 바꾼 PR이다. 커밋마다 유료 리뷰가 돌던 방식을 최초 자동 리뷰 1회와 `ai-review` 라벨 재요청으로 바꿨다. OpenAI 단일 호출 결과는 구현 요약 댓글과 코드 줄 수정 제안으로 나눈다. 카드 안내 댓글에는 명시적으로 연결된 실제 이슈를 표시한다. 모델 일반 텍스트의 Markdown 효과는 제한했다. 적용 범위는 sero-agent뿐이다. CI는 모든 PR과 main push에서 돈다. 카드 연결 PR이 아니라 협업 도구 개선이다.

## 모듈별 스펙 변경 <!-- spec_changes -->

### `(root)` (common)
README.md에 협업 안내 문단을 추가했다.

### `.github` (common)
PR 템플릿에 관련 이슈 항목, 권장 브랜치 예시, 리뷰 재요청 안내 주석을 추가했다. 관련 카드 주석에 '협업 설정·문서 작업이면 없음'을 추가했다.

### `.github/skills` (review)
SKILL.md 출력 원칙에 `implementation_summary` 작성 규칙을 추가했다. 구현 요약과 수정 제안을 애플리케이션이 나눠 표시한다.

### `.github/workflows` (common)
ai-review.yml에 `labeled` 트리거를 추가했다. concurrency의 `cancel-in-progress`를 false로 바꿨다. 권한 `pull-requests`를 write로 올렸다. spec-check.yml의 push는 main 브랜치로 한정했다.

### `docs` (common)
AI_REVIEW_SETUP.md에 최초 자동 리뷰·라벨 재요청 규칙, 카드와 실제 이슈 연결, CI 범위를 반영했다. REVIEW_METHOD.md에 구현 요약·수정 제안 분리와 일반 텍스트 렌더링 규칙을 추가했다.

### `tests` (common)
tests/test_collaboration.py를 새로 추가했다. tests/test_review.py의 `run()` 테스트 2개를 `collect_review` 테스트 1개로 교체하고 `implementation_summary`를 반영했다.

### `tools` (review)
ai_review.py를 재구성했다. 최초 자동 리뷰와 `ai-review` 라벨 재요청을 분리했다. 상태 댓글, 카드·이슈 안내, 코드 줄 댓글·suggestion 게시, `safe_text` 렌더링, 스키마의 `implementation_summary`를 추가했다. `run()`을 sero-agent 전용으로 바꿨다.

## 결정 배경 <!-- decisions -->

- **커밋마다 리뷰하던 방식을 최초 자동 리뷰 1회와 `ai-review` 라벨 재요청으로 바꿨다.** — 첫 PR 리뷰 이후 커밋마다 유료 리뷰가 반복되는 흐름을 줄이려는 것이다. _(근거: PR 본문 둘째 문단, docs/AI_REVIEW_SETUP.md)_
- **라벨은 요청 접수 시 제거하고, 재요청하려면 다시 추가하게 했다.** — 같은 이벤트를 다시 실행해도 중복 과금되지 않게 하려는 것이다. 코드 주석은 라벨이 소비 가능한 요청이라고 설명한다. _(근거: PR 본문, tools/ai_review.py의 `run()` 주석)_
- **최초 실행도 API 호출 전에 상태 댓글(`running`)을 남기고, 실패해도 라벨로만 재시도하게 했다.** — 실패·취소 뒤에도 자동 재호출로 재과금되는 것을 막으려는 것이다. 오류 원문은 키 노출 위험 때문에 댓글에 쓰지 않는다. _(근거: docs/AI_REVIEW_SETUP.md, tools/ai_review.py 주석, tests/test_collaboration.py `test_failure_remembered_retry_requires_label`)_
- **워크플로 concurrency를 `cancel-in-progress: false`로 바꿔 PR별로 직렬화했다.** — 실행 중인 리뷰가 취소돼 상태가 꼬이는 것을 피하려는 것으로 보인다. PR 본문에 직접적인 이유는 없다. 대기 실행은 합쳐질 수 있다고 문서에 명시했다. _(근거: .github/workflows/ai-review.yml, docs/AI_REVIEW_SETUP.md)_
- **OpenAI 호출은 리뷰당 한 번으로 유지하고, 한 JSON 결과를 구현 요약과 코드 줄 수정 제안으로 나눠 표시했다.** — 추가 API 호출 없이 요약과 수정 제안을 분리하려는 것이다. 인라인 위치가 거부돼도 재호출하지 않는다. _(근거: PR 본문, docs/REVIEW_METHOD.md, docs/AI_REVIEW_SETUP.md)_
- **GitHub `suggestion`은 검증된 전체 줄 교체에만 제공하고, 부분 줄 교체나 백틱 포함 교체는 코드 블록으로 낸다.** — GitHub suggestion은 줄 단위로만 교체하고, 백틱이 고정 구문을 끊을 수 있다. 리뷰는 `COMMENT`만 써서 자동 승인·병합을 하지 않는다. _(근거: tools/ai_review.py `suggestion_range` 주석, tests/test_collaboration.py `test_partial_line_replacement_is_not_applyable`)_
- **모델 일반 텍스트는 `safe_text`로 Markdown·HTML·링크·멘션을 무력화했다.** — 모델이 쓴 일반 텍스트가 댓글 구조를 바꾸거나 멘션을 일으키지 못하게 하려는 것이다. 코드 블록은 별도 처리한다. _(근거: PR 본문, tests/test_collaboration.py `test_model_markdown_html_links_and_mentions_are_neutralized`)_
- **명시적으로 연결된 실제 이슈만 카드 안내에 표시하고, 초안 카드를 자동으로 이슈로 전환하거나 완료 처리하지 않는다.** — 제품 완료 판단을 봇이 대신하지 않으려는 것이다. 이슈 닫기는 GitHub의 `Closes` 기능에 맡기고, 테스트 PR #4에는 `Closes`를 쓰지 않는다. _(근거: PR 본문, docs/AI_REVIEW_SETUP.md, tests/test_collaboration.py `test_issue_closing_reference_reads_title_but_never_closes`)_
- **협업 워크플로는 sero-agent에만 적용하고 `run()`이 다른 저장소를 거부한다. 주문·결제 저장소에는 워크플로·CI·Secret을 추가하지 않는다.** — PR 본문이 적용 범위를 sero-agent만으로 명시했다. 별도 이유는 없다. _(근거: PR 본문, tools/ai_review.py `run()`, docs/AI_REVIEW_SETUP.md)_
- **CI의 push 트리거를 main으로 한정하고 모든 PR에서는 계속 실행한다.** — PR 브랜치 push와 PR 이벤트가 CI를 두 번 돌리는 것을 줄이려는 것으로 보인다. 직접적 이유는 입력에 없다. _(근거: .github/workflows/spec-check.yml, docs/AI_REVIEW_SETUP.md 'CI' 절)_
- **워크플로 권한을 `pull-requests: write`로 올렸다.** — PR 리뷰(코드 줄 댓글)를 POST하려면 쓰기 권한이 필요하기 때문이다. 이전 `read`는 PR 조회용이었다. _(근거: .github/workflows/ai-review.yml 변경 파일 전체, tools/ai_review.py의 `/pulls/{n}/reviews` 호출)_

## 리뷰 지적과 처리 <!-- review -->

- [medium] 최초 `opened`/`ready_for_review` 실행이 대기 중일 때 `synchronize` 이벤트로 대체되면, 라벨과 기존 리뷰 기록이 없는 경우 `request_mode`가 `None`을 반환한다. 이 경우 자동 리뷰가 누락될 수 있다. 제안: 기록이 없으면 `synchronize`, `reopened`, `edited`도 최초 자동 리뷰로 처리한다. → 미확인. 제시된 diff와 본문에는 반영 흔적이 없다. `request_mode`는 병합 코드에서 `opened`와 `ready_for_review`만 `automatic`으로 처리한다. 문서에도 '대기 실행이 합쳐질 수 있다'는 한계만 적혀 있다. 리뷰 대상 커밋이 `f78498920b56`인 점을 감안해도 이후 커밋에서 수정됐는지는 입력에서 확인되지 않는다. 별도 리뷰 답변은 없다.
- 리뷰 한계 고지: 테스트를 실행하지 않았고, 실제 GitHub Actions concurrency와 API 게시 흐름을 실행해 확인하지 않았다. → PR 본문이 같은 한계를 인정한다. 모의 시험만 했고 실제 동작은 main 병합 후 테스트 PR #4에서 `ai-review` 라벨로 확인한다고 적었다. #4는 병합하지 않는다.

## 사람 확인 필요 <!-- open_questions -->

- 자동 리뷰 누락 지적(대기 이벤트 대체)은 의도적으로 수용한 한계인가, 후속으로 `request_mode`를 고칠 계획인가? 수용이라면 라벨 재요청이 유일한 복구 경로가 맞는가?
- `cancel-in-progress`를 `false`로 바꾼 직접적인 이유는 무엇인가? 진행 중 리뷰 취소 방지가 목적인가?
- `spec-check.yml`의 push를 main으로 한정한 이유는 PR과 push의 중복 실행을 피하려는 것이 맞는가?
- `pull-requests: write` 권한이 `pull_request_target`에서 고정된 신뢰 소스와 함께 쓰는 현재 구성에서 충분히 검토됐는가?
- `labeled` 이벤트는 `ai-review` 외 라벨에서도 워크플로가 시작되고 카드 안내 댓글 갱신과 GitHub API 호출이 일어난다. 이 비용은 허용하는가?
- 합의된 테스트 개수 40개는 PR 본문 기준이다. 이번 diff에서 확인되는 신규·변경 테스트 구성과 개수가 일치하는가?

## 입력 범위 <!-- input -->

제목·본문·리뷰 0·댓글 1·줄 댓글 0·diff·변경 파일 10개 · 변경 파일 전체 포함 (119,620자) · 모델 claude-sonnet-5-5 · 토큰 in 62,709 / out 18,071
