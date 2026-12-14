# OpenAI API 기반 PR 자동 리뷰

Copilot은 사용하지 않습니다. GitHub Actions가 OpenAI Responses API를 호출하고 한국어 리뷰 댓글을 남깁니다. 코드를 읽는 리뷰이며 PR 코드를 실행하지 않습니다.

## 리뷰에 실제로 전달하는 내용

1. docs/PROJECT_SPEC.md 전체: 목표·MVP·구조·공통 규약·미합의 항목.
2. 리뷰 실행마다 Project #4의 최신 목록·상태·담당자를 조회합니다. 모든 작업의 제목을 제공하고, 본문은 PR 제목·브랜치·본문에 적힌 카드 번호 및 연결한 이슈만 제공합니다. 번호 없는 후속 이슈도 연결 번호로 선택하며 PR 항목은 제외합니다. 전체 작업 수는 수집된 목록 수이며 전체 본문을 읽었다는 의미가 아닙니다.
3. PR 제목·본문·전체 변경 파일 목록·GitHub가 제공하는 diff.
4. PR 저장소의 변경 파일을 우선 읽고, 명시된 import·파일 참조·문서 링크·대응 테스트를 따라 관련 파일만 선택합니다. 소스는 PR head SHA에 고정합니다. 다른 저장소 전체는 스캔하지 않으며, 제공하지 않은 서비스 간 동작은 미확인으로 표시합니다.

변경 코드와 근거 카드 번호를 연결한 문제·수정 제안, 합의 필요 항목, 검토 한계를 출력합니다. 모든 백로그 미구현을 현재 PR의 결함으로 판단하지 않습니다. 테스트·배포를 실제로 실행하지 않습니다.

리뷰 절차는 `.github/skills/sero-code-review/SKILL.md`에서 편집합니다. API 호출이 이 스킬을 instructions에 포함하므로 실제 GitHub 리뷰에 적용됩니다. 지적에는 재현 조건·기대/현재 결과·원본 근거·최소 교체 코드·회귀 테스트 제안을 요구합니다. 수정 코드의 원본 매칭·변경 구간 연결·Python 문법을 확인하되 실제 회귀 테스트는 실행하지 않습니다. 검증 실패한 수정 코드는 게시하지 않고 확인 필요 이유를 표시합니다. [선택한 절차와 한계](../review-method/)를 참고하세요.

이미지·바이너리·lock 파일·실제 .env·키 파일·ground_truth 디렉터리 등은 제외하고 목록을 전달합니다. 변경된 텍스트 파일은 개수 제한 없이 모두 포함합니다. 추가 참고 파일(import·대응 테스트 등)은 별도로 최대 20개를 읽고 제외 목록·개수를 명시합니다. 변경 파일과 비교용 이전 본문에는 임의의 파일 크기 제한을 두지 않습니다. 추가 참고 파일에만 60KB 제한을 적용하고 제외 범위를 표시합니다. 리뷰 전체 입력에 임의의 90KB·3만 토큰 제한을 두지 않습니다. 관련 범위의 입력을 한 번의 모델 호출로 전달합니다. 모델의 실제 context 한도보다 큰 요청도 자동 잘림 없이 실패합니다.

## 최초 활성화 순서

1. 이 저장소의 명세·tools·workflow·tests를 GitHub에 올린다. 로컬 파일만으로 GitHub Actions가 실행되지는 않는다.
2. sero-agent의 Settings → Secrets and variables → Actions에서 다음을 설정한다. 현재 협업 워크플로는 sero-agent에만 적용한다.

| 종류 | 이름 | 값 |
|---|---|---|
| Secret | OPENAI_API_KEY | OpenAI API 프로젝트의 API 키. 채팅·코드·PR 본문에 넣지 않는다 |
| Secret | REPO_CONTEXT_TOKEN | 위 3개 비공개 저장소의 Contents 읽기를 허용한 fine-grained PAT 또는 GitHub App token. 조직 승인이 필요하면 승인도 필요 |
| Variable | OPENAI_REVIEW_MODEL | 계정이 접근 가능한, Responses API JSON Schema 출력을 지원하는 모델 ID |

리뷰 실행 시작 시 GitHub API에서 최신 main의 40자리 SHA를 조회해 명세·스크립트를 해당 커밋으로 고정합니다. PR 생성 당시의 base SHA나 SERO_SPEC_SHA 변수는 사용하지 않습니다. 조회 실패 시 이전 버전으로 대체하지 않고 실패합니다. 다른 저장소는 참고 코드로만 읽으며 변경하지 않습니다. 비공개 참고 저장소 조회에는 REPO_CONTEXT_TOKEN의 Contents 읽기 권한이 필요합니다. 권한 없는 저장소를 몰래 생략하고 전체 프로젝트를 검토했다고 표시하지 않습니다.

