
## 변경 요약 <!-- summary -->

ai-review.yml 의 워크플로 권한에 `pull-requests: read` 를 추가했다. 이전에는 PR 메타데이터와 변경 파일 조회가 HTTP 403 으로 실패했다. 다른 동작은 바뀌지 않았다.

## 모듈별 스펙 변경 <!-- spec_changes -->

### `.github/workflows` (common)
ai-review.yml 권한에 `pull-requests: read` 추가. 나머지 트리거·조건·단계는 그대로.

## 결정 배경 <!-- decisions -->

- **워크플로 전체 permissions 에 `pull-requests: read` 만 추가한다.** — PR 메타데이터와 변경 파일 조회가 HTTP 403 으로 실패해 OpenAI 호출 전에 작업이 중단됐다. 읽기 권한만 더해 최소 범위로 해결했다. _(근거: PR 본문; .github/workflows/ai-review.yml diff)_

## 리뷰 지적과 처리 <!-- review -->



## 사람 확인 필요 <!-- open_questions -->

- main 병합 후 테스트 PR #4 에서 재실행해 실제 리뷰가 게시되는지 확인했는가? PR 본문상 아직 미확인이다.
- `pull-requests: read` 외에 다른 권한(예: 리뷰 댓글 작성용 `pull-requests: write`)이 필요한지 확인했는가?

## 입력 범위 <!-- input -->

제목·본문·리뷰 0·댓글 0·줄 댓글 0·diff·변경 파일 1개 · 변경 파일 전체 포함 (3,895자) · 모델 claude-sonnet-5-5 · 토큰 in 2,116 / out 1,311
