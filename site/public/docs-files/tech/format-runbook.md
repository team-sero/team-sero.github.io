# 런북 형식 (C-6)

사람이 쓰는 대응 절차. **Markdown + YAML frontmatter**. 파서: `sero.formats.runbook.parse_runbook`,
구조 스키마: `schemas/runbook.schema.json`(파싱 결과 `Runbook.to_dict()` 검증), 검증: `sero validate`, 작성 규칙: `sero lint`.
예제: `examples/pod-restart/runbook.md`.

## 1. frontmatter

| 필드 | 필수 | 형식 | 설명 |
|---|---|---|---|
| `id` | ✔ | `rb.<kebab>` | 런북 ID. 스킬 `from` 의 앞부분 |
| `title` | ✔ | 문자열 | |
| `alerts` | ✔ | 목록(1+) | 알럿 이름(어휘집 정규 이름 권장 — `catalog/vocab.yaml`) |
| `services` | ✔ | 목록(1+) | 정규 서비스 ID 또는 `"*"` |
| `profile` | ✔ | 목록(1+) | 도메인 프로파일 ID (`catalog/profiles.yaml`) |
| `invariants` | ✔ | 목록 | 복구 판정 불변식 ID (`catalog/invariants.yaml`) |
| `owner` | ✔ | 문자열 또는 `{default, services?}` | 담당 팀. 서비스별 소유자는 `owner: {default: team-sero/sre, services: {order-api: team-order}}` (문자열은 기본 담당만, 기존 런북 호환). `Runbook.owner_for(서비스)` |
| `sources` | ✔ | 목록(빈 목록 허용) | `{title, url?, license?, note?}` — 비면 모든 절차 항목에 `출처:` 또는 `(미확인)` 필요 |
| `last_validated` | ✔ | 날짜 `YYYY-MM-DD` | |
| `status` | | `draft｜reviewed｜active｜deprecated` | C-8·F 생성물은 `draft` |

그 밖의 필드는 허용(보존)한다.

## 2. 필수 절 (H2, 제목 그대로)

| 순서 | 제목 | 키 | 항목 앵커 접두 | 비고 |
|---|---|---|---|---|
| 1 | `## 의미` | meaning | — | |
| 2 | `## 영향` | impact | — | |
| 3 | `## 확인 순서` | checks | `check-` | H3 항목 1개 이상 |
| 4 | `## 원인별 분기` | branches | `branch-` | H3 항목 1개 이상, 항목마다 근거 신호 |
| 5 | `## 조치` | actions | `act-` | 항목마다 `조치:` |
| 6 | `## 승인·전달 기준` | escalation | `escalate-` | (`승인/전달 기준` 도 인식) |
| 7 | `## 복구 확인` | verification | `verify-` | 항목마다 불변식 또는 사후 조건 |
| 8 | `## 미확인 사항` | unverified | — | (미확인) 항목을 `#anchor` 로 나열 |