3. sero-agent에 ai-review 라벨을 만든다. 주문·결제 저장소에는 워크플로·CI·Secret을 추가하지 않는다.
4. 같은 저장소 내 작업 브랜치에서 PR을 만든다. 관련 카드 번호, 이번 구현 범위, 검증 결과를 적는다.
5. Actions의 SERO AI Review 실행 결과와 PR 댓글을 확인한다. API 인증·모델 권한·컨텍스트 읽기 문제는 실행 실패로 표시된다.

ChatGPT 구독 로그인으로 호출하는 방식이 아니라 별도의 OpenAI API 키를 사용하는 방식입니다. API 호출은 API 계정 사용량에 반영됩니다. 여기서는 계정 권한·모델·과금을 임의로 설정하지 않았습니다.

## 최초 자동 리뷰와 재요청

- 일반 PR 생성 또는 최초 Draft → Ready 전환에 자동 리뷰를 한 번 실행한다. 기존 봇 리뷰 댓글이나 실행 기록이 있으면 자동으로 다시 호출하지 않는다.
- 커밋 추가·재오픈·설명 수정은 재요청 라벨이 없으면 리뷰를 생략한다. 유료 API는 호출하지 않는다.
- 재리뷰·실패 후 재시도는 PR 오른쪽 Labels에서 `ai-review`를 추가한다. 요청 접수 시 라벨이 자동 제거되므로 다음 요청에는 다시 추가한다. Actions의 기존 실행 Re-run은 라벨 요청을 대체하지 않는다.
- 최초 실행도 API 호출 전에 기록한다. 실패·취소·검토 중 커밋 변경 후 재요청은 라벨로 한다.
- 저장소·PR별 concurrency로 직렬화한다. GitHub가 대기 실행을 합치므로 빠르게 반복한 요청은 합쳐질 수 있다.
- Draft·fork PR은 실행하지 않는다. PR 코드를 checkout하거나 실행하지 않는다.
- 고정된 중앙 명세·리뷰 코드를 사용한다. 모델은 도구 호출·GitHub 쓰기 권한을 갖지 않는다. Python 코드가 리뷰 댓글을 작성하고 요청 라벨만 제거한다.
- API는 리뷰당 한 번 호출하고 그 JSON 결과를 나눠 표시한다. Conversation에는 `구현 요약`과 `코드 수정 제안`, Files changed에는 문제별 코드 줄 댓글을 제공한다.
- 리뷰는 `COMMENT`만 사용한다. 검증된 전체 줄 교체에만 GitHub `suggestion`을 제공하고 적용은 개발자가 선택한다.
- 위치가 불명확하거나 GitHub가 인라인 위치를 거부하면 Conversation의 ‘위치 확인 필요’에 코드 블록으로 남긴다. 이를 위해 API를 재호출하지 않는다.
- 일반 텍스트의 Markdown·HTML·링크·멘션은 무력화한다. 코드 블록은 별도 처리한다.
- 요약은 최신 결과로 갱신하고 이전 코드 줄 댓글은 검토 커밋에 연결된 이력으로 유지한다. 리뷰 중 head가 바뀌면 오래된 결과를 현재 결과로 표시하지 않는다.
- AI는 코드 수정·테스트 실행·승인·병합·배포·운영 조치를 하지 않는다.

## 카드와 실제 이슈 연결

권장 브랜치는 `feat/A-1-order-api`, `fix/E-7-approved-action`이다. 관련 카드는 PR 본문에 기록한다. 별도의 관련 카드 안내 댓글은 게시하지 않는다. 협업 설정·문서 PR은 `관련 카드: 없음`을 적는다.

실제 작업 이슈가 있다면 `Closes #12`, `관련 이슈: #12` 또는 현재 저장소 이슈 URL을 적는다. 여러 이슈를 닫으려면 각각 `Closes #12`, `Closes #13`처럼 적는다. 이슈 자동 종료는 GitHub 기능이며 이 봇이 이슈를 닫지는 않는다.

