# C-9. 스킬 검토·버전 관리

## 목적
검토한 대응 절차만 실행에 사용한다.

## 기능 내용
스킬 폴더 1개를 버전 단위로 draft → reviewed → active → deprecated 상태와 버전 이력을 관리한다. 변경 내용에 따라 MAJOR·MINOR·PATCH를 매겨 검토 강도를 다르게 하고, (스킬 id, 프로파일)마다 active는 하나만 둔다. 저장은 Git(PR = 개선안, merge = 검토 완료, 태그 = 버전)을 권장한다.

## 작업
- [x] 검토 상태 정의: draft·reviewed·active·deprecated와 전이 규칙. C-8 생성·F 개선 루프 산출물은 무조건 draft
- [x] 버전 등급 기준: MAJOR(적용 범위·입출력 계약·조치 추가/삭제·승인 등급·복구 기준, 리드급 검토 + replay) / MINOR(확인 노드·분기·근거 신호 추가, 담당자 검토 + replay) / PATCH(문구·동일 의미 쿼리, 스키마 검증)
- [x] diff로 버전 등급을 자동 제안하는 판정기
- [x] 버전 저장·조회 구현
- [x] 활성 버전 선택 확인: 활성 버전 조회 API (실행기는 이 API만 사용)
- [x] 검토 기록: 검토자, 결정, 사유, 근거 diff, replay 결과
- [x] 원천 런북 커밋 기록, 런북 변경 시 연결 스킬에 "원천 변경됨" 표시 후 C-10 실행
- [x] 반복 승격 규칙: 에이전트 궤적이 같은 경로로 N회 수렴하면 skill.yaml 캐시 승격 제안(draft) — [P2] — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_
**변경안 v2 (2026-10-16)**
- [x] [P2] SKILL.md 와 skill.yaml 을 한 버전 단위로 묶고 last_updated·검토 기록 연결 — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- C-6. 런북·스킬 형식 정의
- C-5. 런북 등록·조회·수정

## 완료 기준
- [x] 검토 완료된 활성 버전만 실행 대상으로 제공한다.
- [x] 이전 버전과 검토 이력을 조회한다.
- [x] [P2] 에이전트 궤적에서 승격한 스킬이 draft 로 들어오고 재시험 통과 전 활성화되지 않는다. — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Git(권장) 또는 DB, FastAPI, 스키마 검증

## 결과물
버전 관리 기능, 활성 버전 조회 API, 검토 기록

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `C-9-skill-review-version`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 12건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/lifecycle/`(states·grade·versions·promotion), 원천 변경 표시 `sero/runbooks/service.py`, `test_lifecycle.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).
