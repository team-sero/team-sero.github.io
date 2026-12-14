
## 본문 <!-- body -->

## 무엇을 하나

이 영역은 PR 에 AI 코드 리뷰를 붙이고, 팀 지식에는 사람·AI 가 사후 리뷰를 덧붙이게 하는 체계다. 팀 합의로 AI 리뷰 자동화는 `review`(리뷰·피드백) 카테고리가 맡는다. GitHub GPT 리뷰는 code 계층 피드백이다. sero-pm 의 raw·knowledge·일지에는 사람과 AI 누구나 리뷰를 덧붙일 수 있다(덧붙이기만, 수정 아님). 팀 지식은 PR 승인 대기 없이 main 에 바로 반영하고, 품질은 lint 와 사후 리뷰로 본다. 코드 쪽 리뷰는 워크플로가 신뢰할 수 있는 main 의 리뷰어를 실행하고, 도구가 입력을 모아 모델을 한 번 호출하며, 결과를 댓글로 게시하는 구조다.

| 구성 요소 | 역할 | 저장소·식별자 |
|---|---|---|
| 리뷰 워크플로 | PR 이벤트에서 최신 main SHA 를 조회해 리뷰어를 checkout 하고 실행한다 | `.github/workflows/ai-review.yml` |
| 리뷰 도구 | 입력 수집, 모델 호출, 댓글·코드 줄 수정 제안 게시 | `tools/ai_review.py` |
| 리뷰 스킬 | 모델 instructions 에 포함되는 검토 절차·책임 범위 | `.github/skills/sero-code-review/SKILL.md` |
| 설정 문서 | 입력 범위·한도·진단 규칙 | `docs/AI_REVIEW_SETUP.md`, `docs/REVIEW_METHOD.md` |
| Project 조회 | 리뷰마다 Project #4 의 카드 목록을 실시간 조회 | `load_current_project`, `PROJECT_READ_TOKEN` |
| CI | 리뷰어 단위 테스트 실행 | `.github/workflows/spec-check.yml` |
| 변경 알림 | 변경 시 sero-pm 에 신호 전송 | `.github/workflows/notify-sero-pm.yml`, `repo-changed` |
| 시험 | 범위·진단·협업·Project 조회 검증 | `tests/test_review.py`, `tests/test_review_scope.py`, `tests/test_response_diagnostics.py`, `tests/test_live_project.py`, `tests/test_collaboration.py`, `tests/test_review_source.py`, `tests/test_review_fixes.py` |

## 흐름

리뷰는 PR 이벤트에서 시작해 댓글 게시로 끝난다. 각 단계는 오래된 리뷰어나 오래된 카드로 몰래 리뷰하지 않도록 짜여 있다. 최초 자동 리뷰는 한 번만 돈다. 재리뷰는 `ai-review` 라벨로 요청한다.

1. `pull_request_target` 이벤트가 `ai-review.yml` 을 시작한다. Draft 와 fork 는 제외된다. 신뢰 경계를 지키기 위해서다.
2. `Resolve trusted review source` 단계가 `github.token` 으로 최신 main SHA 를 조회한다. 오래된 base 나 낡은 변수로 옛 리뷰어가 돌지 않게 하려는 것이다.
3. 그 SHA 의 `team-sero/sero-agent` 를 checkout 한다. PR 코드는 checkout 하지 않는다. PR 안의 코드가 실행되지 않게 하려는 것이다.
4. `python3 tools/ai_review.py` 가 Project #4 를 조회한다. 저장소 스냅샷 대신 최신 카드를 읽기 위해서다.
5. `scope_spec` 이 카드 제목은 전부, 본문은 PR 관련 카드·연결 이슈만 고른다. 입력을 좁히기 위해서다.
6. `repository_context` 가 변경 파일과 직접 의존 파일만 PR head SHA 기준으로 읽는다. 다른 저장소는 스캔하지 않는다.
7. `response_payload` 로 OpenAI 를 한 번 호출하고 `OpenAI response: <진단>` 을 로그에 남긴다. 실패 원인을 추적하기 위해서다.
8. 결과를 대표 댓글(`review_overview`)과 코드 줄 수정 제안으로 게시한다. 리뷰 방식은 `COMMENT` 만 쓴다.

