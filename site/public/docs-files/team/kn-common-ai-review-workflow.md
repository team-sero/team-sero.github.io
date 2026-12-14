
## 본문 <!-- body -->

## 무엇을 하나
sero-agent 저장소의 PR 협업 체계다.
* `.github/workflows/ai-review.yml`: OpenAI 리뷰 워크플로.
* `.github/workflows/spec-check.yml`: unittest CI.
* `tools/ai_review.py`: 리뷰 생성·게시. `tools/sync_kanban.py`: 카드 동기화.
* `docs/cards`: GitHub Project #4의 2026-10-12 스냅샷, B-0 포함 71개 카드.
* `docs/PROJECT_SPEC.md`, `docs/AI_REVIEW_SETUP.md`, `docs/REVIEW_METHOD.md`, `docs/repositories.json`.

## 흐름
1. 워크플로 트리거는 `pull_request_target`의 `opened`, `synchronize`, `reopened`, `ready_for_review`, `edited`, `labeled`다.
2. `Resolve trusted review source` 단계가 GitHub API로 최신 main SHA를 조회한다. 그 SHA를 checkout한다. PR 코드는 checkout하지 않는다.
3. `request_mode`가 판정한다. 라벨이 있으면 `manual`이다. 라벨이 없으면 `opened`·`ready_for_review`이면서 기존 `MARKER` 댓글이 없을 때만 `automatic`이다. 그 외는 OpenAI를 호출하지 않는다.
4. `manual`이면 호출 전에 라벨을 제거한다. 호출 전에 상태 댓글을 `running`으로 남긴다.
5. `collect_review`가 명세, 71개 카드, PR 정보, 모든 저장소 코드를 모아 OpenAI를 한 번 호출한다.
6. 한 JSON 결과를 Conversation의 `구현 요약`·`코드 수정 제안`과 Files changed의 코드 줄 댓글로 나눠 `COMMENT` 리뷰로 게시한다.

## 규칙·한도
* 권한: `contents: read`, `pull-requests: write`, `issues: write`. concurrency는 PR별, `cancel-in-progress: false`. 타임아웃 15분.
* Draft와 fork PR은 제외한다. 대상 저장소는 `team-sero/sero-agent`뿐이다.
* 최신 main 조회에 실패하거나 SHA가 40자리 hex가 아니면 실패한다. 이전 버전으로 대체하지 않는다. `SERO_SPEC_SHA`와 PR base SHA는 쓰지 않는다.
* 한도: `MAX_CONTEXT` 600,000자, `MAX_FILE` 60,000, `MAX_FILES` 250, 댓글 60,000자, findings 최대 6개. 넘으면 자르지 않고 실패한다.
* 호출: `store`=false, `truncation`=`disabled`, `max_output_tokens`=8000, 리뷰당 한 번. 인라인 위치가 거부(422)돼도 재호출하지 않는다.
* 라벨 요청은 접수 시 제거된다. 재요청은 라벨을 다시 붙인다. Actions Re-run은 대체가 못 된다. 실패 시 원문 오류는 댓글에 쓰지 않는다.
* `suggestion`은 검증된 전체 줄 교체에만 낸다. `checked_fix` 검증을 못 넘으면 수정 코드를 숨기고 사유를 표시한다.
* 일반 텍스트는 `safe_text`로 Markdown·HTML·링크·멘션을 무력화한다.
* findings가 없으면 수정안·코드 줄 댓글이 있다고 말하지 않는다.
* '코드 근거:' 라벨과 코드 펜스는 별도 줄에 둔다.
* CI는 모든 PR과 main push에서 unittest를 돌린다. 사람 승인·브랜치 보호 규칙은 없다.
* 카드는 `tools/sync_kanban.py`로만 갱신한다. 개별 수정은 금지다. `A-1`만 `issue`가 있다.
* 카드 영역 수: A 8, B 13, C 10, D 9, E 13, F 8, G 10.
* PR 템플릿은 관련 카드, 구현 범위, 변경 내용과 서비스 간 영향, 검증, 남은 작업 5개 섹션이다.
* 담당 범위는 김재걸 24개, 김성언 25개, 조윤재 22개다.

## 다른 영역과의 관계
* 주문·결제 저장소(sero-order-api, sero-payment-mock)에는 워크플로·CI·Secret을 추가하지 않는다. 코드는 참고용으로만 읽는다.
* 현재 order-api 계약은 `POST /orders`(201, 402, 502, 503, 504)와 `GET /orders/{order_id}`다.
* 비공개 저장소 조회에는 `REPO_CONTEXT_TOKEN`의 Contents 읽기 권한이 필요하다.

## 미합의·확인 필요
* **어긋남**: PR #5는 `pull-requests: read`를 넣었다. PR #7과 이후 커밋(2a6a0ab)은 `write`다. 현재는 `write`를 따른다.
* **어긋남**: PR #3은 리뷰를 PR당 댓글 1개로 갱신한다고 했다. 이후 PR #7은 COMMENT 리뷰와 상태 댓글로 바꿨다. 현재는 후자다.
* **어긋남**: 문서는 카드 안내 댓글을 쓰지 않는다고 한다. 그러나 `card_guidance`와 `issue_cards` 코드는 남아 있고 `run()`이 호출하지 않는다.
* `AI_REVIEW_SETUP.md`에 'SERO_SPEC_SHA도 새 커밋으로 갱신'하는 문장이 남아 있다는 지적이 있다. 이 변수는 설정 표에서 제거됐다.
* 대기 이벤트가 `synchronize`로 대체되면 자동 리뷰가 누락될 수 있다는 리뷰 지적(medium)이 있다. 반영 흔적은 확인되지 않는다. 복구는 라벨 재요청이다.
* `labeled` 이벤트는 다른 라벨에서도 워크플로가 시작된다. 이 비용을 허용하는가?
* 실제 OpenAI 호출과 GitHub 게시 흐름은 병합 전에 검증되지 않았다. 테스트 PR #4에서 확인할 예정이고 #4는 병합하지 않는다.
* 첫 커밋 3a21513ef6da는 변경 파일 정보가 없다.
* 직접 커밋 5건은 리뷰 없이 올라왔다. PR 경유 권장 합의는 proposed(미합의)다.
* `docs/PROJECT_SPEC.md`의 합의 필요 항목 5개(관측 스택, 실행 승인, 조회 권한, 주문·결제 경로, 예시 수치)는 아직 열려 있다.

## 확인 필요 <!-- questions -->

- 이 문서는 더 이상 갱신되지 않습니다: 재구성에서 빠짐(다른 문서로 합쳐짐)
