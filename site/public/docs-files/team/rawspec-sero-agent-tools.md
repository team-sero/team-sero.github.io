
## 현재 스펙 <!-- spec -->

# tools

## ai_review.py
(Project 조회, `request_mode`, 상태 기록, 환경변수·이벤트 처리, 렌더링·게시·카드 안내·이슈 연결은 이 변경에서 바뀌지 않음. 아래는 바뀐 부분.)

- 상수: `MAX_RELATED_FILES = 20`, `MAX_RELATED_FILE_BYTES = 60_000`. 이전의 `MAX_CONTEXT`·`MAX_FILE`·`MAX_FILES` 는 없다.
- `INSTRUCTIONS`:
  - 입력을 '전체 작업 제목 목록, 관련 카드 본문, 공통 명세, 선택된 저장소 코드'로 설명한다.
  - 변경 산출물의 책임부터 구분하도록 한다. 수동 런북에 승인 바인딩·원자적 실행·잠금 설계를 요구하지 않는다.
  - 런북은 명령·대상·쿼리·분기·필수 입력·실행 순서의 구체적 오류를 본다. 이미 명시된 사람의 승인·중단 절차를 자동 검사 코드가 없다는 이유로 결함화하지 않는다.
  - 실행기 구현은 승인·자격 증명 분리·중복 실행을, 관측 코드는 근거 출처·복구 판정을 확인한다.
  - 관련 없는 아키텍처 질문을 합의 필요로 추가하지 않는다. 요구 위반 근거가 없으면 지적을 만들지 않는다.
- `scope_spec(spec, pr)`:
  - PR 제목·head ref·본문(HTML 주석 제외)에서 카드 번호 `[A-G]-N` 과 연결 이슈(`Closes`·`Fixes`·`Resolves`·`관련 이슈:` 뒤의 `#번호`)를 찾는다.
  - `all_cards` 의 모든 항목은 `content` 를 뺀 제목·상태·담당자 등으로 유지한다. 일치하는 카드에만 `content` 를 넣는다.
  - 결과에 `selected_card_ids` 와 `scope_note` 를 더한다. 원본 `spec` 은 바꾸지 않는다.
- `related_paths(path, source, available)`: 마크다운 링크, Python import(`ast`), 소스 안의 파일 경로 문자열, 대응 테스트(`test_<stem>`, `<stem>_test`, `<stem>.test`, `<stem>.spec`)로 관련 파일을 찾는다. 코드를 실행하지 않는다.
- `repository_context(gh, repo, sha, paths=None, patches=None)`:
  - 변경 텍스트 파일(seeds)은 개수·크기 제한 없이 모두 읽는다. 읽은 파일에서 관련 파일을 큐에 넣는다.
  - 관련 파일은 최대 20개, 파일당 60KB 이하만 읽는다. 초과분은 `omitted_related_files`(최대 100개)와 `omitted_related_count` 에 기록한다.
  - 변경 파일이 UTF-8 로 읽히지 않으면 `ValueError`. 참고 파일은 제외 목록에 넣는다.
  - 마크다운 변경 파일은 patch 가 있으면 patch 안의 링크만 따른다.
  - `docs/cards/` 와 `SERO_Kanban_71_Cards.md` 는 변경 파일이 아닌 한 참고 대상에서 뺀다.
  - 반환: `repository`, `sha`, `files`, `excluded_files`, `omitted_related_files`, `omitted_related_count`.
- `collect_review`:
  - `docs/repositories.json` 을 읽지 않고 PR 저장소 하나만 조회한다. 다른 저장소는 스캔하지 않는다.
  - `scope_spec(load_current_project(...), pr)` 로 명세를 구성한다.
  - 이전(base) 본문은 `encoding` 이 `base64` 가 아니면 `Base source unavailable: <path>` 를 `review_limits` 에 남기고 건너뛴다. 크기 제한은 없다.
  - `review_limits` 에 소스 범위, 관련 파일 제외, 다른 저장소 미스캔, 카드 본문 제한을 남긴다. 모델 결과의 `review_limits` 에 합쳐 중복을 제거한다.
