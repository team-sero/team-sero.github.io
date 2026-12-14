# 결정 기록

구현은 제안값으로 진행하고, 팀 합의가 필요한 항목은 **미결(팀 합의 필요)** 로 남긴다. 결정되면 상태를 바꾸고 날짜·결정자를 적는다.

## 미결 (팀 합의 필요)

| # | 항목 | 관련 카드 | 현재 구현(제안값) | 합의 상대 |
|---|---|---|---|---|
| D-001 | **Skill 스키마 v1 ↔ 도메인 프로파일 스키마 경계** | C-6, v2 Phase 0 | **결정됨 2026-10-26(사용자, 담당 조윤재 — 김성언에서 변경)**: 스킬 = 조사·조치 절차. 프로파일 = 선언된 실행 상한(`autonomy.max_mode`·`limits` 기본값·정책 적용 범위) — 실행기가 실제 모드 = min(요청, 프로파일 max_mode, 노드 max_autonomy, 조치 레지스트리)로 적용, 알 수 없는 프로파일은 suggest. limits 는 스킬 값 → 없으면 프로파일 기본값. 사람이 사유를 남기면(`mode_override{actor, reason}`) 프로파일 상한만 넘는다. 도메인(조직) 맥락은 손으로 쓰지 않고 KG 조회(`sero kg query service-context`)로 본다. 실행 환경 설정(MCP 서버·도구 범주·조회 규칙)은 다중 환경(SREGym) 때 별도 도입 | 김성언(알림) |
| D-002 | T1 테스트베드: 자체 주문 서비스 vs OTel Demo | A-1~A-7, C-2·C-3 | OTel Demo 계열 서비스 이름(frontend, checkout, cart, payment, recommendation, ad, product-catalog). 어휘집 `catalog/vocab.yaml` 이 별칭(`checkoutservice` 등)을 흡수 | 팀 |
| D-003 | T2 조치 경로 | E-2~E-7 | GitOps PR 템플릿 이름 체계(`pr.*`, `argocd.*`, `notify.*`, `alert.*`), sim 은 같은 이름으로 매핑 | 김재걸 |
| D-004 | T3 실행 모드 | D-3, E-1, E-7 | suggest / approve / policy-auto 3종, 기본 approve, 샌드박스 프로파일은 policy-auto — **2026-10-26: 프로파일 max_mode 상한을 실행기가 적용(default=approve, sandbox=policy-auto)** | 팀·멘토 |
| D-005 | T4 불변식 목록·평가기 담당 | E-9, F-1 | `catalog/invariants.yaml` 8개 초안 + `sero/contracts/invariants.py` 평가기 스텁 | 조윤재·김재걸, 담당 에픽 배정 |
| D-006 | 승인 해시 bind 대상 | E-1, E-7 | 기본 `[action, args_hash, target, tool_chain]`, 선택 `pr_diff_hash`. 해시 = 정렬 JSON sha256 (`docs/formats/telemetry.md`) | 김성언 |
| D-007 | 조치 이벤트 4종 형식 | B-12, E-8 | `schemas/action_event.schema.json` (B-12 Event 모양 + payload 규칙, 거절은 `action.rejected`) | 김성언 |
| D-008 | 진단 출력 = D-5 원인 출력 통일 | D-3, D-5, F-2 | `schemas/diagnosis.schema.json` (cause, evidence_links, counter_evidence, status, source, confidence, branch) | 김성언 |
| D-009 | Signal 어휘집 기준 | B-10, D-2, B-2, B-6~B-9 | 알럿 정규 이름 = kube-prometheus 이름(+ `Sero*` 자체 알럿), 서비스 = OTel Demo 짧은 이름, 메트릭 = kube-state-metrics/cAdvisor/span metrics 이름 | 김성언·김재걸 |
| D-010 | 트레이스 속성 | B-12, D-2, D-3 | **결정됨 2026-10-26(조윤재, 사용자 결정 — B-12 연동 직접 구현)**: `skill_id`·`skill_version`·`node_id` 유지 + 공통 `run_id`·`route`, agent 경로 `agent_role`·`agent_name`·`step`, MCP `tool_call_id`·`mcp_server`, 스팬 `trace_id`·`span_id` (`make_trace`, `docs/formats/telemetry.md` 1-1) | 김성언(알림) |
| D-011 | D-6 경계(act 노드) | D-3, D-6 | act 노드는 템플릿 이름 + 인자 + 승인 해시 대상까지. 영향·위험·되돌리기 설명은 D-6 이 채움 | 김성언 |

## 결정됨 (Phase 2 — C-6 형식, 조윤재)

| # | 결정 | 이유 |
|---|---|---|
| F-001 | 런북 파서는 관대하게 파싱하고 구조 문제는 검증 이슈로 보고(frontmatter YAML 이 깨진 경우만 예외) | 검증기가 여러 문제를 한 번에 보고 |
| F-002 | 런북 JSON Schema 는 파싱 결과(`Runbook.to_dict()`)를 검증. 필수 절은 `sections` 객체의 required 키 | 스키마 위반 경로가 곧 이슈 경로(`sections.checks`) |
| F-003 | 절 암묵 앵커 `section-<키>` 추가(예 `#section-branches`) | decide 노드가 "원인별 분기 절 전체"에서 나왔음을 표현 |
| F-004 | 스킬 `params`(기준값) 추가, 런북 키 라인 `기준값:` | 골드패스 "값은 키로 참조" — 조건식의 임계 숫자를 이름으로 |
| F-005 | 노드 `out` 별칭 매핑(`{mem_trend: trend}`) 허용 | 여러 도구가 같은 출력 키(`trend`, `ratio`)를 가짐 |
| F-006 | 엣지 `ref`(런북 분기 앵커)·`cause`, 노드 `cause`·`summary` 추가 | 진단 출력의 분기·원인 기록, C-10 앵커 매칭 |
| F-007 | 조건식 리터럴에 YAML 식 `true/false/null` 허용 | 계약 4 예시(`deployed_recently == true`) |
| F-008 | 조건식 `None` 값 = UNKNOWN, 0 나누기 = UNKNOWN, 타입 불일치 = 오류(ExprEvalError) | 값 없음과 스킬 결함을 구분 |
| F-009 | `UNKNOWN` 은 진릿값으로 쓰면 TypeError | 3값 결과를 실수로 2값으로 다루는 버그 방지 |
| F-010 | SKILL.md `name` = 스킬 ID 의 `.` → `-` (Agent Skills 이름 규칙) | Agent Skills 스펙 호환 |
| F-011 | 런북 레지스트리 대조(도구·조치·불변식)는 lint, 스킬 레지스트리 대조는 validate | 런북은 사람이 쓰는 문서(작성 규칙), 스킬은 실행 계약 |
| F-012 | 이슈 코드는 안정적인 상수(`sero/formats/issues.py`), 이름 변경 금지 | C-5·C-7·C-10·F 가 코드로 분기 |

