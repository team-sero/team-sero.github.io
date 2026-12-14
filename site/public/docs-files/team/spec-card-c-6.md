
## 목표 <!-- goal -->

C-6은 런북·스킬 형식(JSON Schema, 검증기, 예제, 어휘집, 진단 출력 스키마)을 정의하는 sero-agent 신규 산출물 작업이다. 현재 색인의 sero-agent 스펙에는 schemas/·tools/validate.py·examples/ 스펙이 없어 sero-agent 쪽은 신규 추가가 중심이다. 어휘집이 참조하는 알럿 이름은 sero-testbed 의 구현(OrderApiCpuHigh, OrderApiPodRestarting)과 맞춰야 한다. 테스트베드 규격 v1 선행과 MCP 도구 5개·SERO_RULE 등 v2 항목은 근거가 없어 확정할 수 없다.

## 범위 <!-- scope -->

- `raw/sero-agent/specs/root` — schemas/runbook.schema.json, schemas/skill.schema.json, examples/(pod-restart 런북·스킬 1쌍) 등 신규 산출물 추가. 현재 루트 스펙에는 해당 파일이 없다.
- `raw/sero-agent/specs/tools` — tools/validate.py 신규 추가: 필수 필드 검증(정의 안 된 노드 참조, 미사용 노드, from 누락, approval 없는 act 노드, verify 누락)과 골드패스 lint 규칙 구현. 기존 ai_review.py·sync_kanban.py 와는 별개 CLI.
- `raw/sero-agent/specs/tests` — 검증기용 단위 테스트 추가. 예제 통과와 필수 항목 누락 검출 확인. spec-check.yml 이 unittest discover 로 실행한다.
- `raw/sero-agent/specs/docs` — Signal 어휘집 v0, 진단 출력 스키마, 트레이스 속성과 조치 이벤트 4종, 위험 명령 패턴 등 형식 문서 추가.

## 제외 범위 <!-- out_of_scope -->



## 인터페이스·계약 변경 <!-- contracts -->



## 경계 조건 <!-- boundaries -->



## 확인 사항 결정 <!-- decisions -->

- [ ] C-6 과 김성언의 Skill 스키마 v1 사이 담당 필드 경계를 어디로 확정하는가?
  - 결정: 
- [ ] closure 4종(remediated·no_action·escalated·budget_exceeded)을 확정하는가? (김성언 합의, 선행 미완료)
  - 결정: 
- [ ] 테스트베드 규격 v1(김재걸 「에이전트 인터페이스」·「MVP 시나리오」)이 아직 확정되지 않았다면 레시피 5종과 mcp://grafana 도구 목록은 어떻게 고정하는가? (선행 미완료)
  - 결정: 
- [ ] SeroContainerCpuHigh 정규 이름을 알럿 규칙에 추가할지, 어휘집에서만 별칭으로 매핑할지?
  - 결정: 
- [ ] 네임스페이스 baemin 이 order-api 배포 스펙과 일치하는지 누가 확인하는가?
  - 결정: 
- [ ] 조치 이벤트 4종·트레이스 속성(skill_id·skill_version·node_id)의 B-12 합의 상태는?
  - 결정: 
- [ ] 위험 명령 패턴·차단 규칙 형식은 D-8 과 어떤 경계로 나누는가?
  - 결정: 
- [ ] 검증기·스키마를 sero-agent 의 어느 경로에 두고 spec-check CI 에 넣을 것인가?
  - 결정: 
- [ ] pod-restart 예제의 재시작 임계(1.5 초과 vs 요약 '2번 이상')를 어느 쪽 기준으로 키 참조할 것인가?
  - 결정:

## 보존할 구현 맥락 <!-- preserve -->



## 검증 계획 <!-- verify -->



## 구현 기록(자동) <!-- tracking -->

_자동 갱신 — 카드 C-6 의 PR·직접 커밋·일지·CI 를 모은 칸. 사람이 고치지 않는다(다음 갱신에서 바뀜)._

**진행 상태**: 병합됨

**PR**
- [sero-agent#36](https://github.com/team-sero/sero-agent/pull/36) feat(C-6): 런북·스킬 형식 + 공통 기반 + 테스트베드 경계 형식(변경안 v2) — merged · 변경 파일 440
- [sero-agent#48](https://github.com/team-sero/sero-agent/pull/48) feat(C-6·D-3·D-9·F-1): 실행 문맥 v2.1·LangSmith·claude CLI 공급자·프로파일 상한·KG 조직 맥락 — merged · 변경 파일 57
- [sero-agent#49](https://github.com/team-sero/sero-agent/pull/49) feat(C-6·D-3 A2): 진단 형식 A2(위치·영향·어휘·상태) + 다중 경로 실행 연결 — merged · 변경 파일 41

**계획 vs 실제**

| 모듈 | 계획(사전 영향도) | 실제 변경 |
|---|---|---|
| `sero-agent/catalog__skills` | ✓ | — |
| `sero-agent/docs__runbooks` | ✓ | — |
| 계획에 없던 모듈 35곳 | — | PR 파일 538개 (catalog__seeds, tests, docs__cards, sero__contracts, sero__formats …) |

**결정 후보(일지)** — 확정은 '확인 사항 결정' 칸에 사람이 옮긴다
- 2026-10-19 17:11 · 조회 시작 하한은 누구 기준인가 → **우리 실행이 아니라 테스트베드 실행 시작** (이유: 규격 문서의 예시와 맞음)
- 2026-10-19 17:11 · 조회할 수 없는 값이 있으면 → **'확인된 경우에만' 그 원인을 배제** (이유: 모르는 값을 근거로 쓰지 않게)
- 2026-10-19 18:30 · 검증 중 작은 시험 수정 → **같은 커밋에 모음** (이유: 일지 항목이 너무 늘지 않게)
- 2026-10-22 19:03 · 왜 초안(draft)인가 → **검토 시작 시점은 사용자가 정함** (이유: 준비 완료로 올리면 AI 리뷰가 바로 돌아 비용 발생)
- 2026-10-22 21:41 · 도구 부하 등급·역할 권한 값 → **임시값으로 둠** (이유: 재걸 님 카드(D-1·D-8)와 합의 전)
- 2026-10-23 12:20 · 8010 포트가 사용 중 → **8011 에서 따로 띄움** (이유: 다른 곳에서 쓰는 수신기를 건드리지 않음)

**관련 일지** 이 카드가 주제 5건 · 언급만 17건 — 최근: 10-22 MVP PR 11개를 초안으로 올림 · 10-22 AI 가 쓸 수 있는 도구와 금지 명령을 역할별로 정함 · 10-23 스택 첫 단계 시험을 고치고 실제 환경에서 재확인
