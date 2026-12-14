# C-5. 런북 등록·조회·수정

## 목적
운영자가 대응 문서를 관리한다.

## 기능 내용
런북 내용·적용 조건(alert·profile·service)·작성 근거를 등록하고 조회·수정한다. 원본은 Git에 두고 API는 그 위의 얇은 계층으로 둔다(저장소 결정 필요).

## 작업
- [x] 관리 API 구현: 등록, 조건 조회(alert·profile·service), 수정, 이력 조회
- [x] 적용 조건·문서 저장: 저장 방식 결정(Git 권장) 후 구현
- [x] 등록·수정 시 C-6 런북 스키마 검증, 수정 사유와 근거 필수
- [x] 수정 이력 확인: 이력 API에서 수정 전후 diff와 근거를 함께 반환
**변경안 v2 (2026-10-16)**
- [x] [P0] lint: frontmatter `alerts:` 는 어휘집 정규 이름만, 별칭 이름이면 경고 (F-083)
- [x] [P2] goldpath lint `severity=error` 가 있으면 등록·수정 거부 또는 status=draft + 차단 표시 (위험 명령 차단, 규칙 정의는 C-6) — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] frontmatter `owner` 를 서비스별 소유자 구조로 확장 — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 시험: 위험 명령(DROP·force push·리소스 삭제)을 조치로 적은 런북 등록 거부 — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- C-6. 런북·스킬 형식 정의

## 완료 기준
- [x] 조건에 맞는 런북을 조회한다.
- [x] 수정 전후 내용과 작성 근거를 확인한다.
- [x] [P2] 위험 명령을 조치로 적은 런북이 활성 상태로 등록되지 않는다. — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: FastAPI, Markdown, Git(권장) 또는 DB

## 결과물
런북 관리 API, 저장 구조

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `C-5-runbook-registry`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 11건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/runbooks/service.py`(사유·근거 필수, 이력 diff, `LINT_ALERT_ALIAS`), Git 저장소 백엔드, `test_runbooks.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).