## 결정됨 (Phase 7 — C-10 일관성 검사, 조윤재)

| # | 결정 | 이유 |
|---|---|---|
| F-013 | 런북 키 라인만 비교(자연어 해석 없음), 매칭 키 = 노드 `from` 앵커·엣지 `ref`(없으면 대상 노드 `from`) | 결정적·재현 가능, C-6 앵커 규칙 재사용 |
| F-014 | 하향 규칙 R1 `(미확인)` 항목 한 단계 하향(승인 등급 불일치는 제외) · R2 도구 없는 확인 항목 누락은 warning · R3 어느 분기 `다음`에도 없는 조치 누락은 warning · 원인별 세분화 조건은 info | 오픈소스 import 런북처럼 런북 스스로 "미확인·수동"이라 밝힌 항목은 오류가 아니라 사람 검토 대상. 승인 등급은 안전 경계라 하향 금지 |
| F-015 | 일관성 error 가 있으면 C-9 승인 거부(403 `CONSISTENCY_FAILED`), 설정 `consistency.block_approve`(기본 true)로 끔 | 카드 "검사 결과를 검토 기록으로" + 문서와 다른 실행 절차의 활성화 방지 — **팀 합의 필요**(게이트 기본값) |
| F-016 | `source_changed` 해제 = ok 인 재검사(`POST /skills/{id}/{version}/recheck`) 또는 새 버전 활성화로 교체(superseded)될 때. 해제 기록은 `status.json.source_changed_history` | 표시를 지우되 이력은 남김 |
| F-017 | 검토 항목 kind 는 기존 enum 에 매핑(missing_check·missing_branch·hallucination→missing_anchor, action·approval→unmapped_action, missing_verify→missing_section, tool→unregistered_tool, condition→ambiguous_condition), 분류는 `data.category`·코드는 `code` | review_item 스키마 변경 없이 C-7 검토 항목과 합침 |

## 결정됨 (Phase 8 — C-8 런북 신규 생성, 조윤재)

| # | 결정 | 이유 |
|---|---|---|
| F-018 | 출처 표기 `evt:<event-id>` · `doc:<path>#<fragment>` · `skill:<id>@<ver>#<node>` + 근거가 아닌 생성 규칙 `rule:<name>`(원인 불명 → 전달, 승인 등급 기준). rule 만 있는 항목은 "근거 있음"으로 세지 않지만 (미확인)도 아님 | 원인 불명 else 분기·승인 기준은 안전 기본값이라 사람이 채울 대상이 아님 |
| F-019 | 생성 초안은 C-6 검증 오류 1개라도 있거나 근거 묶음에 없는 출처를 인용하면 **거부**(LLM 포함), frontmatter `status: draft`·`origin: generated` 는 덮어써 강제 | 카드 완료 기준 "근거와 미확인 구분", 지어낸 근거 차단 |
| F-020 | 이웃 스킬의 "같은 계열" = 같은 알럿을 다루거나 **대표(첫) 알럿**의 계열이 같은 스킬. 같은 계열 이웃은 절차 전체, 같은 도구 이웃은 확인 항목 서식만 재사용 | sk.deploy-failure 가 KubeContainerWaiting 도 받아 pod-restart 계열 절차 원천으로 잘못 잡히는 것 방지 |
| F-021 | 생성에 쓰는 문서 = 이 Signal 을 다루는 문서만(C-6 런북은 frontmatter alerts 의 알럿·계열, 원문은 파일 이름·제목 토큰 겹침), 최대 2개. 검색 결과 전체는 근거 목록에만 | BM25 상위라도 다른 알럿 런북(예: 5xx 를 언급하는 pod-restart)이 절차를 오염시킴 |
| F-022 | 검토 항목 source 에 `generator` 추가(schemas/review_item.schema.json) | C-8 생성 단계가 남기는 검토 항목 구분 |
| F-023 | 생성 런북 ID `rb.gen-<알럿 kebab>[-<서비스>]`, 스킬 ID 는 C-7 규칙(`sk.gen-…`), 재생성 = 런북 update + 새 MINOR draft 버전 | 사람이 쓴 런북 ID 와 충돌 방지 — **팀 합의 필요**(명명) |

## 결정됨 (Phase 9 — D-2 적용 가능한 스킬 선택, 조윤재)

