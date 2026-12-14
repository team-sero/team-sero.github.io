# F-1. 운영 지식그래프 구성

## 목적
사건과 관련된 운영 지식을 연결한다.

## 기능 내용
자원(Service·Workload·ConfigRevision·Invariant)·절차(Alert·Signal·Runbook·Skill·SkillNode·Profile)·경험(Incident·Execution·ToolCall·Action·Outcome) 3개 층의 관계를 저장한다. 그래프는 원본(Git, B-12, K8s·ArgoCD API)에서 결정론적으로 다시 만들 수 있는 파생물로 두고, LLM이 노드·관계를 직접 만들지 않는다. Pod는 사건에 묶인 스냅샷 근거로만 기록한다.

## 작업
- [x] 노드·관계 정의: 3개 층 노드와 주요 관계(part_of, running, affects, emits, applies_to, derived_from, contains, triggered_by, involves, ran, visited, at, resulted_in, calls), C-6 ID 체계와 맞춤
- [x] 근거·시점·버전 저장: 모든 관계에 source·observed_at·valid_from·valid_to·version·status(확인·추론·미해결)
- [x] 적재기 3종: Git(런북·스킬), B-12(사건·실행), K8s·ArgoCD(자원·리비전) _(K8s·ArgoCD 는 시뮬레이터 소스 — 실 어댑터는 B-4 이후 같은 프로토콜)_
- [x] 전체 재생성 스크립트: 지우고 다시 만들어도 같은 결과인지 확인
- [x] 기준 질의 4개: 사건 관련 자원·리비전·스킬 / 실행된 스킬 버전·노드·도구·결과 / 관계의 원본·시각·유효 기간·버전 / 불변식을 위협하는 서비스와 보호 스킬
- [x] 예제 사건 연결: OTel Demo cart 장애 주입 사건 1건 적재해 질의 1~3 확인 _(시뮬레이터 cart 장애)_
**변경안 v2 (2026-10-16)**
- [x] [P0] 테스트베드 서비스 노드: order-api(baemin)·Postgres, 결제사는 호출 관계만 둔 관측 불가 외부 의존(observable: false), 장애 원인 정보는 넣지 않음
- [x] [P2] 조사 범위 질의: 사건 서비스의 호출 상·하위 이웃과 그 이웃의 발화 알럿 (D-2 사건 묶기, D-3 verify 범위) — _`sero/kg/scope.py` investigation_scope · `sero kg query scope` · `test_f1_scope.py` (2026-10-22)_
- [x] [P2] 선언(Git·ArgoCD desired) ↔ 실제(K8s live) 구성 비교, 어긋남을 drift 관계로 기록 — _2026-10-23 구현 — 검토 문서 Phase 7(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] Commit·PullRequest 노드(ConfigRevision —derived_from→ Commit —part_of→ PR) — _2026-10-23 구현 — 검토 문서 Phase 7(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] Owner/Team 노드, 서브그래프를 SKILL.md 형식 컨텍스트로 렌더링하는 질의 — _2026-10-23 구현 — 검토 문서 Phase 7(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- C-6. 런북·스킬 형식 정의
- B-12. 사건별 데이터 저장
- B-4. 배포·설정 이력 조회

## 완료 기준
- [x] 사건의 관련 자원과 절차를 조회한다.
- [x] 관계의 근거·유효 시점·버전을 확인한다.
- [x] [P0] 테스트베드 사건에서 order-api 와 의존 관계를 조회한다.
- [x] [P2] 사건에서 이웃 서비스·결함 커밋·드리프트를 조회한다. — _2026-10-23 구현 — 검토 문서 Phase 7(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Python, 관계형 DB의 노드·엣지 테이블(MVP, 질의가 복잡해지면 그래프 DB로 이전)

## 결과물
그래프 모델, 저장·조회 코드

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `F-1-knowledge-graph`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 15건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/kg/`(3층·출처 속성·결정적 재생성·질의 4종, `test_kg.py`), 테스트베드 토폴로지 `catalog/topology/testbed.yaml`·`test_f1_testbed.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).