| 경우 | 결과 | 이유 |
|---|---|---|
| Project #4 조회 실패 | OpenAI 호출 전에 중단한다. 실패 메시지에 `gh` 종료 코드와 정제한 stderr 를 표시한다 | 오래된 카드로 몰래 리뷰하지 않고, 원인을 가리지 않기 위해서다 |
| 최신 main SHA 조회 실패 | 이전 버전으로 대체하지 않고 실패한다 | 낡은 리뷰어를 막기 위해서다 |
| 응답 `status` 가 `completed` 아님 | `OpenAI response incomplete: <진단>; no partial review posted; no automatic retry` 로 실패한다 | 부분 리뷰 게시와 재과금을 막기 위해서다 |
| 리뷰 요청 없는 이벤트 | GitHub 쓰기 없이 종료한다. 로그는 `Skipped: no OpenAI call requested` | 자동 재호출로 인한 과금을 막기 위해서다 |
| 입력이 모델 context 한도 초과 | 자동 잘림 없이 실패한다 | 임의 입력 제한을 두지 않기로 했기 때문이다 |

## 규칙·한도

한도는 변경 파일에는 걸지 않고 참고 파일에만 건다. 정확히 읽어야 하는 변경 내용은 빠뜨리지 않고, 부수적인 참고 범위만 제한한다. 전체 입력에는 임의의 바이트·토큰 상한을 두지 않는다.

### 입력 범위

| 항목 | 값 | 이유·근거 |
|---|---|---|
| 변경 텍스트 파일 | 개수·크기 제한 없음 | 큰 변경 파일과 비교용 이전(base) 본문도 받는다 |
| 참고 파일(import·링크·대응 테스트) | 최대 `MAX_RELATED_FILES = 20` 개, 파일당 `MAX_RELATED_FILE_BYTES = 60_000` (⚠확인 필요) | 초과분은 `omitted_related_files`(최대 100개)·`omitted_related_count` 에 기록한다. 상한 근거는 raw 에 없다 |
| 전체 입력 | 임의 상한 없음(90KB·3만 토큰 제한은 폐기) | 모델 실제 context 한도를 넘으면 실패한다 |
| 카드 | 제목 전체, 본문은 PR 관련 카드·연결 이슈만 | PR 항목은 제외하고, 번호 없는 후속 이슈·초안은 포함한다 |
| 연결 이슈 표기 | `Closes`·`Fixes`·`Resolves`·`관련 이슈:` 뒤의 `#번호` | `scope_spec` 이 인식하는 표기 (⚠확인 필요) |
| 저장소 | PR 저장소 하나 | 다른 저장소는 스캔하지 않고, 제공하지 않은 동작은 미확인으로 표시한다 |
| 제외 | 이미지·바이너리·lock·실제 `.env`·키 파일·`ground_truth` | 목록만 전달한다 |

### 모델 호출·진단

| 항목 | 값 | 이유·근거 |
|---|---|---|
| 호출 횟수 | 리뷰당 1회 | 구현 요약과 수정 제안은 한 JSON 을 나눠 표시한다 |
| 출력 상한 | `max_output_tokens=8000`, `truncation="disabled"` | 자동 잘림을 쓰지 않는다 |
| `reasoning` | `gpt-6-luna` 에만 `{'effort': 'low'}` (⚠확인 필요) | 다른 모델에 넣지 않는 기준은 raw 에 없다 |
| 진단 로그 | 상태·사유·입력·출력·추론 토큰 수만 | 본문·부분 JSON·오류 본문은 기록하지 않는다 |
| 알 수 없는 값 | `status=unknown`, `reason=unrecognized`, 누락은 `not_provided` | 원문을 그대로 쓰지 않는다 |
| 출력 한도 판단 | `incomplete_details.reason=max_output_tokens` 일 때만 | `status=incomplete` 만으로 단정하지 않는다 |
| 재시도 | 없음 | 비용 반복을 막는다 |