| # | 결정 | 이유 |
|---|---|---|
| F-024 | context 어휘 확정 = `catalog/context.yaml`(항목 → 읽기 도구 ID 목록 또는 내부 지식원 `provider`). 어휘에 없는 항목·도구 미등록·provider 미연결은 "조회 불가". 기본 프로브는 레지스트리 등록 확인(`RegistryProbe`), 실제 호출 확인은 `ToolRunnerProbe`(설정 선택) | 선택 단계에서 도구를 부르지 않아도 결정적이고, 실환경에선 헬스 확인으로 바꿀 수 있게 — **팀 합의 필요**(D-1·D-8 도구 ID, F-2 recent_cases) |
| F-025 | 순위 점수 = 알럿 1 + 서비스(정확 2 / `*` 1) + 프로파일(명시 1 / 생략·`*` 0) + signals 조건 수. 최고 점수 동률이면 선택하지 않고 AMBIGUOUS | 카드 "더 많은 조건이 맞는 스킬 우선, 동률이면 AMBIGUOUS" — 서비스 한정 스킬이 범용 스킬보다 앞서게 |
| F-026 | 단계 순서 alerts → services → profile → signals → context.required → stale_check, 스킬별 첫 실패 단계가 거절 사유. 선택 실패 사유 코드는 가장 멀리 간 단계 기준: AMBIGUOUS > STALE_KNOWLEDGE > CONTEXT_UNAVAILABLE > ONLY_DRAFT > PROFILE_MISMATCH > NO_ALERT_MATCH. 서비스·signals 불일치만 있으면 NO_ALERT_MATCH(상세는 rejected) | 사유 코드 6종 고정(카드), 가장 구체적인 원인을 안내 — **팀 합의 필요**(D-7 사유 코드) |
| F-027 | 후속 경로 `next_steps[].route`: NO_ALERT_MATCH·PROFILE_MISMATCH → `explore`(D-4 스킬 밖 조사, read_only) + `generate`(C-8), ONLY_DRAFT → `review`(C-9), CONTEXT_UNAVAILABLE → `provide_context`, AMBIGUOUS → `human_choice`(D-7), STALE_KNOWLEDGE → `knowledge_review`(F-4, `stale_queue` 훅) | D-4·D-7 미구현 — 경로 코드만 반환하고 실행은 소비자(시각화·D-3)가 결정 |
| F-028 | 선택 기록 = 이벤트 `skill.selected`(trace skill_id·skill_version, payload 선택 사유·일치 조건·점수·후보) / `skill.no_match`(payload 사유 코드·경로·거절). EventStore 가 없으면 기록 생략 | B-12 트레이스 속성(D-010) |

## 결정됨 (Phase 10 — D-3 스킬 기반 조사 실행, 조윤재)

| # | 결정 | 이유 |
|---|---|---|
| F-029 | 엣지 선택 = `when` 을 엣지 순서대로 모두 평가(`expr.evaluated` 기록) → 첫 True. True 없음 + UNKNOWN 있음 → 미해결(`unresolved_condition`) escalate, `else` 는 모두 False 일 때만. 조건식 오류(타입 불일치·비신뢰 값)는 UNKNOWN 으로 취급 | 카드 "근거가 없으면 추측하지 않고 미해결 → escalate". 모든 엣지를 평가해야 반대 근거(counter_evidence)·가설 보드를 만들 수 있음 |
| F-030 | 실효 모드 = min(실행 모드, 노드 `max_autonomy`, 조치 레지스트리 허용). policy-auto 는 노드 `policy` 가 있고 `ActionRegistry.policy_allows`(인자·프로파일) 통과 시에만, 아니면 approve 강등(사유를 `action.requested.reason` 에). policy-auto 승인 기록 = `approver: policy:<id>, via: policy` | E-7 정책 ID 로 승인 기록, 노드가 허용한 범위를 넘지 않음 — **팀 합의 필요**(T3 운영 policy-auto) |
| F-031 | 승인자 수정(modify) = 수정한 묶음 기준 새 해시로 승인(`decision: modified, modified_from`), 원래 해시 승인은 무효. 실행 직전 조치안 내용으로 해시를 재계산해 승인 해시와 다르면 실행 거부(`action.rejected` approver `sero-executor`) + escalate. 관문 `execute(proposal, approved_hash=)` 도 이중 대조 | E-1·E-7 승인 바인딩 |
| F-032 | 승인 거절 = `handed_off`(outcome rejected), suggest = 제안만 하고 verify 에서 `handed_off`(outcome suggested), 관문 없음 = `handed_off`(approval_unavailable). 연속 act 는 각각 승인, 거절되면 이후 act 는 제안하지 않음 | 사람이 넘겨받는 상태와 실패(escalated)를 구분 |
| F-033 | verify = 관찰 주기 `executor.verify_interval_s`(60s)마다 불변식 평가, `stable_for` 동안 연속 OK 이면 사후 조건(관련 check 노드 재조회) 평가 → 모두 참이면 success. 사후 조건 미충족이면 다시 `stable_for` 관찰. 대기 상한 = `stable_for + executor.verify_settle_s`(1800s). 마지막 상태가 UNKNOWN 뿐이면 outcome unknown | E-9 "불변식 상태 + 스킬 verify 기준", 명령 성공만으로 판정 금지 — **팀 합의 필요**(관찰 주기·상한) |
| F-034 | verify 실패·판단 불가 → 같은 실행의 이후 모드를 approve 로 전환(`mode_final`) + escalate(`verification_failed`/`verification_unknown`), 원인 status 는 inferred 유지(confirmed 금지) | 카드 "사후 조건 실패 시 approve 전환" |
| F-035 | 한도 timeout_s = 실제 경과 + 도구 보고 지연(가상) 합, verify 관찰 대기는 제외(별도 상한 F-033). 일시 오류(transient·timeout) 재시도 = `executor.transient_retries`(1), 재시도 호출도 max_tool_calls 에 셈. 한도 초과 → 진단(status stopped, 부분 경로) → `run.stopped` | 가상 시간 verify(수십 분)가 조사 시간 한도를 잡아먹지 않게 |
| F-036 | interpret·진단문은 LLM(없으면 결정적 템플릿) — 결과는 `node.exited.note`(used_for_branching=false)·`diagnosis.summary` 에만. LLM 프롬프트에는 out 값 + 비신뢰 필드(감싼 채, 2000자 절단)만 넣는다. 도구 출력의 비신뢰 필드는 out 매핑에서도 풀지 않아 조건식에서 거부됨 | 카드 "LLM 은 해석·진단문에만", 로그 인젝션 차단 |
| F-037 | 진단 원인: decide 에서 고른 엣지 cause(evidence = 참 조건 expr 이벤트 + 참조 값의 tool.result, counter = False 로 평가된 다른 원인 엣지의 expr 이벤트), status confirmed(조건 참 + verify success) / inferred(조건 참, 미검증·검증 실패) / unresolved(else 또는 UNKNOWN). 과거 사례는 `case_provider` 훅(F-2 연결)으로만 들어오고 항상 inferred·source past_case | D-5 와 같은 형식, F-2 "현재 근거 전에는 inferred" |
| F-038 | 앱 `create_app` 이 기본으로 `config.db_path` 에 EventStore(+EventBus)·IncidentStore 연결(C-8 사건 근거 API 활성). 테스트는 `tests/sero/conftest.py` 가 `SERO_DB_PATH` 를 임시 경로로 | D-3 실행 기록·시각화 구독의 단일 저장소 |

