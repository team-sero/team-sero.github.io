# 스킬 형식 (C-6)

에이전트가 실행하는 절차. **Agent Skills 폴더** = `skill.yaml`(실행 그래프, 단일 출처) + `SKILL.md`(설명).
구조 스키마: `schemas/skill.schema.json`(draft 2020-12), 의미 검증: `sero.formats.validate.validate_skill`,
로더: `sero.formats.skill.load_skill`. 예제: `examples/pod-restart/skill/`.

## 1. 최상위 필드

| 필드 | 필수 | 설명 |
|---|---|---|
| `schema_version` | ✔ | `"1.0"` (문자열) |
| `id` / `version` | ✔ | `sk.<kebab>` / semver |
| `title`, `description` | ✔ / | |
| `status` | | `draft｜reviewed｜active｜deprecated` (C-9 가 관리, 생성물은 draft) |
| `source_runbook` | ✔ | `{id: rb.x, revision: <store rev 또는 null>}` — 모든 `from` 은 이 런북을 가리켜야 함 |
| `applies_when` | ✔ | `alerts`(1+), `services`, `profile`, `signals`(조건식, Signal 이름 공간) |
| `inputs` | ✔ | `{이름: {type, required, default?, description?}}` — 조건식·args 에서 `inputs.이름` |
| `params` | | 기준값 `{이름: 숫자/문자열/불}` — 조건식·args 에서 `params.이름` (골드패스 "값은 키로 참조") |
| `context` | | `required`(조회 불가면 D-2 CONTEXT_UNAVAILABLE — 항목 이름은 `catalog/context.yaml` 어휘), `optional`, `knowledge`(불변식 등 지식 ID) |
| `limits` | | `max_steps, max_tool_calls, timeout_s, token_budget, max_node_visits` — 생략 값은 프로파일 기본값 |
| `entry` | ✔ | 시작 노드 ID |
| `nodes`, `edges` | ✔ | §2·§3 |
| `verify` | ✔ | `maintains`(불변식 ID) 또는 `postconditions`(조건식) 중 하나 이상 + `stable_for`(`10m`) |
| `approval` | act 노드가 있고 노드별 `max_autonomy` 가 없으면 ✔ | `{level, bind}` — bind ⊇ `[action, args_hash]`, 선택 `target, tool_chain, pr_diff_hash` |
| `outputs` | | `{diagnosis: schemas/diagnosis.schema.json}` |
| `telemetry` | ✔ | `span_attributes` ⊇ `[skill_id, skill_version, node_id]` (`docs/formats/telemetry.md`) |
| `relations` | | §5 |
| `escalate` | | `{default_owner, service_owners?}` — 서비스별 소유자는 런북 `owner.services` 에서 옮긴다(C-7) |

## 2. 노드

공통: `id`(`^[a-z][a-z0-9_]*$`), `kind`, **`from`(필수, `rb.<id>#<anchor>`)**, 선택 `title`, `cause`, `summary`.

| kind | 필수 | 선택 | 의미 |
|---|---|---|---|
| `check` | `tool`(read 도구) | `args`, `out`, `interpret`, `on_error` | 조회 도구 호출, `out` 을 누적 이름 공간에 넣음 |
| `decide` | — | — | 나가는 엣지의 `when` 으로 분기 |
| `act` | `action`, 승인 수준(`max_autonomy` 또는 스킬 `approval.level`) | `args`, `policy`(policy-auto 면 필수), `cause` | 조치 제안(승인 해시로 묶임) |
| `verify` | — | — | 스킬 `verify` 기준으로 복구 판정 |
| `escalate` | `to` | `reason` | 담당 역할에 근거와 함께 전달 |
| `record` | — | — | 결과 기록(종료) |

- `out`: 목록(`[last_reason, new_replicaset.ready]`) 또는 별칭 매핑(`{mem_trend: trend}`). 도구 간 같은 키(`trend`)는 별칭으로 구분.
- `args` 값: 리터럴, `"$inputs.x"`·`"$out.y * 2"`·`"$min(out.replicas * 2, params.max_replicas)"`(식), `"${inputs.service} 재시작"`(템플릿).
  값을 얻지 못하면 `UNKNOWN`(D-3 이 미해결 처리). `sero.formats.expr.resolve_args`.
- 노드 종류별 권장 from 접두: check→`check-`, decide→`section-branches`/`branch-`, act→`act-`, verify→`verify-`,
  escalate→`escalate-`/`branch-` (어기면 `FROM_KIND_MISMATCH` 경고).

## 3. 엣지

