
## 본문 <!-- body -->

## 무엇을 하나
- `docs/AI_REVIEW_SETUP.md`: GitHub Actions가 OpenAI Responses API를 호출하는 구성과 운영 규칙.
- `docs/REVIEW_METHOD.md`: 참고 자료, 단일 호출 방식, 렌더링 규칙, 한계.

## 흐름
1. PR 생성 또는 최초 Draft→Ready에 자동 리뷰 한 번.
2. 커밋 추가·재오픈·설명 수정은 라벨이 없으면 리뷰를 생략한다. 유료 API는 호출하지 않는다.
3. 재리뷰·재시도는 `ai-review` 라벨을 추가한다. 접수 시 라벨이 자동 제거된다. Actions Re-run은 대체하지 못한다.
4. 최초 실행도 API 호출 전에 기록한다.

## 규칙·한도
- 신뢰 소스: 실행 시작 시 GitHub API로 최신 main의 40자리 SHA를 조회해 명세·스크립트를 고정한다. PR base SHA나 `SERO_SPEC_SHA`는 쓰지 않는다. 조회 실패 시 이전 버전으로 대체하지 않고 실패한다.
- 모델 입력: `docs/PROJECT_SPEC.md`, `docs/cards/index.json`의 모든 카드, PR 제목·본문·diff, `docs/repositories.json`의 저장소 코드. PR 저장소는 head SHA, 다른 저장소는 최신 SHA.
- 한도: 저장소당 250개 파일, 파일당 60KB, 전체 600,000자. 초과 시 실패한다.
- 설정(sero-agent만): Secret `OPENAI_API_KEY`, `REPO_CONTEXT_TOKEN`, Variable `OPENAI_REVIEW_MODEL`. `SERO_SPEC_SHA`는 설정 표에서 제거됐다.
- 비공개 참고 저장소 조회에는 `REPO_CONTEXT_TOKEN`의 Contents 읽기 권한이 필요하다. 권한 없는 저장소를 몰래 생략하지 않는다.
- concurrency는 저장소·PR별 직렬화다. 대기 실행은 합쳐질 수 있다.
- Draft·fork PR은 실행하지 않는다. 모델은 도구 호출·쓰기 권한이 없다. Python 코드가 댓글을 쓰고 요청 라벨만 제거한다.
- 리뷰는 `COMMENT`만 쓴다. Conversation에 `구현 요약`·`코드 수정 제안`, Files changed에 코드 줄 댓글. 전체 줄 교체만 `suggestion`.
- 카드는 PR 본문에 기록한다. 별도 카드 안내 댓글은 게시하지 않는다. 협업·문서 PR은 `관련 카드: 없음`.
- 실제 이슈는 `Closes #12`, `관련 이슈: #12`, 현재 저장소 이슈 URL로 적는다. 종료는 GitHub 기능이며 봇은 닫지 않는다. 테스트 PR #4에는 `Closes`를 쓰지 않는다.
- CI: 모든 PR에서 unittest, push 검사는 main에 한정. CI와 AI 리뷰는 별개. 사람 승인 필수·브랜치 보호 규칙은 없다.
- 방법론: GPT-6 Luna 단일 호출 유지. 외부 코드는 설치·복사하지 않았다. 수정 검증은 의미적 정확성을 보장하지 않는다.

## 다른 영역과의 관계
- 구현은 `review-tools`, 지침은 `review-skill`, 검증은 `review-tests`.
- `PROJECT_SPEC.md` 리뷰 기준: 결함 판단은 PR이 선언한 카드·범위에 연결한다.

## 미합의·확인 필요
- '명세 유지와 카드 동기화' 절에 '다른 저장소의 SERO_SPEC_SHA도 새 커밋으로 갱신합니다' 문장이 남아 있다. 변수가 제거됐으므로 정리 대상으로 보이나 확정되지 않았다.
- 문서는 카드 안내 댓글을 게시하지 않는다고 하나 코드에 관련 함수가 남아 있다. 문서가 앞서간 것인지 확인이 필요하다.
- 기존 PR에 게시된 `<!-- sero-pr-cards -->` 댓글을 정리할지 알 수 없다.
- 새 동작은 main 병합 후 테스트 PR #4에서 확인한다고 했으나 결과는 입력에 없다.

## 확인 필요 <!-- questions -->

- 이 문서는 더 이상 갱신되지 않습니다: 재구성에서 빠짐(다른 문서로 합쳐짐)