## 미결 추가 (Phase 10 발견)

- **F-039 (팀 합의 필요, C-1·E-9)**: `sk.pod-restart` verify `stable_for: 10m` 은 "메모리 누수에 limit 상향" 같은 **지연 재발** 조치를 잡지 못한다 — 시뮬레이터에서 누수(40Mi/분)에 limit 1024Mi 상향을 실행하면 재시작이 약 20분 뒤에야 재발해 10분 관찰이 success 로 끝난다(스케일 아웃·무조치는 failure 로 잡힘). D-3 은 정답 분기에서 limit 상향을 고르지 않으므로 C-1 재현표에는 영향이 없지만, 사람이 승인 단계에서 조치를 바꾸는 경우 오판 가능. 후보: 누수 계열 분기는 `stable_for` 를 늘리거나 사후 조건에 메모리 추세(`mem_trend != 'rising'`) 추가, 또는 F-5 관찰 기간 퇴행 감지(F-8)로 보완.


## 결정됨 (Phase 11 — F-1 운영 지식그래프 · F-3 스킬 관계, 조윤재)

| # | 결정 | 이유 |
|---|---|---|
| F-040 | 그래프 저장 = `GraphStore` 인터페이스 + `SQLiteGraphStore`, 기본 위치는 `config.db_path`(이벤트·사건과 같은 파일)의 `kg_nodes`/`kg_edges` 테이블. 백엔드 교체는 `sero.kg.get_graph` 에 구현 추가 | 카드 "관계형 노드·엣지 테이블(MVP) → 그래프 DB 이전", 사용자 "저장소 하드코딩 금지". 그래프는 파생물이라 같은 DB 에 둬도 `rebuild` 로 복원 |
| F-041 | 노드 ID: `svc:<ns>/<name>`, `wl:<ns>/<name>`, `rev:<ns>/<name>@<sha12>`, `inv.*`, `alert:<name>`, `sig:<계열>`, `rb.*`, `sk.*@<ver>`, `sk.*@<ver>#<node>`, `profile:<id>`, 사건 ID 그대로, `run:<run-id>`, ToolCall·Action = `tool.called`·`action.requested` 이벤트 ID, `outcome:<run-id>`. Pod 는 노드가 아니라 `Incident.props.pod_snapshot`(근거 이벤트 ID 포함) | C-6 ID 와 일치, 카드 "Pod 는 사건에 묶인 스냅샷 근거로만" |
| F-042 | 카드 관계 14종 + `protects`(스킬·런북 → 불변식, verify 유지·지식) + F-3 관계 5종. 관계 status: 원본에서 직접 읽은 것 confirmed, 적재기 간 추론(불변식 `*` 범위, 사건 시점 리비전)·auto_applied/proposed 관계 inferred, 대상 없는 관계 unresolved | 카드 "근거·시점·버전 저장" |
| F-043 | 사건 시점 리비전 = 사건 시작 **이전**에 배포된 마지막 running 리비전(같은 시각 배포는 사건 뒤 조치로 본다) | 시뮬레이터에서 조치가 사건 시각과 같은 가상 시각에 실행됨 |
| F-044 | F-3 when 이름 공간: alternative_to = Signal + 원본 스킬 out, follow_up = 원본 스킬 out + 실행 결과(outcome·state·cause…), requires·shares·conflicts_with = 원본·대상 out + Signal. follow_up 순환은 info(실행 시 같은 사건 재방문 상한 0으로 끊음), 사슬 깊이 상한 3 은 warning, requires 순환·없는 참조·버전 불일치·deprecated·출력 키 누락·신호 불일치·프로파일 배타·충돌 동시 선택은 error | 카탈로그의 pod-restart ↔ resource-usage 상호 follow_up 은 의도된 관계 — **팀 합의 필요**(깊이·재방문 상한) |
| F-045 | 반영 모드: alternative_to·follow_up 은 (when 있음 + 근거 ≥2 + 검사 통과)일 때만 `auto_applied`·사후 검토 큐, 그 밖은 `proposed`·사전 검토 큐(`reviews/relations/queue.jsonl`). skill.yaml 은 바꾸지 않음(F-6·F-8 경로). 경험 그래프 제안 = 같은 사건 연속 실행 스킬 쌍 → follow_up, 원본 원인이 하나면 when `cause == '<원인>'` | 카드 "경험 그래프는 제안만" |
| F-046 | D-2 `SelectionResult.alternatives` = 선택(또는 AMBIGUOUS 동률) 스킬의 alternative_to 중 when 이 Signal 로 참이고 이 사건에 적용 가능한(알럿·서비스) 활성 스킬 — 참고용, 선택을 바꾸지 않음. D-3 `RunResult.outputs/inputs` 추가(to_dict 미포함), `next_candidates(run_result)` 는 후보만 반환(자동 실행 없음) | 카드 "D-2(대체 후보)·D-3(다음 후보) 연결" |


## 결정됨 (Phase 12 — F-2 관련 자원·사례 탐색 · F-4 운영 지식 검토·갱신, 조윤재)