`{from, to, when?, ref?, cause?}`
- `when`: 조건식. 노드의 나가는 엣지가 둘 이상이면 모두 `when` 필요(`EDGE_WHEN_MISSING`), `else` 는 노드당 하나.
- `else` 예약어 = 같은 노드의 다른 엣지 조건이 **모두 False** 일 때(하나라도 UNKNOWN 이면 else 가 아니라 미해결 — D-3).
- `ref`: 이 엣지가 구현하는 런북 앵커(보통 `branch-*`) — 진단 출력 `causes[].branch`, C-10 앵커 매칭에 쓴다.
- `cause`: 이 엣지를 타면 지지되는 원인 코드.

## 4. 조건식 (`sero/formats/expr.py`)

- Python `ast` 파싱 + 화이트리스트 해석(`eval`/`exec` 미사용).
- 허용: 리터럴(수·문자열·`true/false/null`·`True/False/None`·목록), 이름·점 표기 이름(중첩 dict 조회), 비교(`== != < <= > >= in not in`, 연쇄),
  `and or not`, 산술 `+ - * / // %`(숫자끼리), 단항 `- +`, 호출 `abs min max len`.
- 거부: 속성 접근(점 이름 외)·첨자·그 밖의 호출·`**`·람다·컴프리헨션·조건식·대입식·`_` 로 시작하는 이름(dunder).
- 3값: 이름이 없거나 값이 `null` → `UNKNOWN` 전파. `and`/`or`/`not` 은 Kleene 논리. 0 나누기 → UNKNOWN. 타입 불일치 → `ExprEvalError`.
- 비신뢰 값(`{"untrusted": true, ...}`)을 조건 진릿값으로 쓰면 `ExprEvalError`.
- API: `evaluate(src, env) -> True|False|UNKNOWN`, `evaluate_value`, `referenced_names(src)`, `bindings(src, env)`, `resolve_args(args, env)`, `check_syntax`.
- 이름 공간(D-3 권장): 누적 `out` 의 키를 최상위에 펼치고, `out.*`, `inputs.*`, `params.*` 를 함께 둔다.

## 5. relations (F-3)

`{type, skill, when?, version?, source, status, evidence?}`
- `type`: `requires｜shares｜alternative_to｜follow_up｜conflicts_with`
- `version`: 범위(`">=1.0.0"`, `">=1.0, <2"`, `"^1.2"`, `"*"`)
- `source`: `human｜experience_graph｜converter`, `status`: `proposed｜approved｜auto_applied`

## 6. SKILL.md

Agent Skills frontmatter: `name`(= id 의 `.` → `-`, 예 `sk-pod-restart`), `description`(필수),
`metadata: {skill_id, version, source_runbook}` (skill.yaml 과 일치해야 함 — `SKILLMD_MISMATCH`).
본문은 사람·LLM 용 설명. `render_skill_md(skill)` 로 생성할 수 있다.

## 7. 검증 코드 요약

카드 필수 규칙: 정의 안 된 노드 참조 `NODE_UNDEFINED`, 미사용 노드 `NODE_UNREACHABLE`, from 누락 `FROM_MISSING`,
approval 없는 act `ACT_APPROVAL_MISSING`, verify 누락 `VERIFY_MISSING`/`VERIFY_NODE_MISSING`.
그 밖: `FROM_INVALID`, `FROM_OTHER_RUNBOOK`, `FROM_ANCHOR_UNKNOWN`, `TOOL_UNKNOWN`, `TOOL_NOT_READ`, `ACTION_UNKNOWN`,
`ACT_POLICY_*`, `EDGE_*`, `DECIDE_NO_ELSE`, `INPUT_UNDEFINED`, `PARAM_UNDEFINED`, `EXPR_SYNTAX`, `EXPR_NAME_UNDEFINED`, `INVARIANT_UNKNOWN`,
`SKILLMD_*`, 스키마 일반 `SCHEMA_REQUIRED`/`SCHEMA_INVALID`. 전체 목록: `sero/formats/issues.py`.

```
python tools/validate.py examples/pod-restart                  # 디렉터리(런북+스킬 짝 검증, 런북 lint)
python tools/validate.py path/skill.yaml --runbook path/rb.md   # from 앵커 실존 확인
sero validate <path> [--json] [-q] [--no-lint] [--no-registry] [--catalog DIR]
```

## SKILL.md 에이전트 형식

SKILL.md 의 frontmatter(`last_updated`)와 절 구성(Goal / Workflow / Synthesize Findings / Recommended Remediation 필수, 그 외 권장)은 `docs/formats/agent-formats.md` 를 본다.
