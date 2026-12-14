
## 본문 <!-- body -->

## 무엇을 하나
- 명세·카드·저장소 코드를 모아 리뷰를 생성하고 게시한다. `sync_kanban.py`는 칸반 카드를 `docs/cards`로 동기화한다.

## 흐름
1. `run()`이 PR 조회 → 댓글 조회 → `request_mode` 판정 → 리뷰 순으로 처리한다.
2. `manual`이면 호출 전에 `ai-review` 라벨을 DELETE로 소비한다.
3. `state_body('running', sha, ...)`로 `MARKER` 댓글을 만든다.
4. `collect_review`가 OpenAI를 1회 호출한다.
5. `format_review`가 전체를 검증한 뒤 `review_delivery`가 게시한다. 리뷰 제출 전후에 `current_pr`로 head SHA를 확인한다.
6. 결과는 `repos/{repo}/pulls/{number}/reviews`에 `COMMENT`, `commit_id`=head SHA로 POST한다.

## 규칙·한도
- `run()`은 `team-sero/sero-agent`와 숫자 PR 번호만 허용한다. fork·closed·Draft PR은 건너뛴다.
- `request_mode`: 라벨이 있으면 `manual`. 라벨이 없으면 `opened`/`ready_for_review`이고 기존 `MARKER`가 없을 때만 `automatic`. 그 외는 `None`이다.
- 상태는 `running`, `completed`, `failed`, `outdated`. 실패 시 오류 원문은 댓글에 쓰지 않는다.
- 한도: `MAX_CONTEXT` 600,000자, `MAX_FILE` 60,000, `MAX_FILES` 250, 댓글 60,000자, findings 6개.
- 호출: `store`=false, `truncation`=`disabled`, `max_output_tokens`=8000, 스키마 `sero_review`. `instructions`는 `INSTRUCTIONS`에 스킬 본문을 붙인다.
- 스키마: finding은 `confidence`(`high`만), `evidence`, `reproduction`, `fix`가 필수다.
- `checked_fix`는 원본 1회 일치, diff 변경 줄 겹침, `.py` 문법(`ast.parse`)을 확인한다. 실패하면 수정 코드를 숨기고 '수정 확인 필요'를 표시한다. 의미적 정확성은 보장하지 않는다.
- `base_changed_files`: added가 아닌 텍스트 파일의 base SHA 원문을 함께 전달한다.
- `safe_text`는 Markdown·HTML·링크·멘션을 무력화한다. 코드는 `code_block`으로 더 긴 펜스를 쓴다.
- '코드 근거:' 라벨과 코드 펜스는 별도 줄에 둔다.
- 전체 줄 교체만 GitHub `suggestion`으로 낸다. 부분 줄 교체와 백틱 3개 포함은 코드 블록으로 낸다.
- 인라인 위치가 거부되면(422) 요약의 '코드 수정 제안 (인라인 위치 확인 필요)'로 대체한다. API는 재호출하지 않는다.
- findings가 없으면 수정안이 있다는 문구를 쓰지 않는다. '구체적인 수정 지적은 없습니다'만 쓴다.
- `review_overview`가 대표 리뷰 본문을 만든다. 카드 안내 댓글은 PR #8부터 게시하지 않는다.

## 다른 영역과의 관계
- `SKILL.md`를 읽어 instructions에 포함한다. (`review-skill`)
- 동작 규칙은 `review-docs`에 문서화돼 있다. 검증은 `review-tests`가 맡는다.
- `ai-review.yml`이 실행한다. `pull-requests` 권한은 read→write로 올랐다. PR 리뷰·코드 줄 댓글 게시에 쓴다.

## 미합의·확인 필요
- `card_guidance`와 `issue_cards`는 남아 있으나 `run()`이 호출하지 않는다. 제거 예정인지 확인이 필요하다.
- 최초 `opened` 실행이 대기 중 `synchronize`로 대체되면 `request_mode`가 `None`이 되어 자동 리뷰가 누락될 수 있다. PR #7 리뷰가 지적했다. 반영 여부는 확인되지 않는다.
- 모델 일반 텍스트 이스케이프는 PR #6 리뷰가 지적했고 PR #7에서 `safe_text`로 반영된 것으로 보인다.
- `checked_fix`에서 `path`와 일치하는 파일이 없을 때의 처리가 의도된 것인지 확인이 필요하다.
- `base_changed_files` 추가로 `MAX_CONTEXT`에 걸릴 가능성을 검토했는지 확인이 필요하다.

## 확인 필요 <!-- questions -->

- 이 문서는 더 이상 갱신되지 않습니다: 재구성에서 빠짐(다른 문서로 합쳐짐)