| # | 결정 | 이유 |
|---|---|---|
| F-047 | 사례 탐색은 F-1 그래프 경험층만 읽는다(`sero/kg/cases.py` `CaseRetriever(graph)`). 1단계 구조 필터 = 같은 알럿·같은 계열·같은 서비스·같은 스킬, 피처 7종(0~1) 가중합 / Σ가중치. 기본 가중치 shared_signal 3 · same_service 2 · path_overlap 2 · change_before 1.5 · outcome 1 · recency 1 · importance 0.5, 최종 = 구조 0.7 + 텍스트 0.3, 텍스트 = BM25(최대값 정규화) 0.5 + TF-IDF 코사인 0.5, 반감기 7일 — **팀 합의 필요**(가중치·반감기) | 카드 "1단계 구조 필터 + 피처 매칭 / 2단계 텍스트". 외부 의존 없이 결정적, `Embedder` 프로토콜로 교체 가능 |
| F-048 | 시점 차단: `as_of`(기본 = 현재 사건 시작 시각)와 **같거나 이후** 시작 사건, 현재 사건 자신, 시작 시각을 모르는 사건은 탐색 제외(`excluded` 로 보고) | 카드 "평가 누수 방지" — G-8 재시험·C-8 leave-one-out 에서 미래 사건이 새지 않게 |
| F-049 | D-3 `case_provider` 는 시작 시 1회 + **첫 decide 직전 1회**(중간 근거 out·방문 경로 포함) 호출. 반환 summary 는 사례 ID·원인 코드·조치·결과(구조화 값)만 — 과거 진단 본문(비신뢰)은 옮기지 않고 API 출력에서만 `{"untrusted": true}` 로 감싼다. 원인별 최고 점수 1건, 최대 3건, `unknown` 원인 제외 | 카드 "현재 근거 전에는 inferred, 과거 사례는 비신뢰 입력처럼". 실행기가 source=past_case·status=inferred 를 강제(F-037) |
| F-050 | D-2 `recent_cases` = API 앱에서 `RegistryProbe(providers={"recent_cases"})` 기본 연결(`app.state.context_providers`). 라이브러리 `select_skill` 기본 프로브는 여전히 provider 미연결 | 선택 단계는 조회 가능 여부만 본다(optional 항목) |
| F-051 | F-4 판정: 참조 소실 `REF_MISSING` → broken(D-2 거절), 검증 이후 대상 서비스 새 리비전·참조 flag 변경 `REVISION_CHANGED` → needs_review, 같은 스킬·버전·조치 노드 `action.verified` 실패 **2회 이상** `RESULT_CONTRADICTION` → needs_review. 검증 시각 = lifecycle status.json 의 reviewed/active 전이 시각. 대상 서비스는 applies_when.services 와 리터럴 워크로드 인자만(`"*"` 스킬은 리비전 신호 없음) — **팀 합의 필요**(반복 기준·`*` 스킬 처리) | 카드 "결정론적 신호 3종". `*` 스킬까지 보면 모든 배포가 경고가 됨 |
| F-052 | 참조 추출: 스킬 node.tool·action·args(키 이름 service/workload/flag/metric/template… 리터럴, `$` 값 제외)·params·PromQL 셀렉터 메트릭·`log.*` ID·verify.maintains·context.knowledge(inv.)·applies_when.services/profile, 런북 키 라인(도구·조치·불변식·쿼리)+frontmatter, 프로파일 namespaces, 지식 항목 data. 기본 검증기는 sim 클러스터(워크로드·flag)·레지스트리·어휘집(메트릭·로그 템플릿). 런북이 쓰는 kube-state-metrics 2종을 `catalog/vocab.yaml` metrics 에 추가 | 실환경 Prometheus·Loki·flagd·K8s 는 같은 `ReferenceResolver` 로 교체 |
| F-053 | 지식 가중치 = 최근성(마지막 성공 사용 = 같은 런북에서 나온 스킬의 run.finished recovered, 없으면 작성 시각; 반감기 30일) × 중요도. 고정 지식 = invariant_relation·profile 종류, severity critical/high, `pinned: true`. 정리 후보 = 비고정 + 가중치 < 0.2 → 검토 큐만. 삭제는 `request_removal` → 다른 사람 `review_removal(approve)` 때만, 이전 내용은 `reviews/knowledge/history/<kind>/<id>.jsonl` 에 남김 — **팀 합의 필요**(반감기·기준값) | 카드 "나이는 가중치로만, 검토 후 삭제" |
| F-054 | 검토 큐 = 지식 저장소 `reviews/knowledge/queue.jsonl` 추가 기록(`op: open|resolve`, 항목 ID `kq-<sha1>`, 열린 같은 ID 중복 등록 안 함). 항목 type: stale_broken·stale_needs_review·cleanup_candidate·removal_request, route: C-9(런북·스킬 → 새 버전) · knowledge · catalog. F-7 통합 검토 큐가 이 파일을 읽는다 | 카드 F-7 "통합 검토 큐: F-4 needs_review·정리 후보" |
| F-055 | C-6 골드패스 lint "값은 키로 참조"(`LINT_HARDCODED_VALUE`)는 Phase 2 에 이미 있음 — 추가하지 않고 시험으로 확인만 | 중복 규칙 방지 |


## 결정됨 (Phase 13 — F-5 개선점 추출 · F-6 런북 재작성·스킬 개선안 생성, 조윤재)