추가 절(예 `## 참고`)은 허용되며 `extra_sections` 로 보존된다. 코드 블록(``` / ~~~) 안의 `#` 줄은 제목이 아니다.

## 3. 항목과 앵커

```markdown
### 1. 종료 사유와 exit code {#check-termination}
```

- H3 제목 = `[번호. ]제목 {#anchor}`. 앵커는 소문자 kebab-case(`^[a-z0-9]+(-[a-z0-9]+)*$`), 런북 안에서 유일.
- 위 표의 접두가 있는 절은 앵커 필수·접두 일치.
- 스킬 노드는 `from: <runbook-id>#<anchor>` 로 출처를 단다.
- **절 암묵 앵커** `section-<키>` (예 `rb.pod-restart#section-branches`): 절 전체에서 나온 노드(보통 decide)의 from 에 쓴다.
- 파서는 항목마다 원문 줄 범위(`start_line`=제목 줄, `end_line`=다음 제목 직전 줄, 1부터)를 보존한다(C-7/C-10/F-6).

## 4. 키 라인

항목 본문의 최상위 목록 줄 `- <라벨>: <값>` 을 파서가 읽는다. 백틱이 있으면 백틱 안이 값이다.

| 라벨 | 키 | 값 | 주 사용 절 |
|---|---|---|---|
| `도구` | tool | 도구 레지스트리 ID (여러 개면 쉼표/백틱 여러 개) | 확인 순서 |
| `인자` | args | YAML flow 매핑 `` `{service: $inputs.service}` `` 또는 `a=1, b=2`. 쉼표가 든 식은 따옴표로 | 확인·조치 |
| `출력` | out | 출력 키 목록, 별칭은 `별칭=경로` (`mem_trend=trend`, `new_replicaset.ready`) | 확인 순서 |
| `해석` | interpret | 자유 문장 | 확인 순서 |
| `근거 신호` | signal | 조건식 1개(백틱). 원인 불명 분기는 `else` | 원인별 분기 |
| `반대 근거` | counter_signal | 조건식 | 원인별 분기 |
| `원인` | cause | 원인 코드(snake_case) — 진단 출력 `cause` 와 같은 어휘 | 원인별 분기 |
| `조치` | action | 조치 레지스트리 이름(`pr.*`, `argocd.*`, `notify.*`, `alert.*`) | 조치 |
| `승인 등급` | approval | `suggest｜approve｜policy-auto` | 조치 |
| `정책` | policy | policy-auto 사전 승인 정책 ID(`pol.*`) | 조치 |
| `다음` | next | 같은 런북 앵커(쉼표 목록) 또는 `rb.x#anchor` | 분기·확인 |
| `오류 시` | on_error | 앵커 | 확인 |
| `담당` | owner | 전달 역할(`developer`, `oncall` …) | 승인·전달 기준, 분기 |
| `사유` | reason | 자유 문장 | 승인·전달 기준 |
| `불변식` | invariants | 불변식 ID 목록 | 복구 확인 |
| `사후 조건` | postconditions | 조건식(백틱 하나당 하나) | 복구 확인 |
| `유지 시간` | stable_for | 기간 `10m`, `30s`, `1h` | 복구 확인 |
| `기준값` | params | `` `name=1.5` `` — 스킬 `params` 로 옮겨져 조건식에서 `params.name` | 분기·조치 |
| `쿼리` | query | PromQL/LogQL/TraceQL 예시(문서용) | 확인 |
| `출처` | source | 항목별 출처(제목·URL·`sources[0]` 등) | 모든 절차 절 |

모르는 라벨의 목록 줄은 일반 본문으로 보존된다. 조건식 문법은 `docs/formats/skill.md` §4.

## 5. 골드패스 규칙 (lint)

| 규칙 | 코드 | 수준 |
|---|---|---|
| 분기마다 근거 신호 | `LINT_BRANCH_NO_SIGNAL` | 오류 |
| 분기 뒤 행선(다음/조치/담당) | `LINT_BRANCH_NO_OUTCOME` | 경고 |
| 조치 절 항목에 `조치:` | `LINT_ACTION_MISSING` | 오류 |
| 조치·도구는 레지스트리 이름만 | `LINT_ACTION_UNREGISTERED`, `LINT_TOOL_UNREGISTERED` | 오류 |
| 확인 항목에 도구 | `LINT_TOOL_MISSING` | 경고 |
| 복구 확인 필수(항목 + 불변식/사후 조건, 등록된 불변식) | `LINT_VERIFY_MISSING`, `LINT_VERIFY_NO_CRITERIA`, `LINT_INVARIANT_UNKNOWN` | 오류 |
| 출처 없는 절차는 `(미확인)` | `LINT_UNSOURCED` | 오류 |
| `(미확인)` 항목은 `## 미확인 사항` 에 `#anchor` 로 나열 | `LINT_UNVERIFIED_NOT_LISTED` / 없는 앵커 나열 `LINT_UNVERIFIED_STALE` | 오류 / 경고 |
| 값은 키로 참조(크기 비교에 0·±1 외 숫자 리터럴 금지 → `params.*`·불변식·프로파일 키) | `LINT_HARDCODED_VALUE` | 경고 |
| 전달 항목에 `담당:` | `LINT_ESCALATE_NO_OWNER` | 경고 |

구조 검증 코드(`RB_*`, `EXPR_SYNTAX`, `PARSE_ERROR`)와 설명은 `sero/formats/issues.py` 의 `CODE_DOCS`.

## 6. 직렬화 (round-trip)

`Runbook.to_markdown()` 은 수정하지 않은 부분을 원문 그대로 내보낸다(바이트 단위 round-trip). 항목 제목·번호·앵커,
frontmatter 를 바꾸면 그 부분만 정규 형식(`### 번호. 제목 {#anchor}`, `yaml.safe_dump`)으로 다시 쓴다.
키 라인은 `RunbookItem.set_key(key, value)` 로 바꾼다(없으면 항목 끝에 추가).

## 7. 오픈소스 런북

kube-prometheus 등 영문 런북(`## Meaning / Impact / Diagnosis / Mitigation`)은 C-7 importer 가 이 형식의 `draft` 로
정규화한다. 없는 절은 `(미확인)` 으로 채우고 `## 미확인 사항` 에 나열한다.

Scoutflo SRE Playbooks(`## Meaning / Impact / Playbook / Diagnosis`, 시드 `catalog/seeds/upstream/scoutflo/`)는 형식
`scoutflo` 로 감지돼 `sero.convert.scoutflo.import_scoutflo` 가 정규화한다(2차 플랜 Phase 1).
- Playbook 번호 단계 → `## 확인 순서`(`check-<대상>`, 도구·인자·출력). 따옴표 필터 키워드는 `reasons`(k8s.get_events)·
  `patterns`(loki.search) 인자. 규칙 표: `sero/convert/patterns.py` `STEP_RULES`·`STEP_UNSUPPORTED`.
- Diagnosis 문단 → `## 원인별 분기`(`branch-<원인>`, `- 원인:` = `patterns.CAUSES` 정규 코드, `- 근거 신호:` = `SIGNAL_RULES`
  조건식, 숫자 창은 `- 기준값:`). 조건식은 확인 노드 출력 키만 쓴다. Diagnosis 가 근거 자료로 지정했지만 Playbook 에 없는
  조회는 `check-evidence-<도구>` 항목으로 덧붙인다. 조건을 못 만든 분기는 근거 신호 없이 둔다(빌더가 `when: "false"`).
- "If no correlation …" fallback → `branch-unknown`(else). 나열된 조치 동사 절은 `## 조치` 후보.
- 분기 행선은 임시로 `escalate-cause-handoff`(원인 추정 전달). 분기별 조치·승인 등급·복구 기준은 원문에 없어 (미확인)이며
  `unmapped_action` 검토 항목(`data.todo = "branch_action"`)으로 남는다.

### 7.1 분기 초안·편집 (2차 플랜 Phase 2)

`sero.convert.branches`(초안 작성기)와 `sero.convert.branch_edit`(편집)이 위 자리를 채운다. 바꾸는 것은 키 라인뿐이고
손대지 않은 항목은 원문 그대로다(round-trip).
- 분기: `- 다음: act-<분기>`(LLM 초안이면 `- 근거 신호:` 도), 제목 끝 `(초안)`, 본문 `- 분기 출처: rule:remedy.<원인> | doc:…#diagnosis-N`
  (키 라인 아님 — 파서가 읽지 않는 출처 기록. 사람이 편집하면 `human:<author>` 로 바뀌고 `(초안)` 이 지워진다).
- 조치 절: `### <조치 제목> — <원인> (초안) {#act-<분기>}` + `- 조치:`·`- 인자:`·`- 기준값:`·`- 승인 등급:`·`- 정책:`·`- 출처:`.
  원인 → 조치 규칙 표는 `sero/convert/remedies.py` `REMEDIES`(행 추가로 확장), 금지 조합(C-1 누수 → limit 상향 등)은 `FORBIDDEN`.
- 조치 인자에 필요한 출력 키를 만드는 확인 단계가 없으면 `check-draft-<도구>`(초안) 항목을 확인 순서 끝에 더한다(`AUX_CHECKS`).
- 복구 확인: `- 불변식:`·`- 사후 조건:`·`- 유지 시간:`·`- 출처: rule:verify.<계열>` — 알럿 계열 기본값 `VERIFY_DEFAULTS`.
  사후 조건은 확인 노드가 그 이름을 만들 때만 넣는다. 조치가 하나도 연결되지 않으면 복구 기준은 채우지 않는다.
- `## 미확인 사항` 의 해당 앵커 줄은 "초안 — 사람 검토 전" 으로 바뀌고, 편집으로 (미확인) 표시가 사라지면 지워진다.
