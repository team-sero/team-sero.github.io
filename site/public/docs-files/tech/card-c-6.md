# C-6. 런북·스킬 형식 정의

## 목적
대응 절차를 일관된 형식으로 표현한다.

## 기능 내용
사람이 쓰는 런북(마크다운 + YAML frontmatter)과 에이전트가 실행하는 스킬(Agent Skills 폴더 + skill.yaml 그래프)의 2층 형식을 정의한다. 스킬은 적용 조건·입력·불러올 지식(context)·노드(check·decide·act·verify·escalate·record)·엣지 조건식·조치·승인·복구 기준(불변식)·출력·한도·관계를 갖고, 모든 노드는 런북의 어느 절에서 왔는지 출처(from)를 단다. 테스트베드 경계 형식(MCP 도구 참조·PromQL 레시피·결과 정규화·오류 분류)과 에이전트가 읽는 SKILL.md 형식을 함께 정의한다.

## 작업
- [x] 런북 형식 정의: frontmatter(id, title, alerts, services, profile, invariants, owner, sources, last_validated)와 필수 절(의미/영향/확인 순서/원인별 분기/조치/승인·전달 기준/복구 확인/미확인 사항) JSON Schema
- [x] skill.yaml 형식 정의: schema_version, applies_when, inputs, context, limits, nodes(kind·tool·out·from·interpret·on_error·max_autonomy·policy), edges(when), verify(maintains·postconditions·stable_for), approval(bind), outputs, telemetry, relations, escalate
- [x] 예제 런북·스킬 작성: pod-restart 1쌍, 검증기 통과 확인
- [x] 필수 필드 검증 규칙 작성: 정의 안 된 노드 참조, 미사용 노드, from 누락, approval 없는 act 노드, verify 누락을 오류로 처리
- [x] 골드패스(런북 작성 규칙)를 lint 규칙으로 정리 (분기마다 근거 신호, 조치는 등록된 이름만, 복구 확인 필수, 출처 없는 절차는 "미확인", 값은 키로 참조)
- [x] Signal 어휘집 v0: 알럿·메트릭·로그 템플릿·서비스 ID 정규화 규칙
- [ ] 트레이스 속성(skill_id·skill_version·node_id)과 조치 이벤트 4종(요청·승인·실행·검증) 정의 (B-12와 합의) — ⏳ _임시 결정 A1 — 검토 대기(`docs/devlog/v2-p2-review.md`)_
- [ ] 진단 출력 스키마: 원인 후보·근거 링크·반대 근거·다중 원인·상태(confirmed·remediated·inferred·unresolved·refuted, F-078)·종결 유형 closure(remediated·no_action·escalated·budget_exceeded, 김성언 합의 필요) — ⏳ _임시 결정 A2 — 검토 대기(`docs/devlog/v2-p2-review.md`)_
- [x] 비신뢰 입력 감싸기 규칙과 승인 해시 필드 정의
- [ ] 김성언의 Skill 스키마 v1·도메인 프로파일 스키마 v0와 필드 경계 합의 — ⏳ _임시 결정 A3 — 검토 대기(`docs/devlog/v2-p2-review.md`)_
**변경안 v2 (2026-10-16)**
- [x] [P0] 도구 참조 두 층: 에이전트 경로 `mcp://grafana/<tool>`(v1 도구 5개), skill.yaml check 는 레시피 ID(기존 읽기 도구 ID). 레시피 = (도구, 질의 템플릿, 시간 창 규칙, 출력 키), v1 에서 만들 수 없는 레시피는 unavailable → check 결과 unknown
- [x] [P0] 결과 정규화: 시각 RFC3339 UTC 통일(지표 초·로그 나노초 문자열·어노테이션 밀리초), 지표 값 문자열 → 숫자, 도구별 껍데기 제거, 로그 line 비신뢰 감싸기
- [x] [P0] 오류 분류에 `rule_violation`(SERO_RULE, 재시도 없이 질의 수정) 추가, 빈 결과(data: [])는 오류 아님
- [x] [P0] 근거 이벤트에 MCP 요청 id·_meta(incident_id·run_id)·질의 원문 기록
- [x] [P0] 어휘집: 알럿 별칭 `OrderApiPodRestarting`·`OrderApiCpuHigh`, 정규 이름 `SeroContainerCpuHigh`, 서비스 order-api·네임스페이스 baemin (F-083)
- [x] [P2] SKILL.md 에이전트 형식(HolmesGPT 참고): name·description·last_updated, Goal / Workflow / Synthesize Findings / Recommended Remediation / Service Ownership / Topology(KG 참조) / Known Failure Patterns — _2026-10-23 구현 — 검토 문서 Phase 3(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 도구별 read|write·부하 등급, 역할(collector·analyzer·verifier)별 허용 도구 목록 스키마 — _2026-10-23 구현 — 검토 문서 Phase 3(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 원인별 지지·반대 에이전트와 기각 사유(근거 이벤트 ID 필수, F-079) — _2026-10-23 구현 — 검토 문서 Phase 3(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 위험 명령 패턴(재귀 삭제·리소스 삭제·DROP·Force Push)과 차단 규칙 형식 (D-8 과 합의, F-080) — _2026-10-23 구현 — 검토 문서 Phase 3(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
없음. 입력·출력 형식과 작업 범위를 먼저 합의한다. (Skill 스키마 담당 경계를 팀 회의에서 확정)
- 테스트베드 규격 v1 (김재걸 「에이전트 인터페이스」·「MVP 시나리오」, sero-testbed 6fb7a91) — [P0]

## 완료 기준
- [x] 예제 절차를 정의한 형식으로 표현한다.
- [x] 필수 항목 누락을 검출한다.
- [x] [P0] MVP 2개의 진단 출력·근거 이벤트가 검증기를 통과하고, 레시피는 v1 규칙 사전 검사를 통과하거나 unavailable 로 표시된다.
- [x] [P2] 예제 SKILL.md·역할 권한·다중 원인 진단이 검증기를 통과한다. — _2026-10-23 구현 — 검토 문서 Phase 3(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Markdown, YAML, JSON Schema, Agent Skills 스펙, Python(검증기)

## 결과물
런북·스킬 스키마(schemas/runbook.schema.json, schemas/skill.schema.json), 검증기(tools/validate.py), 작성 예시(examples/)

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `C-6-runbook-skill-format`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 20건 · 남음 3건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `schemas/*.schema.json`, `sero/formats/`(검증 코드 NODE_UNDEFINED·NODE_UNREACHABLE·FROM_MISSING·ACT_APPROVAL_MISSING·VERIFY_MISSING), 골드패스 `sero/formats/lint.py`, `examples/pod-restart`, 테스트베드 경계 `sero/testbed/`(시험 `test_testbed_format.py`)
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).