| # | 결정 | 이유 |
|---|---|---|
| F-056 | 개선 유형 6종 = missing_check · wrong_branch · failed_action · unnecessary_query(→ F-6) / knowledge_gap(→ F-4 큐 `improvement_knowledge_gap`) / execution_noise(→ D-8). 위치: missing_check = 미해결 decide 노드, wrong_branch = 정답 분기 엣지(없으면 decide + add_branch 힌트), failed_action = act 노드, unnecessary_query = check 노드. 정답 분기가 틀렸으면 그 실행의 조치 실패는 failed_action 으로 세지 않음(wrong_branch 결과). 사람 거절은 정답 레이블이 없는 운영 사건에서만 wrong_branch 근거 | 카드 "지식 문제·실행 잡음은 스킬 개선에서 분리" |
| F-057 | 근거 수준: ground_truth(`fault.injected` 정답 레이블) → sufficient, human_correction(사람 modify·거절) → 같은 (스킬·버전·유형·위치)에서 서로 다른 사건 **2건 이상**일 때만 sufficient, rule_only → insufficient("추가 검토 항목"). `interpret` 가 있는 판단 미사용 check 는 진단 근거 전용으로 보고 rule_only 로만 남김 — **팀 합의 필요**(기준 2건·근거 전용 check 처리) | 카드 완료 기준 2 |
| F-058 | 데이터 흐름 참조 범위 = 엣지 when · 노드 args(`$` 식·`${}` 템플릿) · summary/reason 템플릿 · node/skill postconditions · relations.when. 카탈로그 정적 분석 결과 판단에 쓰지 않는 check: `sk.http-5xx` check_logs(interpret 있음 → 근거 전용), `sk.deploy-failure` check_revision_diff(interpret 없음 → 정답 사례에서 remove_node 후보가 됨) — **팀 판단 필요**(근거 수집용이면 interpret 추가) | 카드 "out 키 사용 여부 데이터 흐름 분석" |
| F-059 | 수정 연산 스키마 `schemas/improvement_op.schema.json`: {op, target{skill_id, version, runbook_id, node_id?, edge?, anchor?}, payload, rationale[imp-…], expected_effect, risk, regression_required, retest}. remove_node 는 스키마에서 risk=high + regression_required=true 강제. G-8 재시험 방식: update_condition·update_instruction·remove_node = replay, add_check·add_branch·update_action = live | 카드 F-6·G-8 "변경 유형별 방식" |
| F-060 | 규칙 계획기: add_check = 모르는 이름을 만드는 check 를 **다른 활성 스킬 → 같은 스킬 다른 버전 → 도구 레지스트리 out 키** 순서로 찾고, 이 스킬에서 해석할 수 없는 선택 인자는 뺌·필수 인자면 후보 제외, decide 로 들어오는 조건 없는 엣지 사이에 끼움. update_condition = 정답 사례 기록 값에서 모두 거짓인 `and` 항을 뒤집음(불리언 리터럴은 값 교체, 비교는 연산자 반전), 앞선 형제 분기가 같은 사례에서 참이면 거부, 실패 시 같은 앵커 참조 엣지. update_action = 정답 조치 + 참조 노드 인자(없으면 정답 인자를 `$inputs.*` 로 템플릿화), 노드 max_autonomy 가 조치 승인 등급보다 높으면 낮춤, 정책이 조치에 없으면 제거 | 결정적·근거 기반(LLM 없이 재현) |
| F-061 | 최소 수정 판정 단위: 런북 = frontmatter·첫 절 앞 본문·절 구성/머리·항목(앵커), 스킬 = 최상위 필드·노드(id)·엣지(from,to,ref)·entry. 허용 = 연산 target(node_id·edge·anchor) + payload(node.id·runbook_item.anchor) + remove_node 의 이음 엣지(선행→후행). 위반이면 rejected(OUT_OF_PLAN), 저장 안 함 | 카드 "계획 밖 위치를 건드린 초안은 거부" |
| F-062 | 저장: `proposals/<prop-id>/{plan.json, runbook.md, skill.yaml, changes.json, review.jsonl(빈), status}` + `skills/<id>/<new>/{skill.yaml, SKILL.md, improvement.json, consistency.json, status.json(draft, origin=improvement)}` 을 **한 write_many**(Git 이면 커밋 1개). 다음 버전 = C-9 등급 bump(이미 있으면 다시 bump). 새 skill.yaml `source_runbook.revision: null` → 저장 시 현재 런북 리비전이 채워짐(개선 런북은 F-8 적용 전 `runbooks/` 에 없음 — plan.json `runbook_base_revision` 이 기준). `content_hash` = sha256(ops + runbook + skill.yaml) → F-7 승인 바인딩. 묶음은 `improve/bundles/<bun-id>.json`(레이아웃 추가). status 값 제안 draft·in_review·changes_requested·approved·rejected·retest_passed·retest_failed·applied·superseded(F-6 은 draft 만) — **팀 합의 필요**(F-7 전이) | 카드 "draft PR" = proposal 디렉터리, GitHub PR 은 F-7 ReviewProvider 자리 |
| F-063 | MVP: `propose(skill_id)` 는 근거가 가장 강한 sufficient 스킬 개선 묶음 1개로만 개선안 1개(없으면 409 NO_SUFFICIENT_BUNDLE). C-10 error·스킬 검증 error 가 있으면 rejected + 검토 항목, 저장 안 함. LLM 은 묶음 가설 문장(기본은 결정적 문장)과 선택적 `LLMPlanner`(스키마·rationale·대상 스킬 검사, 위반 연산 거부, 유효 연산이 없으면 규칙 계획기)에만 | 카드 "LLM 출력은 연산 스키마로 제한" |


## 결정됨 (Phase 14 — F-7 개선안 검토·승인 · G-8 개선 후 기존 사례 재시험 · F-8 개선 버전 재시험·적용, 조윤재)