- `response_payload(model, context)`: 입력 크기 검사·축약이 없다(`truncation="disabled"`, `max_output_tokens=8000`). `model == 'gpt-6-luna'` 일 때만 `reasoning={'effort': 'low'}` 를 넣는다. 입력 JSON 은 `ensure_ascii=False` 와 압축 구분자를 쓴다.
- `response_diagnostics(response)`: `status`, `reason`, `input_tokens`, `output_tokens`, `reasoning_tokens`, `max_output_tokens` 를 `key=value` 로 쉼표로 이어 반환한다.
  - 알려진 status(`completed`·`incomplete`·`failed`·`cancelled`·`queued`·`in_progress`)가 아니면 `unknown`.
  - 알려진 reason(`max_output_tokens`·`content_filter`·`max_messages`·`steered`)이 아니면 `unrecognized`, 없으면 `not_provided`.
  - 토큰 값은 0 이상의 정수만 쓰고 아니면 `unknown`. 모델 본문·오류는 쓰지 않는다.
- `extract_review`: status 가 `completed` 가 아니면 `OpenAI response incomplete: <진단>; no partial review posted; no automatic retry` 로 `ValueError`.
- `collect_review` 는 OpenAI 응답 직후 `OpenAI response: <진단>` 을 출력한다.

## 변경 이력 <!-- changelog -->

- 2026-10-27 · [push d7547ea..44d271c](https://github.com/team-sero/sero-agent/commit/44d271c78d3d467e089d1b5266a7dcf3ed623f00) `44d271c78d3d` — ai_review.py 의 컨텍스트 수집·페이로드·진단과 INSTRUCTIONS 를 바꿨다. 변경 범위는 변경 파일과 직접 의존으로 좁혔다. (결정 배경: `raw/sero-agent/pushes/d7547ea-44d271c`)
- 2026-10-22 · [PR #35](https://github.com/team-sero/sero-agent/pull/35) `1d5c4327dc6f` — load_current_project 실패 메시지가 gh 종료 코드와 정제한 stderr를 포함하도록 변경 (결정 배경: `raw/sero-agent/prs/35`)
- 2026-10-22 · [PR #34](https://github.com/team-sero/sero-agent/pull/34) `1b8d5c76cac2` — ai_review.py에 load_current_project와 spec_caption을 추가했다. collect_review는 Project #4 실시간 조회 결과를 쓰고, 댓글에 조회 시각과 작업 항목 수를 표시한다. INSTRUCTIONS에 확장 제안 제외 규칙을 한 줄 추가했다. (결정 배경: `raw/sero-agent/prs/34`)
- 2026-10-12 · [push 3a21513..2a6a0ab](https://github.com/team-sero/sero-agent/commit/2a6a0abe319714fdfcb5a1d29bafdaa9cf918ff8) `2a6a0abe3197` — ai_review.py: 코드 근거 펜스를 별도 줄로 분리. findings가 없으면 수정안 존재 문구를 빼도록 review_delivery·review_overview 수정 (결정 배경: `raw/sero-agent/pushes/3a21513-2a6a0ab`)
- 2026-10-12 · [PR #7](https://github.com/team-sero/sero-agent/pull/7) `db1e0aa1701e` — ai_review.py를 재구성했다. 최초 자동 리뷰와 `ai-review` 라벨 재요청을 분리했다. 상태 댓글, 카드·이슈 안내, 코드 줄 댓글·suggestion 게시, `safe_text` 렌더링, 스키마의 `implementation_summary`를 추가했다. `run()`을 sero-agent 전용으로 바꿨다. (결정 배경: `raw/sero-agent/prs/7`)
- 2026-10-12 · [PR #6](https://github.com/team-sero/sero-agent/pull/6) `f17e9d86c37c` — `ai_review.py`: 스킬을 instructions에 연결, 스키마에 `confidence`·`evidence`·`reproduction`·`fix` 추가, findings 상한 12→6, 수정 코드 검증(`checked_fix`)과 `base_changed_files` 수집 추가. `sync_kanban.py`는 변경 없음. (결정 배경: `raw/sero-agent/prs/6`)
- 2026-10-12 · [PR #3](https://github.com/team-sero/sero-agent/pull/3) `9d456d801ba9` — ai_review.py(OpenAI 리뷰 생성·게시)와 sync_kanban.py(칸반 동기화) 신규. (결정 배경: `raw/sero-agent/prs/3`)
- 2026-10-12 · [PR #8](https://github.com/team-sero/sero-agent/pull/8) `601103c5e634` — 대표 리뷰 본문 생성 함수 `review_overview(review, inline)` 추가. `run()`에서 `card_guidance`/`issue_cards` 호출과 `CARD_MARKER` 댓글 upsert 제거. 요청이 없을 때 로그를 'Skipped: no OpenAI call requested'로 변경. (결정 배경: `raw/sero-agent/prs/8`)