초안 카드는 이슈 번호가 없다. 구현을 시작할 때 저장소 이슈로 전환하고 카드 동기화를 하면 URL도 인덱스에 반영된다. PR 본문의 카드 번호와 GitHub Development의 종료 관계는 서로 다르다. 테스트 PR #4에는 제품 완료를 뜻하는 `Closes`를 붙이지 않는다.

## CI

모든 PR에서 기존 unittest를 실행하고 push 검사는 main에 한정한다. CI와 AI 리뷰는 별개다. 사람 승인 필수 조건·브랜치 보호 규칙은 추가하지 않는다.

## 명세 유지와 카드 동기화

GitHub 카드가 바뀌면 `python3 tools/sync_kanban.py`를 실행합니다. 전체 문서·카드별 파일·인덱스를 함께 갱신합니다. 변경을 검토해 게시하고 다른 저장소의 SERO_SPEC_SHA도 새 커밋으로 갱신합니다.

리뷰는 실행마다 Project #4를 다시 조회합니다. 저장소의 카드 문서는 별도 명세 스냅샷이며 리뷰 입력을 대체하지 않습니다. 전체 페이지를 받지 못하거나 Project 읽기가 실패하면 OpenAI 호출 전에 중단하고 실패 댓글을 남깁니다. 오래된 71개로 대체하지 않습니다.

`PROJECT_READ_TOKEN` 저장소 Secret에 team-sero 조직의 Projects 읽기 권한을 가진 토큰을 등록하세요. 미등록 시 `REPO_CONTEXT_TOKEN`을 사용하지만 이 토큰에도 조직 Projects 읽기 권한이 필요합니다. 기본 GITHUB_TOKEN의 저장소 권한만으로 비공개 조직 Project를 읽을 수 있다고 가정하지 않습니다. `gh` CLI가 있는 GitHub-hosted Ubuntu 러너에서 실행합니다. 토큰 값은 문서·댓글·로그에 남기지 않습니다.

리뷰 범위는 실제 변경으로 생긴 오류·동작 손상·명시적 요구사항 위반입니다. 요청하지 않은 기능 확장과 근거 없는 추가 이벤트 지원 제안, 문자열 일치만 확인하는 회귀 테스트 제안은 제외합니다.

목표·공통 구조가 바뀌면 docs/PROJECT_SPEC.md도 함께 검토합니다. 충돌하는 기술 선택이나 승인 정책은 그 문서의 미합의 항목을 해결하고 관련 카드도 함께 갱신합니다.

## 공식 자료

- [OpenAI Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses)
- [GitHub Actions 이벤트](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request_target)
- [GitHub API PR 파일](https://docs.github.com/en/rest/pulls/pulls#list-pull-requests-files)

새 동작은 변경을 main에 병합한 뒤부터 적용됩니다. 테스트 PR #4에 ai-review 라벨을 붙여 요약·코드 줄 댓글·재요청을 확인하며, 테스트 PR은 병합하지 않습니다.

사람이 사용하는 런북은 명령·쿼리·분기·필수 입력·실행 순서를 검토합니다. 자동 실행기를 구현하지 않는 PR에 승인 저장소·원자적 변경·잠금 설계를 요구하지 않습니다. 실제 자동 실행기의 승인 우회와 동시성 문제는 계속 검토합니다. 근거 없는 설계 질문을 만들거나 needs_context를 결함 근거로 사용하지 않습니다.

## 응답 미완료 진단

`gpt-6-luna` 요청에는 `reasoning.effort=low`를 명시합니다. 출력 상한은 기존 8,000토큰을 유지하고 자동 재시도는 하지 않습니다. 응답 상태, 알려진 미완료 사유, 입력·출력·추론 토큰 수만 로그에 표시하며 모델 본문·부분 JSON·오류 본문은 기록하지 않습니다. 누락된 사용량은 unknown으로 표시합니다.

`status=incomplete`만으로 출력 한도 문제라고 단정하지 않습니다. `incomplete_details.reason=max_output_tokens`이면 출력·추론 토큰 상한에 걸린 경우이며, `content_filter` 등 다른 이유와 구분합니다. 불완전한 JSON을 완성하거나 부분 리뷰를 정상 결과로 게시하지 않습니다. 이 경우에도 입력·추론 사용 비용이 발생할 수 있습니다.

공식 근거: [추론 토큰과 응답 미완료](https://developers.openai.com/api/docs/guides/reasoning), [GPT-6 Luna 추론 강도](https://developers.openai.com/api/docs/models/gpt-6-luna). 최신 실행이 실패한 원인은 새 진단 로그를 확인해야 확정할 수 있습니다.