| # | 결정 | 이유 |
|---|---|---|
| F-064 | 개선안 상태 전이(`sero/review/states.py`): draft → in_review → approved → retest_passed / retest_failed / retest_hold → applied ⇄ restored, 종착 rejected·superseded. 승인 무효화 = approved 계열 → in_review. `PROPOSAL_STATUSES` 에 `retest_hold`(미확인·잡음 보류)·`restored`(복원됨) 추가 — **팀 합의 필요**(F-062 의 제안값 확장) | 카드 F-7 "결정 4종과 상태 연결", F-8 "보류·복원" |
| F-065 | 검토 기록 위치 = `ReviewProvider` 교체 지점. 기본 `LocalReviewProvider`(지식 저장소 `proposals/<id>/review.jsonl` + `status` + `review.md` 봇 요약, write_many 1회). `GitHubPRProvider` 는 미구현 자리(gh/REST 연결 지점은 docstring, 본문 형식 `docs/formats/review-pr-template.md`). 승인 판정은 제공자와 무관하게 `ReviewService` 가 한다 — **팀 합의 필요**(GitHub PR 도입 시점·토큰 관리) | 원격 저장소 쓰기 권한 없음, 테스트는 네트워크 없이 |
| F-066 | 승인 자격: 작성자(`plan.created_by` = 생성 주체 `sero-improve`/요청자, 스킬 버전 `created_by`) 본인 거부(SELF_APPROVAL), 등급별 역할은 C-9 `role_map`·`requirements` 재사용(MAJOR lead · MINOR lead/owner · PATCH +reviewer, NOT_QUALIFIED), `reviewer_kind` llm·bot 의 approve·partial 은 403(LLM_REVIEW_NOT_COUNTED), 그 밖 결정은 참고 의견(`comment`, 상태 변화 없음). 검토 기준(근거 수준·계획 밖 수정·버전 등급·C-10) 중 fail 이 있으면 승인 거부(CRITERIA_FAILED), 위험 변경·불변식 영향은 warn 으로 표시만 | 카드 F-7 "자격·작성자≠승인자·LLM 은 승인 아님" |
| F-067 | 승인 바인딩 = 승인 기록 `content_hash` 와 저장 파일(plan.json ops · runbook.md · skill.yaml)로 **다시 계산한** 해시 비교(F-6 식과 같음). 다르면 무효(BUNDLE_CHANGED/HASH_MISMATCH) → G-8·F-8 진입 시 `invalidated` 기록 + in_review, 409 APPROVAL_INVALIDATED. 바뀐 묶음은 다시 승인할 수도 없음(F-6 재생성) | 카드 F-7 "묶음 변경 시 승인 무효화" |
| F-068 | request_changes 사유 → `improve/feedback/<bundle-id>.jsonl`(evidence_source=human_correction) + 이벤트 `review.changes_requested`(어휘 추가). F-5/F-6 계획기가 이 의견을 자동 반영하지는 않음(기록·조회만) — **팀 합의 필요**. reject 는 reason_code 필수(insufficient_evidence·wrong_location·risk_too_high·duplicate·out_of_scope·regression_expected·other). partial = 승인 연산만으로 F-6 `propose` 재실행(`FixedPlanner`) → 새 개선안은 **in_review(재검토 필요)**, 원 개선안 superseded — **팀 합의 필요**(부분 재생성본 자동 승인 여부) | 조합 효과가 바뀐 diff 를 검토자가 보지 않았으므로 |
| F-069 | 통합 검토 큐 `review_queue(status=open|all)` = 개선안(F-7) + `reviews/relations/queue.jsonl`(F-3, proposed·auto_applied) + `reviews/knowledge/queue.jsonl`(F-4, open). 항목 {queue, id, card, type, status, title, target, next, created_at, ref}, 정렬 = 개선안 → 관계 → 지식, 생성 시각 | 카드 F-7 "통합 검토 큐" |
| F-070 | G-8 사례 = 개선 대상(F-5 근거 사건) ∪ 영향 범위(F-6 regression) ∪ 고정 회귀 세트(G-9 스텁: 런북 분기마다 ground_truth.branch 시나리오 ID 순 첫 번째, `catalog/regression.yaml` 있으면 그것). 방식은 연산 `retest`(없으면 F-059 표) — 사례에 걸린 연산 중 live 가 하나라도 있으면 live, 영향 범위 밖 사례는 개선안 전체 방식 — **팀 합의 필요**(G-9 정식 세트) | 카드 G-8 "분기마다 최소 1개" |
| F-071 | 기록 재생: B-12 `tool.result.raw`(verify 단계 재조회 제외)를 (도구, 인자 JSON) 키로 순서대로 반환, 기록 없는 호출 = `REPLAY_NO_RECORD` → 실행 판정 unknown. suggest 모드(조치 실행 안 함, 불변식 회복 측정 안 함)로 조치안까지 비교. 사례의 기존 버전 기록이 B-12 에 없으면 **기존 버전을 실환경 재현으로 한 번 실행해 기록**(source=recorded) | 실 사건 기록이 쌓이기 전에도 영향 범위·고정 세트를 재생으로 볼 수 있게 |
| F-072 | 통제: 두 버전 모두 **기존 버전 limits** 로 실행, seed 42·warmup 1800s, 과거 사례 provider 끔(시점 차단), 재생 시계는 기록 시작 시각부터. 반복 N(기본 3) 다수결, 동률 = unknown. A/A = 기존 버전 N회 추가 실행, 실행 서명(판정·분기·원인·조치·경로·도구 호출·단계) 불일치 비율, 허용 기본 0.0(결정적 sim) — 초과 시 F-8 hold — **팀 합의 필요**(실환경 허용치) | 카드 G-8 "버전 외 조건 고정, A/A 로 잡음 측정" |
| F-073 | 실행 판정 pass = 기대 분기 + (정답 사례면) 원인 + 기대 조치(live 실행 / replay 조치안) + (live) state closed. related 사례는 분기만. 결과 해시 = sha256(시각·경과 시간 뺀 사례·실행 결과·통제·잡음). 재시험 결과는 `proposals/<id>/retest.json`, 실행 이벤트는 기본 메모리(F-5 추출 오염 방지, `trace_events` 로 저장 가능) | 결정적 재현·보고서 일치 |
| F-074 | F-8 5기준: ① 개선 대상 모두 pass + fixed ≥ 1 ② regressed 0 ③ unknown 0 + A/A 범위 안(아니면 hold) ④ live 사례 불변식 회복(기존 회복 → 후보 미회복이면 fail, replay 만이면 n/a) ⑤ 비용 합계 증가율 도구 호출·단계 각 ≤ +50%, 사례별 > +100% 는 "증가 집중" warn — **팀 합의 필요**(한도값) | 카드 F-8 "5개 기준" |
| F-075 | 적용 순서: 런북 C-5 update(사유 = 개선안 ID, 근거 = 결과·판정 해시) → 스킬 새 버전 C-9 review(검토자 = F-7 승인자, replay_result = 재시험 해시) → 프로파일별 `activate(op="apply")`(지정 순서 = 환경별 단계, 예 sandbox → default) → `applies/<id>.json` + `applies/history.jsonl`. 검토 실패 시 런북 되돌림. 원천 런북이 개선안 기준·개선안 내용 둘 다 아니면 409 RUNBOOK_CHANGED. 런북 변경으로 붙은 source_changed 는 C-10 재검사(연결돼 있을 때)로 해제 | 카드 F-8 "원자적 포인터 전환·이력" |
| F-076 | 복원 = `activate(op="restore")`. 마지막 적용의 이전 버전으로 되돌리고 그 적용 버전을 쓰는 프로파일이 더 없을 때만 런북도 적용 전 리비전 내용으로 되돌리고 개선안 → restored(재적용 가능). 관찰 기간 퇴행 감지 `watch` = 활성 버전으로 실행한 사건에 F-5 extract → 그 버전의 failed_action·wrong_branch(sufficient) → 이전 버전(적용 기록, 없으면 포인터 이력) 자동 복원 + 이벤트 `skill.restored`(어휘 추가) + notify 훅. Phase 10 F-039(지연 재발) 보완 수단. 관찰 기간 스케줄러는 없음(호출형: `POST /apply/watch`) — **팀 합의 필요**(관찰 기간·주기) | 카드 F-8 "관찰 기간 퇴행 → 자동 복원·알림" |