### 리뷰 지침(스킬)

| 항목 | 값 | 이유·근거 |
|---|---|---|
| findings | 최대 6개, `confidence` 는 `high` 만 | 근거가 부족하면 `unresolved_questions` 로 보낸다 |
| 산출물 구분 | 앱 코드·자동 실행기·사람 런북·검증 보고서를 먼저 구분한다 | 사람 런북에 승인 저장소·바인딩·원자적 실행·잠금 설계를 요구하지 않는다 |
| 실행기 코드 | 승인 우회·경쟁 조건은 계속 검토한다 | 실제 실행 경로의 결함이기 때문이다 |
| 제외 | 확장 제안, 문자열 존재만 검사하는 테스트 제안 | 요청하지 않은 기능을 결함으로 만들지 않는다 |
| 격리 예제 | 관련 카드가 없으면 명시된 동작과 실제 호출 범위로만 검토한다 | 오탐을 막는다 |
| 수정 코드 | 원본 유일 일치·diff 변경 구간 연결·Python 문법 검사를 통과해야 게시한다 | 실패하면 숨기고 '수정 확인 필요' 를 표시한다. 의미 정확성은 보장하지 않는다 |
| 회귀 테스트 | 제안으로만 표시한다. PR 코드·모델 코드를 실행하지 않는다 | 안전을 위해서다 |
| 게시 | `suggestion` 은 검증된 전체 줄 교체에만 쓴다. findings 가 없으면 수정안이 있다고 말하지 않는다 | 자동 승인·병합은 하지 않는다 |

### 워크플로

| 항목 | 값 | 이유·근거 |
|---|---|---|
| `ai-review.yml` 트리거 | `opened`, `synchronize`, `reopened`, `ready_for_review`, `edited`, `labeled` | 최초 자동 리뷰는 `opened`·`ready_for_review` 만 처리하고, 나머지는 `ai-review` 라벨이 있을 때 실행한다 |
| 권한 | `contents: read`, `pull-requests: write`, `issues: write` | 코드 줄 댓글을 포함한 리뷰 게시에 쓴다 |
| 동시성 | PR 별 그룹, `cancel-in-progress: false` | 실행 중 작업은 유지하고, 대기 작업은 합쳐질 수 있다 |
| 타임아웃 | 15분 (최신 main 조회는 30초) | |
| 토큰 | `PROJECT_READ_TOKEN` 우선, 없으면 `REPO_CONTEXT_TOKEN` | 기본 토큰은 비공개 조직 Project 를 읽는다고 가정할 수 없다 |
| 적용 범위 | `team-sero/sero-agent` 만. `run()` 이 다른 저장소를 거부한다 | 주문·결제 저장소에는 워크플로를 추가하지 않는다 |
| `spec-check.yml` | push 는 `main` 만, `pull_request` 는 모든 PR | `python3 -m unittest discover -s tests -v` 를 실행한다 |
| stderr 정제 | 인증 정보 마스킹, CSI 이스케이프 제거, 공백 정리, 1500자 제한 | 토큰 노출을 막는다. 마스킹은 이름에 TOKEN·SECRET·API_KEY 가 들어가고 길이 8 이상인 환경변수 값이다 (⚠확인 필요) |

## 다른 영역과의 관계

