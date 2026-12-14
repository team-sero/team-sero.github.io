# F-6. 런북 재작성·스킬 개선안 생성

## 목적
발견한 개선점을 대응 절차에 반영한다.

## 기능 내용
F-5 묶음을 스킬 그래프에 대한 구조화된 수정 연산(add_check, update_condition, update_action, add_branch, remove_node, update_instruction)으로 바꾸고, 같은 연산을 런북 절과 스킬에 동시에 적용한 초안을 만든다. 계획 밖 위치를 건드린 초안은 거부하고(최소 수정), C-10으로 두 문서가 일치하는지 확인한 뒤 draft PR로 저장한다. MVP는 개선안 후보 1개만 만든다.

## 작업
- [x] 개선 항목 반영: F-5 묶음 → 개선 계획(위치·연산·근거·기대 효과·위험도)
- [x] 수정 연산 6종 스키마와 적용기 (스킬·런북 양쪽, from 앵커로 런북 절 매칭)
- [x] 문서·스킬 초안 생성: LLM 출력은 연산 스키마로 제한
- [x] 최소 수정 검증기: 계획 밖 위치 수정 시 거부, remove_node는 높은 위험도 + G-8 퇴행 시험 필수
- [x] C-10 검사, 불일치 시 저장하지 않고 검토 항목 반환
- [x] 이전 버전과 비교: 런북 diff, skill.yaml diff, 변경표(연산 ↔ 근거 ↔ 기대 효과 ↔ 위험도), C-9 버전 등급 제안, 퇴행 시험 대상 목록
- [x] draft PR 저장 (활성 버전 유지) — [P2] GitHub 재발방지 PR(변경표·근거·회고 링크, 머지는 사람), 쓰기 권한 전에는 LocalReviewProvider 로 본문까지 (F-082) — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_
- [x] 시험: F-5 결함 스킬 5종에 올바른 연산이 나오는지, 계획 밖 수정이 거부되는지
**변경안 v2 (2026-10-16)**
- [x] [P2] 회고 문서 자동 생성(F-5 묶음 기반, 근거 이벤트 링크) — _`sero/improve/retro_doc.py` render_retro · `ImprovementService.retro` → `retros/<사건>.md` · `sero improve retro` (2026-10-22)_
- [x] [P2] 에이전트 조사 보고서 → SKILL.md 개선안 — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 드리프트 복구안(선언 구성으로 되돌리는 PR) 생성 — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- F-5. 대응 결과에서 개선점 추출
- C-7. 런북 스킬 변환
- C-10. 런북·스킬 일관성 검사

## 완료 기준
- [x] 수정 내용·이유·근거를 비교할 수 있다.
- [x] 런북과 스킬의 개선안을 검토 전 초안으로 저장한다.
- [x] [P2] 연쇄 장애 1건에서 회고 문서와 재발방지 PR 초안이 생성된다. — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: LLM API, Markdown, YAML, Git(PR)

## 결과물
런북·스킬 개선 초안, 비교 결과

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `F-6-improvement-draft`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 14건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/improve/ops.py`·`rewrite.py`(연산 6종·최소 수정 검증·C-10), `test_improve.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).
