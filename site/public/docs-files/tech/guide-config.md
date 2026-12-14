# 설정·선택 기능(extras)·환경변수 한눈에 보기

> 2차 플랜(Phase 8)에서 흩어져 있던 설정 안내를 한 곳에 모았다. 설치는 [install.md](../guide-install/), 비밀값 규칙은 [install.md §5](../guide-install/#5-설정비밀값-규칙).
> 값의 출처는 코드 `sero/config.py`(`ENV_MAP`·각 `*Config`)와 `sero.yaml`이다. 둘이 다르면 코드가 맞다.

## 1. 우선순위

**코드 overrides > 환경변수 `SERO_*` > `sero.yaml` > 코드 기본값**. 상대경로는 `sero.yaml` 이 있는 디렉터리(또는 `SERO_ROOT`) 기준.
`sero` 명령은 `.env` 를 직접 읽지 않는다(`scripts/*.sh` 만 읽음) — 손으로 부를 때는 `set -a; . ./.env; set +a`.

## 2. 선택 설치(optional extras)

기본 설치(`pip install -e '.[dev]'`)만으로 시뮬레이터 기준 전 기능이 동작하고, 테스트도 키·모델·네트워크 없이 통과한다.
아래 extra 는 **필요할 때만** 추가한다 (`pip install -e '.[dev,llm,embed,otel]'` 처럼 쉼표로 합칠 수 있음).

| extra | 설치 패키지 | 켜는 설정 | 없을 때 동작 | 실검증 상태 | 자세히 |
|---|---|---|---|---|---|
| `dev` | pytest, httpx, ruff | — | (개발·테스트용) | 통과 | [install.md](../guide-install/) |
| `llm` | `anthropic>=0.40` | `llm.provider: anthropic` + `ANTHROPIC_API_KEY` | `LLMConfigError`(조용한 offline 전환 없음) | **완료**(2026-10-10, claude-sonnet-5-5 · anthropic 1.13) | [llm-real.md](../guide-llm-real/) |
| `embed` | `fastembed>=0.3` (ONNX, 모델 약 220MB 내려받기) | `kg.embedding.provider: local` | 경고 후 TF-IDF 폴백, 사유 `fallback_reason` | 실모델 시험은 `SERO_TEST_REAL_EMBED=1`일 때만 | §4 |
| `otel` | opentelemetry api·sdk·exporter-otlp-proto-http `>=1.24` | `telemetry.exporter: console\|otlp` | 스팬 없음(`NoopTracer`, 사유 `sdk_missing`) | **완료**(2026-10-10, 클러스터 Tempo OTLP HTTP) | §3 |

실환경 연동(`env.mode: real`)은 extra 가 없다(표준 라이브러리 urllib 사용). 외부 도구(docker·kind·kubectl·helm)는 [realenv.md](../guide-realenv/) §1.

## 3. OpenTelemetry 스팬 (D-3, extra `otel`)

- 실행기가 `sero.execution` → `sero.node.<kind>` → `sero.tool` 스팬 트리를 만든다. 기본 `exporter: none` 이면 아무것도 하지 않는다.
- 콘솔로 보기: `pip install -e '.[otel]'` 후 `SERO_TELEMETRY_EXPORTER=console .venv/bin/sero run --scenario flag-5xx --mode policy-auto`
- OTLP: `SERO_TELEMETRY_EXPORTER=otlp SERO_TELEMETRY_ENDPOINT=http://<수집기>:4318/v1/traces`. 인증 헤더는 표준 환경변수 `OTEL_EXPORTER_OTLP_HEADERS` 로만.
- 속성은 허용 목록(식별자·이름·코드값·out 키 이름)만, 문자열은 비밀값 패턴을 가리고 200자로 자름. 도구 응답·로그 본문은 넣지 않는다(REVIEW_CHECKLIST T-1).
- 이벤트(B-12)의 `trace.trace_id/span_id` 는 스팬이 켜졌을 때만 기록된다(꺼지면 기존 해시·재생 불변).

## 4. 텍스트 임베딩 (F-2 사례 탐색, extra `embed`)

- 기본 `tfidf`: 외부 의존 없음(1차와 동일). `none`: 임베딩 끄고 BM25 만. `local`: fastembed 다국어 모델(기본 `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`, 384차원).
  `remote`: 주입형 클라이언트 자리만 있음(HTTP 호출 코드 없음).
- `local`/`remote` 가 실패하면 **TF-IDF 로 폴백**하고 결과 `embedding.fallback_reason`(`extra_missing|client_missing|embed_failed: …`)에 기록한다.
- 문서 벡터는 `kg.embedding.cache_dir/vectors`(기본 `data/embeddings`)에 모델명 포함 해시로 캐시, 모델 파일은 `cache_dir/models`(`model_dir` 로 변경).
- 확인: `SERO_EMBEDDING_PROVIDER=local .venv/bin/sero cases --alert KubePodCrashLooping --service cart --json` 의 `embedding` 항목.

## 5. 설정 키·환경변수 표

### 5.1 환경변수가 있는 키 (`ENV_MAP` 전체)

| 환경변수 | `sero.yaml` 키 | 기본 | 의미 |
|---|---|---|---|
| `SERO_ROOT` | (루트 위치) | `sero.yaml` 위치 | 프로젝트 루트 |
| `SERO_STORE_BACKEND` | `store.backend` | `git` | `git` \| `fs` (등록된 백엔드 이름) |
| `SERO_STORE_PATH` | `store.path` | `data/knowledge` | 지식 저장소 |
| `SERO_DB_PATH` | `db.path` | `data/sero.db` | 이벤트·사건·KG SQLite |
| `SERO_LLM_PROVIDER` | `llm.provider` | `offline` | `offline` \| `anthropic` |
| `SERO_LLM_MODEL` | `llm.model` | `claude-sonnet-5-5` | anthropic 일 때 모델 |
| `SERO_CATALOG` · `SERO_SCHEMAS` · `SERO_SCENARIOS` | `catalog` · `schemas` · `scenarios` | `catalog` · `schemas` · `scenarios` | 디렉터리 |
| `SERO_EXECUTOR_MODE` | `executor.default_mode` | `approve` | `suggest` \| `approve` \| `policy-auto` (승인 등급 — 실행 방식 `executor.mode`(direct\|gitops)와 다름) |
| `SERO_CONSISTENCY_BLOCK_APPROVE` | `consistency.block_approve` | `true` | C-10 error 면 C-9 승인 거부 |
| `SERO_TELEMETRY_EXPORTER` | `telemetry.exporter` | `none` | `none` \| `console` \| `otlp` |
| `SERO_TELEMETRY_ENDPOINT` | `telemetry.endpoint` | (빈 값) | OTLP 주소(비면 `OTEL_EXPORTER_OTLP_*`) |
| `SERO_TELEMETRY_SERVICE_NAME` | `telemetry.service_name` | `sero-agent` | 스팬 리소스 이름 |
| `SERO_EMBEDDING_PROVIDER` | `kg.embedding.provider` | `tfidf` | `none` \| `tfidf` \| `local` \| `remote` |
| `SERO_EMBEDDING_MODEL` | `kg.embedding.model` | (local 기본 모델) | 모델 이름 |
| `SERO_EMBEDDING_CACHE_DIR` | `kg.embedding.cache_dir` | `data/embeddings` | 벡터 캐시(+모델) 위치 |
| `SERO_EMBEDDING_MODEL_DIR` | `kg.embedding.model_dir` | (cache_dir/models) | 모델 파일 위치 |
| `SERO_KG_INGEST_SIMILARITY` | `kg.ingest.similarity_threshold` | 0.85 | KG 선별 적재: 이 이상 비슷하고 반영 조건이 없으면 반복(재발 횟수만 갱신). 정규화한 유사도(채울 수 있는 항목만, 0~1)라 `CaseRetriever` 점수와 척도가 다르다 — 잠정값 |
| `SERO_KG_INGEST_NOISE_S` | `kg.ingest.noise_resolve_s` | 300 | KG 선별 적재: 조사 전 이 시간(초) 안에 알럿이 풀리면 노이즈 |
| `SERO_TESTBED_MCP_URL` | `testbed.mcp_url` | (빈 값) | 테스트베드 MCP 주소(변경안 v2, [testbed.md](../guide-testbed/)) |
| `SERO_TESTBED_RUN_STARTED_AT` | `testbed.run_started_at` | (빈 값) | 테스트베드 실행 시작 = 조회 시작 하한 |
| `SERO_TESTBED_ROUTE` | `testbed.route` | `auto` | `auto` \| `cache` \| `agent` |
| `SERO_CONSOLE_URL` | — | 없음 | 승인 알림(Discord)에 넣는 웹 콘솔 주소 — `http://<호스트>:<포트>/console` 로 두면 링크 `…/console/incidents/{id}` 가 상세 화면을 연다(Phase W). 콘솔은 `sero serve` 의 `/console` |
| `SERO_TESTBED_AGENT_MODE` | `testbed.agent_mode` | `single` | `single` \| `multi` \| `severity` — 에이전트 경로의 방식. multi = 수집 3개 → 분석 → 반증 → 결론 합치기(D-3 [P2]). severity = 사건 심각도로 고름(SEV1·2 → multi, SEV3·4·미분류 → single). 기본은 2026-11-25부터 severity였다가 2026-12-03에 single 로 바꿨다(다중 조사는 비교 시험 때만 직접 켠다) |
| `SERO_TESTBED_AGENT_MULTI_MAX_SEV` | `testbed.agent_multi_max_sev` | `2` | `agent_mode=severity` 에서 multi 로 보내는 SEV 번호 상한(이하면 multi) |
| `SERO_TESTBED_AGENT_KEEP_RAW` | `testbed.agent_keep_raw` | `3` | 단일 조사 맥락 관리(C11): 원문(압축본)으로 두는 최근 관측 수. 그 앞 관측은 한 줄 요약(호출 ID 포함)으로 바뀐다. 1 = 2026-12-02까지의 동작 |
| `SERO_TESTBED_AGENT_RICH_SUMMARY` | `testbed.agent_rich_summary` | `true` | 단일 조사 맥락 관리(C11): 한 줄 요약에 라벨(reason 등), 처음과 마지막 값의 시각, 흐름, `read_evidence` 로 다시 꺼낸 내용까지 남긴다. `false` = 2026-12-02까지의 요약. 다중 조사에는 쓰지 않는다 |
| (삭제됨) `testbed.agent_prompt_layout`·`agent_history`·`agent_rules`·`agent_share_evidence`, `SERO_TESTBED_AGENT_PROMPT_LAYOUT`·`SERO_TESTBED_AGENT_HISTORY` | — | — | 루프 엔진 삭제(플랜 26111501 S-A2) 뒤 아무 곳도 읽지 않아 지웠다. 설정은 모르는 키를 거부(extra=forbid)하므로 설정 파일에 남아 있으면 시작이 실패한다(오류 문구에 '삭제된 설정 키'로 이름을 보여 줌) — 그 키를 지울 것. `testbed.agent_engine` 도 같다. 환경변수는 오류 없이 무시된다 |
| `SERO_TESTBED_TOKEN_BUDGET` | `testbed.token_budget` | `150000` | 사건당 LLM 토큰 상한 |
| `SERO_TESTBED_INCIDENT_GROUP_WINDOW_S` | `testbed.incident_group_window_s` | `300` | 사건 묶기(기본 켬) 호출 관계 창(초, 알럿 시작 시각 간격). 0 = 묶기 끔 |
| `SERO_TESTBED_INCIDENT_GROUP_SAME_SERVICE_WINDOW_S` | `testbed.incident_group_same_service_window_s` | `600` | 같은 서비스·다른 알럿 창(초, directional) |
| `SERO_TESTBED_INCIDENT_GROUP_LINK` | `testbed.incident_group_link` | `directional` | `directional` \| `direct` \| `shared` — direct·shared 는 기존 방식(비교용) |
| `SERO_ENV_MODE` | `env.mode` | `sim` | `sim` \| `real` |
| `SERO_ENV_NAMESPACE` | `env.namespace` | `otel-demo` | 어댑터가 허용하는 namespace |
| `SERO_ENV_KUBERNETES_URL` | `env.kubernetes.url` | (빈 값) | K8s API 주소 |
| `SERO_ENV_KUBERNETES_CA_FILE` | `env.kubernetes.ca_file` | (빈 값) | 사설 CA 경로 |
| `SERO_ENV_PROMETHEUS_URL` · `SERO_ENV_LOKI_URL` · `SERO_ENV_TEMPO_URL` · `SERO_ENV_ARGOCD_URL` | `env.<이름>.url` | (빈 값) | 각 백엔드 주소(`user:pass@` 금지) |
| `SERO_ENV_ARGOCD_APP` | `env.gitops.argocd_app` | `{service}` | Argo CD 앱 이름 템플릿 |

### 5.2 비밀값 환경변수 (값은 `.env`/셸에만, 설정 파일에는 *이름*만)

| 환경변수 | 쓰이는 곳 | 비고 |
|---|---|---|
| `ANTHROPIC_API_KEY` | `llm.api_key_env` | anthropic provider 만 |
| `SERO_EMBEDDING_API_KEY` | `kg.embedding.api_key_env` | remote 임베딩 주입형 클라이언트용 |
| `SERO_TESTBED_MCP_TOKEN` | `testbed.token_env` | 테스트베드 MCP 접속 토큰(Bearer) — 김재걸에게 받음 |
| `SERO_WEBHOOK_TOKEN` | (웹훅 수신) | 있으면 `/webhooks/grafana` 가 Bearer 확인 |
| `SERO_ENV_K8S_TOKEN` · `SERO_ENV_PROM_TOKEN` · `SERO_ENV_LOKI_TOKEN` · `SERO_ENV_TEMPO_TOKEN` · `SERO_ENV_ARGOCD_TOKEN` | `env.<이름>.token_env` | `scripts/realenv/50-access.sh` 가 `data/realenv/env.sh`(권한 600)에 씀 |
| `OTEL_EXPORTER_OTLP_HEADERS` | OpenTelemetry 표준 | OTLP 인증 헤더 |

### 5.3 설정 파일 전용 키 (환경변수 없음)

| 키 | 기본 | 의미 |
|---|---|---|
| `llm.api_key_env` · `llm.max_tokens` · `llm.timeout_s` | `ANTHROPIC_API_KEY` · 4096 · 60 | 키 환경변수 이름, 응답 한도, 요청 시간 한도 |
| `executor.mode` | `direct` | 분리 실행기(`scripts/gitops_sync.py run`)의 실행 방식 `direct`(kubectl scale + 변경 이력) \| `gitops`(PR→머지→apply). 실행기 프로세스만 읽음, `--mode` 가 우선. 환경변수 `SERO_EXECUTOR_MODE` 는 이 키가 아니라 `executor.default_mode` 용 |
| `executor.verify_interval_s` · `verify_settle_s` · `transient_retries` | 60 · 1800 · 1 | D-3 복구 관찰 주기·대기 상한·일시 오류 재시도 |
| `executor.report_timeout_s` | `900` | 실행 요청 뒤 실행기 보고가 이 시간(초) 안에 없으면 서버가 사건을 `execution_report_missing`(종결 escalated)으로 정리(W12b). API 서버 백그라운드 점검(`escalation.tick_s` 주기)이 본다 |
| `services.<서비스>.resolve_grace_s` | 비움(알럿 창 × 2) | 원인이 확정됐는데 승인 대기 중 알럿이 해제됐을 때 제안을 유지하는 시간(초, W12b). 키는 정규 서비스 이름(예 `order-api`). 비우면 알럿 창 × 2 — 알럿 창은 어휘집 알럿 값 이름의 기간 표기(`restarts_10m` → 10분), 없으면 10분(기본 유예 20분) |
| `sim.seed` · `sim.warmup_s` | 42 · 1800 | 시뮬레이터 시드·기준선 확보 가상 시간 |
| `viz.workspace` · `speed_ms` · `verify_ms` · `approval_timeout_s` | `data/viz` · 250 · 600 · 600 | 시각화 작업 공간·진행 속도·승인 대기 한도 |
| `viz.url_allow_hosts` · `url_max_bytes` · `url_timeout_s` | 4개 호스트 · 512000 · 10 | URL 업로드 허용 호스트·크기·시간 |
| `viz.block_ambiguous` · `qualify_repeats` | `false` · 2 | 업로드 스킬 활성화 전 D-2 동률 시 차단 여부, sandbox 재시험 반복 |
| `env.timeout_s` · `baseline_window` · `label_selector` · `deployment_name` | 8 · `7d` · `app.kubernetes.io/name={service}` · `{service}` | 실환경 HTTP 시간 한도·기준선 구간·서비스→파드/Deployment 규칙 |
| `env.<이름>.token_env` · `verify_tls` · `ca_file` | `SERO_ENV_*_TOKEN` · `true` · 빈 값 | 토큰 환경변수 *이름*, TLS 검증 |
| `env.flagd.configmap` · `key` | `flagd-config` · `demo.flagd.json` | flag 가 든 ConfigMap |
| `env.gitops.repo` · `base_branch` · `values_path` · `flags_path` · `argocd_app` | 빈 값 · `main` · … | 드라이런 요청안 대상. **`live: true` 는 ConfigError**(실제 쓰기 경로 없음) |
| `env.tool_adapters` | `{}` | 도구별 `sim`\|`real` 덮어쓰기 |

### 5.4 스크립트 전용 변수

`PYTHON`(setup 기준 인터프리터) · `SERO_VENV`(기본 `.venv`) · `SERO_PORT_{PROM,LOKI,TEMPO,ARGO,DEMO}`(`scripts/realenv/60-portforward.sh` 로컬 포트).

## 6. 준비되면 할 일 (실검증 대기 항목)

구현·모의(가짜 SDK·기록 픽스처) 시험은 끝났고, 아래는 **사용자 준비물**이 있어야 확인할 수 있다. 확인 후 결과를 REVIEW_CHECKLIST 해당 항목에 적는다.

| 준비물 | 할 일 (순서대로) | 확인할 것 | 항목 |
|---|---|---|---|
| Anthropic API 키 + `pip install -e '.[dev,llm]'` | `export ANTHROPIC_API_KEY=… SERO_LLM_PROVIDER=anthropic` → `.venv/bin/python scripts/llm_smoke.py` ([llm-real.md](../guide-llm-real/)) | 3개 사용처 ok, 모델 ID 유효, 검증 통과율·비용 | L-1, A-3 — ✅ 완료(2026-10-10) |
| docker(sudo) + kind·kubectl·helm | [realenv.md](../guide-realenv/) §1 설치 → §2 `scripts/realenv/00~60` → `70-verify.sh` → §7 장애 주입 | 실 어댑터 21개 도구 PASS, 불변식 UNKNOWN 아님, 실응답으로 픽스처 보강 | R-1, A-4, A-6, A-7 — ✅ 완료(2026-10-10) |
| OTLP 수집기(Jaeger·Tempo 등) | `pip install -e '.[otel]'` → `SERO_TELEMETRY_EXPORTER=otlp SERO_TELEMETRY_ENDPOINT=…` → `sero run` | 스팬 트리가 수집기에 보임, 이벤트 `trace_id` 와 일치 | T-3, T-4 — ✅ 완료(2026-10-10) |
| (선택) 모델 내려받기 가능한 네트워크 + `pip install -e '.[embed]'` | `SERO_TEST_REAL_EMBED=1 .venv/bin/python -m pytest -m realembed`, `SERO_EMBEDDING_PROVIDER=local sero cases …` | 한국어 문구 검색 품질, `min_text` 재보정 | E-1, E-2, E-4 |
| GitHub Write 권한 | 팀 관리자에게 요청 또는 fork + PR | push 가능 | A-1 |
| 팀 합의 | REVIEW_CHECKLIST §C 의 항목별 담당자 | — | [REVIEW_CHECKLIST.md](../review-checklist/) 상단 요약 |
