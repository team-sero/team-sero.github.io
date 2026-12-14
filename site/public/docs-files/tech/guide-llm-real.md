# 실제 LLM 연동 검증 (anthropic)

상태: **실검증 완료(2026-10-10)** — `claude-sonnet-5-5`, anthropic SDK 1.13. 분기 초안·추출·D-3 진단문 3경로 실호출 통과, 결과는 devlog phase-23 §5.
구현·모의 테스트(가짜 SDK 클라이언트)는 끝났고, 키가 생기면 아래 한 줄로 검증한다.

## 준비
```bash
.venv/bin/pip install -e '.[dev,llm]'          # anthropic>=0.40
export ANTHROPIC_API_KEY=...                   # 환경변수로만. 파일·로그·커밋에 넣지 않는다
export SERO_LLM_PROVIDER=anthropic             # 모델은 SERO_LLM_MODEL (기본 claude-sonnet-5-5)
```

## 실행
```bash
# 스모크(분기 초안 1 + 추출 3 + D-3 실행 1건, 토큰 한도 8000) — 사람 읽는 리포트, --json/--out 으로 저장
.venv/bin/python scripts/llm_smoke.py
# 선택 pytest (기본 skip)
SERO_TEST_REAL_LLM=1 .venv/bin/python -m pytest -m realllm -s tests/sero/test_llm_real.py
```
키가 없거나 provider 가 offline 이면 스모크는 호출하지 않고 "대기" 를 출력한다(종료 코드 0).

## 동작 계약
- `get_llm(config).complete(system, prompt, *, json_schema=None, max_tokens=None) -> LLMResult(text, json, usage, model, provider)`
- 구조화 출력: `json_schema` 가 있으면 `output_config.format`(json_schema)로 요청하고(API 전송용 스키마는 미지원 제약을 뺀 축소본) 응답 JSON 을 원래 스키마로 jsonschema 검증. 최신 모델은 강제 `tool_choice` 를 400 으로 거부한다(2026-10-10 실검증, devlog phase-23 §5).
  객체가 아닌 스키마는 `{"value": …}` 로 감쌌다 벗긴다. 검증 실패는 오류 내용을 알려 **1회** 재요청, 그래도 실패면
  `LLMResponseError` → 사용처가 강등(검토 항목)·템플릿 폴백으로 처리.
- 재시도: 429/5xx(529 포함)/연결·타임아웃만, 지수 백오프 1·2·4…초(상한 30초), 최대 3회. 4xx(인증 등)는 즉시 실패. SDK 자체 재시도는 끔.
- usage: 재시도·재요청의 입출력 토큰을 합산 → D-3 `token_budget`(`LLMResult.usage.total` 합) 과 연결.
- 키 누락·SDK 미설치: offline 으로 조용히 바꾸지 않고 `LLMConfigError`(설치 안내/환경변수 이름만, 키 값 미노출).
  offline 으로 쓰려면 `llm.provider: offline` 을 명시한다.
- 비신뢰 입력 경계: 분기 초안·추출기는 `<untrusted>…</untrusted>`, D-3 해석은 `{"untrusted": true, ...}` 로 감싸 user 메시지에만 넣고
  system 에는 절대 넣지 않는다. LLM 출력은 사용처 검증(레지스트리 이름·출력 키·조건식 파서·인용 일치·금지 조합)을 다시 거친다.

## 확인할 것 (실호출 후)
1. 3개 사용처가 모두 `ok` 이고 `diagnosis.tokens > 0`, drafter `usage` 가 기록되는지.
2. `accepted` 대비 `remaining`/`review_items`(강등) 비율 — 실제 모델의 스키마·검증 통과율.
3. 모델 ID `claude-sonnet-5-5` 가 계정에서 유효한지(404 면 `SERO_LLM_MODEL` 로 교체), 비용·지연.
4. 결과를 devlog(phase-23)·REVIEW_CHECKLIST L-1 에 갱신.

## claude CLI 공급자 (구독, 2026-10-26)

API 크레딧 없이 에이전트 경로(단일·다중)를 실제 LLM 으로 시험할 때 쓴다. 대량 평가(수백 회)는 구독 한도·약관상 API 공급자(`anthropic`)로 한다.

### 준비
- Claude Code CLI 설치 + 로그인(`claude` 로 한 번 로그인하면 자격 증명이 HOME 아래에 저장된다). 실측 버전 2.1.308.
- `.env` 의 `ANTHROPIC_API_KEY` 는 그대로 둬도 된다 — 공급자가 하위 프로세스 환경에서 뺀다(넘어가면 CLI 가 구독 대신 그 키를 쓴다).

### 실행
```bash
export SERO_LLM_PROVIDER=claude-cli
export SERO_LLM_MODEL=sonnet          # CLI 별칭·모델 ID 그대로 전달
export SERO_LLM_TIMEOUT_S=240         # 호출당 약 6~30초(프롬프트 크기에 따라)
# 선택: 실행 파일 위치 SERO_LLM_CLI_PATH=/home/<user>/.local/bin/claude
```

### 격리 (하위 CLI 가 에이전트처럼 움직이지 않게)
`claude -p --output-format json --model <m> --system-prompt <시스템> [--json-schema <스키마>] --tools "" --strict-mcp-config --setting-sources "" --no-session-persistence`
- 프롬프트는 표준 입력, 실행 폴더는 빈 임시 폴더, 환경은 허용 목록(PATH·HOME·LANG 등)만.
- `--bare` 는 쓰지 않는다 — API 키로만 인증해 구독을 못 읽는다.

### 동작
- 구조화 출력: `--json-schema` → 결과 JSON 의 `structured_output` 을 원래 스키마로 다시 검증. 실패하면 1회 재요청.
- usage: 입력 = input + 캐시 생성 + 캐시 읽기, 출력 = output(주 모델). `LLMResult.model` = 출력 토큰이 가장 많은 모델(CLI 가 내부적으로 haiku 를 함께 쓴다).
- 오류: 종료 코드 ≠ 0·`is_error` → `LLMError`(한도 문구면 안내), 시간 초과 → `LLMTimeoutError`, CLI 없음 → `LLMConfigError`. 출력 속 비밀값 패턴은 가린다.
- `max_tokens` 옵션은 CLI 에 없어 쓰지 않는다. `total_cost_usd` 는 추정치(구독이면 실제 청구 아님)로 `last_cost_usd` 에 누적한다.

### 한계
- 구독 사용량 한도, 느림(다중 에이전트 1건 = LLM 호출 약 10회).
- CLI 버전에 따라 결과 JSON 키가 바뀔 수 있다 — 파싱은 `ClaudeCLIProvider._parse` 한 곳.
