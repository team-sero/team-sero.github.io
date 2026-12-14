# F-4. 운영 지식 검토·갱신

## 목적
현재 운영 상태와 저장된 지식의 차이를 관리한다.

## 기능 내용
참조 소실(broken)·리비전 변경(needs_review)·실행 결과 모순(needs_review) 같은 결정론적 신호로 오래된 지식을 표시하고, 사람이 검토한 새 버전으로만 갱신한다. 나이는 검토 신호가 아니라 가중치(마지막 성공 사용 기준 최근성 × 중요도)로만 쓰고, 불변식·프로파일 규칙·고심각도 지식은 감쇠에서 보호한다.

## 작업
- [x] 오래된 지식 판단 기준 정의: 판단 신호 3종과 판정 규칙 (broken은 실행 차단, needs_review는 경고와 함께 실행 허용)
- [x] 참조 추출기·검증기: 스킬·런북·프로파일의 외부 식별자(메트릭, 로그 템플릿, flag 키, 도구 ID, 워크로드)를 Prometheus·Loki·flagd·도구 레지스트리·K8s와 대조
- [x] 배포 이력 비교: B-4 배포·설정 이력으로 needs_review 표시
- [x] 지식 가중치와 고정 지식 규칙, 정리 후보 표시와 검토 후 삭제 경로
- [x] 검토·갱신 이력 저장: valid_from·valid_to, 이전 내용, 갱신 사유, 근거, 검토자 (런북·스킬은 C-9 PR, 지식 항목은 버전 기록)
- [x] negative test: 깨진 메트릭 이름, 없는 flag 키, 삭제된 워크로드를 넣어 검출 확인
- [x] C-6 골드패스 lint에 "값은 키로 참조" 규칙 추가
**변경안 v2 (2026-10-16)**
- [x] [P1] 참조 검증 대상에 테스트베드 추가: 지표 이름(Mimir)·로그 라벨(Loki)·도구 이름(MCP 도구 5개)·워크로드(order-api). flagd 키는 시뮬레이터 전용 — _`sero/kg/testbed_refs.py` TestbedResolver · `sero knowledge testbed` · `test_f4_testbed_refs.py`, 실측 k3d 21개 중 ok 18·판단 보류 3(Loki 없음 2, waiting_reason 시계열 없음) (2026-10-22)_
- [x] [P2] 판단 신호 추가: OWNER_CHANGED(소유자 변경), DEPENDENCY_MOVED(KG 호출 관계 변화) → needs_review — _`sero/kg/staleness.py` 기준선 비교(record_baseline·drift) · `test_f4_drift.py` (2026-10-22)_
- [x] [P2] 구성 드리프트 → 관련 스킬 needs_review — _2026-10-23 구현 — 검토 문서 Phase 7(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- F-1. 운영 지식그래프 구성
- B-4. 배포·설정 이력 조회
- D-8. 도구 등록·실행 범위 관리 (도구 레지스트리)

## 완료 기준
- [x] 현재 상태와 맞지 않는 지식을 표시한다.
- [x] 갱신 근거와 이전 내용의 이력을 조회한다.
- [x] [P2] 서비스 의존성·소유자를 바꾸면 관련 스킬이 needs_review 로 표시된다. — _`test_f4_drift.py` — 호출 관계 추가·런북 담당 변경 시 needs_review (2026-10-22)_

## 기술 스택
후보: Git, F-1 그래프 저장소, 사건 DB, Prometheus·Loki·Kubernetes API

## 결과물
지식 검토·갱신 기능, 이력

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `F-4-knowledge-review`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 13건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/kg/staleness.py`(broken·needs_review, resolver 5종, REVISION_CHANGED), `LINT_HARDCODED_VALUE`, `test_knowledge.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).
