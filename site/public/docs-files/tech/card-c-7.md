# C-7. 런북 스킬 변환

## 목적
문서의 대응 절차를 에이전트가 실행할 수 있게 구조화한다.

## 기능 내용
런북을 두 갈래로 나눈다. 절차(확인 순서·분기·조치·승인·복구 기준)는 조사 단계·도구 입력·분기 조건을 가진 스킬 초안(skill.yaml·SKILL.md)으로, 지식(프로파일·불변식·장애 패턴·지표 해석)은 지식베이스 항목으로 변환한다. 같은 런북 앵커에서 skill.yaml(빠른 경로)과 SKILL.md(에이전트 절차)를 함께 만든다.

## 작업
- [x] 변환 입력·출력 정의: 런북 md + 도구 레지스트리(D-8) → skill.yaml, SKILL.md, review_items.json
- [x] 결정적 파서(frontmatter·절)와 LLM 추출(분기 조건·도구 매핑, JSON 출력 강제) 분리 구현
- [x] 도구·단계 연결: 미등록 도구와 불명확한 조건은 검토 항목으로 남김
- [x] 지식 항목(프로파일·불변식 관계·장애 패턴) 별도 적재
- [x] 스키마 검증 → C-10 비교 → 검토 항목 생성
- [x] 원문과 초안 비교: C-1~C-4 런북 4개를 변환해 사람이 쓴 스킬과 비교
**변경안 v2 (2026-10-16)**
- [x] [P0] 도구 매핑 대상: 내부 레지스트리 → 테스트베드 MCP 도구 5개 + 레시피, 매핑 안 되는 도구(k8s·argocd·flagd·tempo·deps)는 v1 unavailable 검토 항목
- [x] [P2] skill.yaml + SKILL.md 동시 생성(같은 from 앵커) — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] HolmesGPT 마이그레이션 호환: 런북 카탈로그 → 런북별 디렉터리 + SKILL.md(원문 보존) — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- C-5. 런북 등록·조회·수정
- C-6. 런북·스킬 형식 정의
- D-8. 도구 등록·실행 범위 관리

## 완료 기준
- [x] 원문의 조사 절차와 분기를 스킬에 반영한다.
- [x] 연결되지 않은 도구·불명확한 조건을 검토 항목으로 남긴다.
- [x] [P0] C-1·C-2 런북 변환 결과의 check 가 모두 레시피 또는 unavailable 로 매핑된다.
- [x] [P2] C-1~C-4 에서 두 형식이 생성되고 C-10 으로 일치를 확인한다. — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: LLM API, YAML, JSON Schema 검증, Python 파서

## 결과물
변환 코드, 스킬 초안, 비교 결과

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `C-7-runbook-skill-convert`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 13건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/convert/`(결정적 파서 + LLM 추출 분리, 검토 항목, 지식 적재), `docs/reports/C-7-compare.md`, `sero/convert/testbed.py`·`test_c7_testbed.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).
