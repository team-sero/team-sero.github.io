# F-5. 대응 결과에서 개선점 추출

## 목적
실제 대응에서 부족했던 절차를 찾는다.

## 기능 내용
누락 확인·잘못된 분기·실패한 조치·불필요한 조회를 결정론적 규칙으로 실행 기록에서 찾고, 모든 항목에 실제 기록(이벤트 ID)을 근거로 단다. 지식 문제(knowledge_gap)와 실행 잡음(execution_noise)은 스킬 개선에서 분리한다. LLM은 요약과 수정 가설 작성에만 쓴다.

## 작업
- [x] 개선 유형 정의: missing_check, wrong_branch, failed_action, unnecessary_query, knowledge_gap(→ F-4), execution_noise(→ D-8·인프라)와 탐지 규칙
- [x] 대응 기록 분석: D-3 노드 이벤트, E 승인·거절·수정 기록, E-9 검증 결과, A-8 주입 기록(B-12에서 조회)
- [x] 규칙 엔진: 유형별 탐지, out 키 사용 여부 데이터 흐름 분석, 반복 호출 검출
- [x] 개선 이유·근거 연결: 항목 형식(위치, 결함 종류, 근거, 근거 출처 ground_truth·human_correction·rule_only, 빈도, 근거 수준)
- [x] 근거 수준 판정: 규칙 + 실제 기록 + 정답 또는 사람 수정이 있으면 충분, 운영 사건의 사람 수정은 같은 위치 2건 이상일 때만 충분
- [x] 스킬·위치·유형별 묶기와 대표 사례 선정 (F-6 입력)
- [x] 시험: check 노드 제거 / 분기 조건 반전 / 효과 없는 조치 / 쓰지 않는 조회 / 도구 지연 각각이 올바른 유형으로 잡히는지
**변경안 v2 (2026-10-16)**
- [x] [P1] 입력에 MVP 반복 실행 결과(오답·규격 위반) 추가 — _`sero/improve/mvp_input.py` items_from_mvp · `sero improve extract --mvp` · `test_f5_mvp_input.py` (2026-10-22)_
- [x] [P2] 입력에 에이전트 궤적·반증 결과·기각 기록 추가 — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 개선 유형 추가: premature_closure(잔여 알럿·이상이 남은 종결), insufficient_action(조치량 부족, 예: 레플리카 고정 계산) — _`extract.py` premature_closure·insufficient_action(상한·정답 인자·사람 증액·닫은 뒤 재발) · `test_f5_new_kinds.py` (2026-10-22)_
- [x] [P2] 회고 문서 입력 묶음 생성(타임라인·원인·근거·조치·잔여 위험) — _`sero/improve/retro.py` build_retro_input · `test_f5_retro.py` (2026-10-22)_
- [x] [P2] 시험: 2026-10-14 복합 장애·부하 ×6 사례가 각각 새 유형으로 잡히는지 — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- B-12. 사건별 데이터 저장
- E-9. 복구 검증
- E-1. 조치안 검토·승인·거절 (승인·수정 기록 형식)

## 완료 기준
- [x] 개선 항목별로 실제 기록을 제시한다.
- [x] 근거 부족한 제안은 추가 검토 항목으로 구분한다.
- [x] [P2] 성급한 종결과 조치량 부족이 별도 유형으로 잡힌다. — _`test_f5_new_kinds.py` (2026-10-22)_

## 기술 스택
후보: Python 규칙 엔진, LLM API, 사건 기록 검색

## 결과물
개선점 추출 기능, 개선 항목 목록

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `F-5-improvement-extract`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 15건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/improve/`(유형·근거 수준·묶기), `docs/reports/F-5-F-6-defects.md`, `test_f5_extract.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).
