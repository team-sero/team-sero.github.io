
## 변경 요약 <!-- summary -->

전체 71개 카드와 공통 명세를 문서로 정리하고, OpenAI Responses API로 PR을 리뷰하는 워크플로를 추가했다. 카드 동기화 도구, PR 템플릿, 테스트도 함께 들어갔다. 이 PR 시점의 리뷰는 PR당 댓글 1개를 게시·갱신하는 방식이며, 기존 스펙의 라벨 재요청·상태 댓글·COMMENT 리뷰 방식은 이 PR 이후 후속 변경으로 보인다.

## 모듈별 스펙 변경 <!-- spec_changes -->

### `(root)` (common)
README.md, AGENTS.md, .gitignore, SERO_Kanban_71_Cards.md 신규. 71개 카드 전체 본문 문서와 작업 지침을 둔다.

### `.github` (common)
pull_request_template.md 신규. 관련 카드, 구현 범위, 서비스 간 영향, 검증, 남은 작업 항목을 둔다.

### `.github/workflows` (common)
ai-review.yml(pull_request_target 기반 OpenAI 리뷰)과 spec-check.yml(unittest CI) 신규.

### `docs` (common)
PROJECT_SPEC.md, AI_REVIEW_SETUP.md, repositories.json 신규. 전체 명세, 리뷰 설정 안내, 저장소 목록을 정의한다.

### `docs/cards` (common)
A-1~G-10 카드별 md 71개, README.md, index.json 신규.

### `tests` (common)
tests/test_review.py 신규. ai_review와 sync_kanban의 unittest 14개.

### `tools` (common)
ai_review.py(OpenAI 리뷰 생성·게시)와 sync_kanban.py(칸반 동기화) 신규.

## 결정 배경 <!-- decisions -->

- **명세·카드·리뷰 코드를 원본 저장소의 고정 SHA에서 읽는다.** — 여러 저장소 PR을 같은 기준으로 재현 가능하게 검토하고, 런타임에 Projects 읽기 권한을 추가하지 않기 위해서다. _(근거: docs/AI_REVIEW_SETUP.md '명세 유지와 카드 동기화', .github/workflows/ai-review.yml)_
- **pull_request_target을 쓰되 PR 코드는 checkout·실행하지 않고 API로 문자열 데이터로만 읽는다. Draft와 fork PR은 제외한다.** — 시크릿을 가진 워크플로에서 신뢰할 수 없는 코드가 실행되는 것을 막기 위해서다. _(근거: docs/AI_REVIEW_SETUP.md '워크플로 실행 범위', .github/workflows/ai-review.yml의 if 조건과 checkout 설정)_
- **컨텍스트가 한도를 넘으면 자르지 않고 실패한다(truncation=disabled, 600,000자·파일 60KB·저장소당 250개).** — 일부만 읽고 전체 프로젝트를 검토했다고 표시하는 일을 막는다. _(근거: docs/AI_REVIEW_SETUP.md, tools/ai_review.py의 response_payload·repository_context)_
- **카드를 개별 파일, 전체 합본, index.json으로 함께 두고 tools/sync_kanban.py로만 갱신한다.** — 원본(GitHub Project #4)과 문서가 갈라지지 않게 하고, 리뷰어가 카드 번호로 참조하게 하려는 것이다. _(근거: AGENTS.md, docs/cards/README.md, tools/sync_kanban.py)_
- **리뷰 결과는 댓글 하나를 갱신하고, 리뷰 중 head가 바뀌면 게시하지 않는다.** — 오래된 head의 결과가 현재 리뷰를 덮어쓰지 않게 하려는 것이다. _(근거: docs/AI_REVIEW_SETUP.md, tools/ai_review.py run(), tests/test_review.py test_changed_head_does_not_post)_
- **카드 간 충돌 사항(관측 스택, 승인 정책, 조회 권한, span 순서, 예시 수치)을 임의로 확정하지 않고 PROJECT_SPEC.md의 '합의가 필요한 항목'에 남긴다.** — 카드끼리 내용이 달라 한쪽으로 확정하면 다른 담당자의 요구와 어긋나기 때문이다. _(근거: docs/PROJECT_SPEC.md '합의가 필요한 항목')_

## 리뷰 지적과 처리 <!-- review -->

- 입력에 리뷰 댓글이 없다(리뷰 섹션이 비어 있음). 자동 GPT 리뷰도 병합 전에는 실행되지 않았다. → PR 본문에 따르면 main이 파일 없는 초기 커밋이라 워크플로가 병합되기 전에는 pull_request_target 리뷰가 실행되지 않는다. 지적 사항은 없다.

## 사람 확인 필요 <!-- open_questions -->

- 실제 OpenAI API 호출과 GitHub에서의 AI 리뷰가 검증됐는가? PR 본문은 미검증이라고 한다.
- OPENAI_API_KEY, OPENAI_REVIEW_MODEL, REPO_CONTEXT_TOKEN은 설정됐는가? 주문·결제 저장소의 SERO_SPEC_SHA와 워크플로는 배포됐는가?
- PR 본문은 unittest 14개 통과라고 한다. diff의 tests/test_review.py에서 테스트 메서드를 센 결과와 일치하는지 확인이 필요한가?
- 기존 docs·tools·tests 스펙(라벨 재요청, 상태 댓글, COMMENT 리뷰, card_guidance)은 이 PR과 어떤 순서로 이어지는가? 이 PR의 diff는 그 기능이 없는 초기 버전이다.
- 인프라 코드(k3s, 부하, LGTM, 알럿)의 최종 저장소는 어디인가? docs/repositories.json에는 아직 없다.
- PROJECT_SPEC.md의 '합의가 필요한 항목' 5개는 누가 언제 해소하는가?

## 입력 범위 <!-- input -->

제목·본문·리뷰 0·댓글 0·줄 댓글 0·diff·변경 파일 86개 · 변경 파일 전체 포함 (265,625자) · 모델 claude-sonnet-5-5 · 토큰 in 202,257 / out 7,827