리뷰 영역은 카드 목록(Project #4), 저장소 코드, sero-pm 의 지식 갱신과 맞닿는다. 각 접점은 아래 계약으로 이어진다.

| 영역 | 이어지는 계약(API·이벤트·설정·알럿) | 영향 |
|---|---|---|
| GitHub Project #4 | `gh project item-list 4 --owner team-sero --limit 10000 --format json` 로 조회, `PROJECT_READ_TOKEN` (⚠확인 필요) | 조회 실패 시 리뷰가 중단된다 |
| OpenAI | Responses 단일 호출, `OPENAI_API_KEY`, `OPENAI_REVIEW_MODEL`, `gpt-6-luna` | 호출 한 번에 요약·수정 제안이 모두 나온다 |
| sero-pm | `notify-sero-pm.yml` 이 `repository_dispatch` `event_type=repo-changed` 를 보낸다. `client_payload` 는 `repo`, `event`, `action`, `number`, `sha` | code → raw → knowledge → 영향도 갱신이 시작된다. 토큰이 없으면 건너뛰고 실패해도 성공으로 끝난다 |
| 팀 지식 합의 | `spec_sync: direct`, 문서별 리뷰 상태(리뷰 전·승인·수정 요청·오래됨) | 수정 요청이 쌓이면 lint 에 뜨고, raw 보강 후 ingest 한다 |
| 시험·평가 | `tests/` 아래 리뷰 시험 | 범위·진단·Project 조회·협업 동작을 검증한다 |

## 미합의·확인 필요

- Project #4 조회 결과가 항목 배열인지 `{items, totalCount}` 객체인지 확인이 필요하다. PR #34 본문은 로컬 조회가 성공했다고 했지만 자동 리뷰는 배열이라고 지적했고, 병합 코드는 객체 형식 그대로다. (⚠확인 필요)
- PR #34 본문은 작업 항목을 72개라고 했고 자동 리뷰 댓글은 71개라고 표시했다. 어느 쪽이 맞는지 확인이 필요하다. (⚠확인 필요)
- `PROJECT_READ_TOKEN`·`REPO_CONTEXT_TOKEN` 으로 조직 Projects 를 읽을 수 있는지, `--limit 10000` 이 허용 범위인지 확인하지 않았다. (⚠확인 필요)
- `reasoning.effort=low` 를 `gpt-6-luna` 에만 넣은 기준을 알 수 없다. 최신 실행 실패의 원인(출력 한도 여부)도 새 진단 로그로 확인해야 한다. (⚠확인 필요)
- 참고 파일 상한 20개·60KB 의 근거가 없다. 변경 파일의 40개·60KB 상한이 빠진 점이 `docs/AI_REVIEW_SETUP.md` 4번 항목 서술과 맞는지도 확인이 필요하다. (⚠확인 필요)
- `scope_spec` 은 `Closes`·`Fixes`·`Resolves`·`관련 이슈:` 만 인식한다. 다른 표기 지원 여부는 정해지지 않았다. (⚠확인 필요)
- 모델 일반 텍스트 렌더링은 PR #6 리뷰에서 지적됐다. 이후 PR #7 이 `safe_text` 를 넣었다. 어긋남 때문에 PR #6 시점 지적은 현재 규칙이 아니다.
- `request_mode` 는 `opened`·`ready_for_review` 만 `automatic` 으로 처리한다. 대기 이벤트가 `synchronize` 로 대체되면 자동 리뷰가 누락될 수 있다. 의도적 수용인지, 후속 수정인지 미정이다.
- `cancel-in-progress: false` 의 직접 이유와 `spec-check.yml` push 를 main 으로 한정한 이유는 PR 본문에 없다. 추정은 중복 실행 방지다.
- `labeled` 이벤트는 `ai-review` 외 라벨에서도 워크플로를 시작한다. 이 비용을 허용하는지 정해지지 않았다.
- `pull-requests: write` 가 `pull_request_target` 과 함께 충분히 검토됐는지 확인이 필요하다.
- PR #8 이 카드 안내 댓글을 없앴다. 그런데 `card_guidance`, `issue_cards` 코드와 문서의 '이슈 제목의 카드 번호를 읽어 연결한다' 문구, `SERO_SPEC_SHA` 갱신 문구가 남아 있다. 정리 여부가 불명확하다. 기존 `<!-- sero-pr-cards -->` 댓글의 처리도 미정이다.
- 카드 번호 검증(`card_guidance`, `docs/cards/index.json`)과 Project 조회 중 어느 쪽을 기준으로 할지 PR 에 설명이 없다.
- stderr 정제는 CSI 만 제거한다. OSC 등 다른 제어 문자 제거 후속 조치와 이를 시험하는 테스트가 있는지 확인이 필요하다. (⚠확인 필요)
- `checked_fix` 에서 일치 파일이 없을 때의 예외 처리, `base_changed_files` 도입에 따른 컨텍스트 크기 문제는 확인되지 않았다. 이후 임의 입력 상한은 제거돼 앞의 `MAX_CONTEXT` 질문은 현재 코드에 해당하지 않는다.
- 직접 커밋(`raw/sero-agent/pushes/3a21513-2a6a0ab`, `raw/sero-agent/pushes/d7547ea-44d271c`)은 PR 본문·리뷰 없이 기본 브랜치에 올라왔다. 이 방식이 의도된 것인지 합의가 없다. 결정 배경은 커밋 메시지뿐이다. (⚠확인 필요)
- 첫 커밋 `3a21513ef6da` 는 변경 파일 정보가 없어 내용을 알 수 없다.
- `SKILL.md` 의 '다른 컴포넌트의 미구현 계약을 문서 결함으로 옮기지 않는다' 규칙이 어떤 리뷰 사례에서 나왔는지 알 수 없다. `related_paths` 가 JS import·셸 예제 경로까지 찾는지도 확인하지 못했다. (⚠확인 필요)
- 최신 main 조회 실패를 어떻게 알릴지(재시도·상태 댓글) 계획이 없다.
- 병합 후 테스트 PR #4 에서의 실제 Luna 응답과 새 지침이 적용된 첫 리뷰의 확인 결과가 없다.
- raw 가 서로 어긋난다. `docs/AI_REVIEW_SETUP.md` 는 별도 카드 안내 댓글이 없다고 한다. 그런데 `tools/ai_review.py` spec 은 카드 안내·이슈 연결이 바뀌지 않았다고 적는다. 최근 기준으로 댓글은 게시하지 않는 쪽을 따랐다.
- 90KB 입력 상한은 `raw/sero-agent/pushes/d7547ea-44d271c` 에서 제거돼 현재 규칙이 아니다.

## 확인 필요 <!-- questions -->

- gh project item-list --format json 의 실제 출력은 배열인가 {items, totalCount} 객체인가?
- Project 작업 항목 수는 72개(PR #34 본문)와 71개(자동 리뷰 댓글) 중 어느 쪽이 맞는가?
- PROJECT_READ_TOKEN 또는 REPO_CONTEXT_TOKEN 으로 조직 Projects 를 읽을 수 있고 --limit 10000 이 허용 범위인가?
- reasoning.effort=low 를 gpt-6-luna 에만 넣는 기준은 무엇이고, 최신 실행 실패의 실제 원인은 무엇인가?
- 참고 파일 상한 20개·60KB 의 근거는 무엇이고, 변경 파일 상한 제거가 AI_REVIEW_SETUP.md 4번 항목과 맞는가?
- card_guidance·issue_cards 와 문서의 이슈 연결·SERO_SPEC_SHA 문구를 정리할 계획이 있는가?
- 카드 번호 검증은 Project 조회와 docs/cards/index.json 중 어느 쪽을 기준으로 하는가?
- request_mode 가 대기 이벤트 대체로 자동 리뷰를 누락하는 한계를 수용하는가, 고칠 계획인가?
- cancel-in-progress false·spec-check push 한정·pull-requests write·labeled 이벤트 비용은 충분히 검토됐는가?
- OSC 등 CSI 외 제어 문자 제거와 이를 시험하는 테스트가 있는가?
- PR 없이 올라온 직접 커밋 방식은 의도된 것이며 합의가 있는가?
- 최신 main 조회 실패를 어떻게 알리는가(재시도·상태 댓글)?