## 결정됨 (2026-10-14 — 카드 변경안 docs/proposals/2026-10-14-card-changes.md, 조윤재)

| # | 결정 | 이유 |
|---|---|---|
| F-077 | D-3 = 오케스트레이터 + 역할 에이전트(수집·분석·검증). skill.yaml 상태 기계는 캐시 적중 시 빠른 경로 | 한계 테스트: 단일 경로·첫 참 엣지 채택이 관측 범위·단일 추론 편향의 직접 원인. 설계 의도(에이전트 우선, B-11) |
| F-078 | 진단 상태 `confirmed`(근거 + 복구 + 잔여 이상 없음) / `remediated`(복구 확인만 통과) 분리 — B-12·E-12 형식은 김성언과 합의 필요 | 복합 장애에서 잔여 장애가 있는데 confirmed 로 종결 |
| F-079 | 검증자 기각 1건 = 사람 판단(escalate `verifier_veto`). 기각은 근거 이벤트 ID 필수, 근거 없는 기각은 무효·기록만 | 초기에는 오답 차단을 우선, 기각 남용 여부는 운영 기록으로 재검토 |
| F-080 | 위험 명령 차단 훅(GR-1) 단일 지점 = D-8 실행 범위 계층. 규칙 정의는 C-6, C-5·C-7 은 같은 규칙을 읽어 등록·변환 단계에서 거부 | 우회 경로를 하나로 줄임 — D-8 담당(김재걸) 합의 필요 |
| F-081 | RCA-3 "3개 노드" = 조사 에이전트 3개 동시 실행 | 클러스터 노드 3대 해석은 A-8 시나리오 변경이 필요해 제외 |
| F-082 | 재발방지 PR 실생성 권한은 조윤재가 요청. 그 전까지 LocalReviewProvider 로 PR 본문까지 생성 | 계정 조윤재 은 조직 저장소 읽기만 가능 |

> **F-079 개선 제안 (2026-11-07, 조윤재 — 미합의)**: 실제 E2E(다중 7회차)에서 반증 역할이 *대안 가설*(`uneven_load_or_scale_event_across_pods`)을
> 근거와 사유를 들어 기각했고, 주 원인은 support 판정으로 confirmed 였는데도 사건 전체가 `verifier_veto` 로 인계됐다. 기각은 오답 차단이 아니라
> 감별 진단이 제대로 된 신호였다. 설정 `testbed.veto_scope` 로 `incident`(기본 = F-079 그대로) / `cause`(기각된 원인만 지우고, 검증된 원인이 남지 않을 때만
> `verifier_veto`)를 고를 수 있게 했다. 승인 등급 approve 조치는 어차피 사람 승인을 거친다. 기본값을 바꿀지는 팀 합의 필요 — `docs/devlog/demo-cli-e2e.md`.


## 결정됨 (2026-10-16 — 카드 변경안 v2 docs/proposals/2026-10-16-card-changes-v2.md, 조윤재)

| # | 결정 | 이유 |
|---|---|---|
| F-083 | 알럿 이름은 테스트베드 이름(`OrderApi*`)을 그대로 받고 어휘집 별칭으로 정규 이름에 잇는다: `OrderApiPodRestarting` → `SeroPodRestartLoop`, `OrderApiCpuHigh` → 새 정규 이름 `SeroContainerCpuHigh`(resource-usage). 서비스가 둘 이상이 되면 증상 이름 + `service` 라벨 전환 검토. `severity`·`runbook_url` 은 필수 아님 | 테스트베드 서비스가 order-api 하나라 별칭 두 줄이면 충분하고 재걸 규칙·대시보드를 바꾸지 않는다. `CPUThrottlingHigh` 는 스로틀링 비율이라 limit 대비 사용률 알럿의 별칭으로 쓰면 의미가 틀린다 |
| F-084 | `incident_id`·`run_id`·`RUN_STARTED_AT` 은 오케스트레이터 실행 문맥이 갖고, 게이트웨이(D-8 단일 지점)가 `_meta` 부착·시작 하한을 강제한다. 에이전트는 읽기 전용 문맥으로만 본다. skill.yaml 빠른 경로도 같은 게이트웨이를 지난다 | 값을 써야 하는 쪽이 여럿(수집 3·검증·반증·빠른 경로)이라 LLM 전달에 맡기면 누락·변조 위험. F-080 단일 지점 원칙과 같다 |
| F-085 | 테스트베드 MVP 2개(CPU 과부하, 짧은 재시작) 통과가 우선, 통과 뒤 시뮬레이터에서 복합·연쇄 장애 | 테스트베드에 Alert 3·4·이웃 서비스가 아직 없어 복합·연쇄 장애는 시뮬레이터에서만 재현된다 |
