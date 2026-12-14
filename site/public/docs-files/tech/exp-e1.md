# E1 결과 — 2026-10-28 (사전 고정: docs/experiments/mvp-evidence.md)

- 원자료: `data/testbed-live/20261028T172934Z` (실제 테스트베드 k3d, 주입 6회: CPU 3 · 짧은 재시작 3, 같은 사건을 세 변형이 동시 조사)
- 모델: claude-sonnet-5-5(API), 누적 비용 $1.70
- 집계: `scripts/testbed/e1_report.py`

| 변형 | 통과 | 시나리오별 통과·원인 일치율 | '모름 근거' | 빈 지표 인용 | 단계 | 비용 |
|---|---|---|---|---|---|---|
| agent-ledger | 6/6 | cpu-overload: 3/3 · 일치 1.0 / short-restart: 3/3 · 일치 1.0 | 0 | 0 | [6, 11, 7, 9, 7, 10] | $0.8019 |
| agent-ledger-nop4 | 3/6 | cpu-overload: 3/3 · 일치 1.0 / short-restart: 0/3 · 일치 0.33 | 1 | 0 | [8, 11, 8, 11, 9, 12] | $0.9014 |
| cache | 6/6 | cpu-overload: 3/3 · 일치 1.0 / short-restart: 3/3 · 일치 1.0 | 0 | 0 | [0, 0, 0, 0, 0, 0] | $0.0 |

| 변형 | 사건 | 시나리오 | 원인 | 종결 | 통과 | 못 맞춘 항목 | 모름 근거 | 단계 | 비용 |
|---|---|---|---|---|---|---|---|---|---|
| cache | INC-20261028-001 | cpu-overload | cpu_capacity_shortage | escalated | O | - | 0 | 0 | $0.0 |
| cache | INC-20261028-002 | short-restart | transient_restart | no_action | O | - | 0 | 0 | $0.0 |
| cache | INC-20261028-003 | cpu-overload | cpu_capacity_shortage | escalated | O | - | 0 | 0 | $0.0 |
| cache | INC-20261028-004 | short-restart | transient_restart | no_action | O | - | 0 | 0 | $0.0 |
| cache | INC-20261028-005 | cpu-overload | cpu_capacity_shortage | escalated | O | - | 0 | 0 | $0.0 |
| cache | INC-20261028-006 | short-restart | transient_restart | no_action | O | - | 0 | 0 | $0.0 |
| agent-ledger | INC-20261028-001 | cpu-overload | cpu_capacity_shortage | escalated | O | - | 0 | 6 | $0.1133 |
| agent-ledger | INC-20261028-002 | short-restart | transient_restart | no_action | O | - | 0 | 11 | $0.1509 |
| agent-ledger | INC-20261028-003 | cpu-overload | cpu_capacity_shortage | escalated | O | - | 0 | 7 | $0.1313 |
| agent-ledger | INC-20261028-004 | short-restart | transient_restart | no_action | O | - | 0 | 9 | $0.1378 |
| agent-ledger | INC-20261028-005 | cpu-overload | cpu_capacity_shortage | escalated | O | - | 0 | 7 | $0.1235 |
| agent-ledger | INC-20261028-006 | short-restart | transient_restart | no_action | O | - | 0 | 10 | $0.1451 |
| agent-ledger-nop4 | INC-20261028-001 | cpu-overload | cpu_capacity_shortage | escalated | O | - | 0 | 8 | $0.1341 |
| agent-ledger-nop4 | INC-20261028-002 | short-restart | unknown_single_pod_restart | escalated | X | verdict, closure | 0 | 11 | $0.158 |
| agent-ledger-nop4 | INC-20261028-003 | cpu-overload | cpu_capacity_shortage | escalated | O | - | 1 | 8 | $0.1327 |
| agent-ledger-nop4 | INC-20261028-004 | short-restart | unknown_error_restart | escalated | X | verdict, closure | 0 | 11 | $0.1521 |
| agent-ledger-nop4 | INC-20261028-005 | cpu-overload | cpu_capacity_shortage | escalated | O | - | 0 | 9 | $0.1453 |
| agent-ledger-nop4 | INC-20261028-006 | short-restart | restart_cause_unknown | escalated | X | verdict, closure | 0 | 12 | $0.1792 |

## 판정(사전 기준)
- **H-E1a 규칙 효과**: agent-ledger 6/6 vs agent-ledger-nop4 3/6 — 차이 3건(기준 2건 이상) → **효과 있음**. 실패는 모두 짧은 재시작(3/3 실패), CPU 는 둘 다 3/3.
- **H-E1b**: agent-ledger '모름 근거' 0 → **충족**. (nop4 는 1건 — CPU 사건에서 실패 호출을 근거로 인용)
- **H-E1c**: cache 원인 일치율 1.0(두 시나리오) → **충족**.

## 실패 원인 (단계 기록에서 확인)
- nop4 재시작 사건은 누적 재시작 카운터를 읽어 앞 시나리오 재시작까지 '반복 재시작'으로 판단(예: "누적 재시작은 17:40Z 6회에서 18:00Z 8회로 늘었다") — 뺀 '신호 기간 규칙'이 막던 실패.
- 로그 저장소 조회 불가를 확인 못 한 근거로 보고 원인 미상으로 인계 — 뺀 '모름은 근거가 아님'이 막던 실패.
- 두 실패 모두 10-19 run2·run4 의 실패 모양과 같다.

## 한계
- 시나리오당 3회. 통계적 유의성은 주장하지 않는다.
- no_p4 에도 SKILL.md 의 known() 조건, 기록 요약의 '모름' 표기가 남아 있었다(조건 차이를 줄이는 쪽) — 그럼에도 차이가 났다.
