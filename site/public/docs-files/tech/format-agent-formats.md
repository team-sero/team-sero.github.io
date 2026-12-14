# 에이전트 형식 확장 (C-6 P2)

조사 에이전트(Agent 경로)가 쓰는 SKILL.md 형식, 도구 등급·역할 권한, 원인 판정 기록, 위험 명령 차단 규칙.
예제: `examples/agent-formats/`(SKILL.md·roles.yaml·diagnosis.json) — `python tools/validate.py <경로>` 로 검증한다.

## 1. SKILL.md 에이전트 형식 (HolmesGPT 스킬 참고)

frontmatter(필수): `name`(= skill id 의 `.` → `-`), `description`, `last_updated`(YYYY-MM-DD), `metadata.skill_id/version/source_runbook`.

| 절(H2, 영문, 대소문자 무시) | 구분 | 없을 때 |
|---|---|---|
| Goal | 필수 | 오류 `SKILLMD_SECTION_MISSING` |
| Workflow | 필수 | 오류 |
| Synthesize Findings | 필수 | 오류 |
| Recommended Remediation | 필수 | 오류 |
| Service Ownership | 권장 | 경고 `SKILLMD_SECTION_OPTIONAL` |
| Topology (KG 참조 `kg:<node-id>`) | 권장 | 경고 |
| Known Failure Patterns | 권장 | 경고 |

그 밖: frontmatter `last_updated` 없음 `SKILLMD_FIELD_MISSING`, 날짜 형식 오류 `SKILLMD_FIELD_INVALID`(오류) / 같은 절 중복
`SKILLMD_SECTION_DUPLICATE`(오류) / 필수 절이 비어 있음 `SKILLMD_SECTION_EMPTY`(경고) / 다른 H2 는 허용 / 코드 펜스 안 `##` 는 절이 아니다.
검사: `sero.formats.skill_md.validate_skill_md_format`, 스킬 폴더 검증(`validate_skill`)과 단독 `SKILL.md` 파일 검증에서 실행.
`render_skill_md`(C-7 변환기)는 이 형식으로 생성한다. 기존 한국어 절 이름은 매핑됨: 적용 조건 → Goal, 조사 흐름 → Workflow,
실행 규칙 → Synthesize Findings(승인 관련은 Recommended Remediation), 관계 → Topology.

## 2. 도구 등급과 역할별 허용 도구

`catalog/tools.yaml` 도구마다 `access: read|write`(대상 시스템을 바꾸는가), `load: low|medium|high`(부하 등급, 생략 시 read·low).
`kind: read` 도구는 `access: read` 여야 한다(`schemas/tools.schema.json`). 모델: `sero.contracts.tools.ToolSpec`.

`catalog/roles.yaml`(`schemas/roles.schema.json`): 역할 `collector`·`analyzer`·`verifier` 를 모두 정의하고 각각 `tools`(허용 도구 ID)와
선택 `max_load` 를 둔다. 검증 `sero.formats.roles.validate_roles(data, tool_registry)`:
`ROLE_TOOL_UNKNOWN`(레지스트리에 없는 도구), `ROLE_TOOL_WRITE`(쓰기/조치 도구 금지 — 조사 Agent 는 조회만),
`ROLE_ANALYZER_TOOLS`(analyzer 는 도구 없음), `ROLE_LOAD_EXCEEDED`(도구 부하 > 역할 `max_load`), `ROLE_MISSING`, `ROLE_DUPLICATE`.
런타임 질의: `load_roles().is_allowed(role, tool_id)`.

## 3. 원인 판정 (지지·반대·기각)

진단 출력(`schemas/diagnosis.schema.json`)의 원인 `status` 에 `refuted`(반대 근거로 기각), `remediated`(조치 후 복구 확인)가 추가됐다
(기존 `confirmed|inferred|unresolved` 유지, 종결 유형 `closure` 와 별개). 원인마다 `verdicts` 를 시간순으로 쌓는다.

```json
{"verdict": "refute", "by": "collector", "reason": "배포 이후 오류율 변화 없음", "evidence_links": ["evt:e-104"]}
```

- `verdict`: `support|refute`, `by`: 역할 또는 에이전트 ID, `reason`: refute 는 필수.
- `evidence_links` 에 근거 이벤트 ID(`evt:<id>`)가 하나 이상 있어야 한다 — 없으면 `DX_VERDICT_NO_EVIDENCE`(오류).
- `refuted` 원인에는 사유가 있는 refute 판정이 있어야 한다(`DX_REFUTED_NO_REASON`). `confirmed`/`remediated` 인데 마지막 판정이 refute 면 경고 `DX_VERDICT_CONFLICT`.
- `remediated` 도 `confirmed` 처럼 `evidence_links` 가 필요하다. 지지 원인이 여럿이면 `causes` 에 모두 기록한다(다중 원인).

## 4. 위험 명령 차단 규칙 (임시값, D-8 합의 전)

`catalog/guardrails.yaml`(`schemas/guardrails.schema.json`)의 규칙: `id`(`gr.*`), `category`(`recursive_delete|resource_delete|data_drop|force_push`),
`pattern`(문자열/인자 값 정규식), `action_pattern`(조치 이름 정규식), `reason`(차단 사유), `severity`(`block` 기본|`warn`), `examples`/`safe_examples`(시험이 확인).
초기 규칙: `rm -r/-rf`, `kubectl delete`·delete 계열 조치 이름, `DROP TABLE|DATABASE|SCHEMA`·`TRUNCATE TABLE`, `git push --force/-f`.

검사 `sero.formats.guardrails`: `check_text(문자열)`, `check_action(조치명, args)`(중첩 인자의 모든 문자열 값) → `GuardrailMatch`(규칙·범주·사유·일치 문구),
`blocked()` 로 차단 대상만, `guardrail_issues()` 로 `GUARDRAIL_BLOCKED`(error)/`GUARDRAIL_WARN`(warning) 이슈로 변환한다.
패턴·범주는 D-8(조치 레지스트리) 담당과 합의하면 바뀔 수 있다. 런북 등록 거부(C-5)가 이 검사를 사용한다.

CLI: `tools/validate.py` 는 `SKILL.md`·`roles.yaml`·`guardrails.yaml` 단독 파일과 `*.json` 진단을 검증한다.
