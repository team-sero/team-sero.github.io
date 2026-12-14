# D-2. 적용 가능한 스킬 선택

## 목적
사건에 적합한 대응 절차를 찾는다.

## 기능 내용
알럿·서비스·네임스페이스·프로파일을 Signal 어휘집으로 정규화한 뒤, 활성 스킬 중 적용 조건(applies_when·profile)과 필수 context 조회 가능 여부가 맞는 스킬을 결정론적 조건 매칭으로 선택한다. 더 구체적인 스킬을 우선하고, 맞는 스킬이 없으면 사유 코드와 후속 경로를 반환한다. 테스트베드 Grafana 웹훅 묶음(alerts[])을 받아 파드별 fingerprint 를 사건 구성원으로 관리하고, 선택 결과로 빠른 경로(skill.yaml)와 에이전트 조사(SKILL.md) 중 하나를 정한다.

## 작업
- [x] 선택 조건 정의
  - 입력 계약: B-10 사건 객체 → 정규화된 Signal (C-6 어휘집과 합의)
  - 순위 규칙: 더 많은 조건이 맞는 스킬 우선, 동률이면 선택하지 않고 AMBIGUOUS 반환
- [x] 스킬 조회·선택 구현: active 필터(C-9 API) → applies_when → profile → required context 확인
- [x] 출력 스키마: selected(skill_id, version), matched_conditions, rejected[{skill_id, reason}], no_match_reason
- [x] 맞는 스킬이 없을 때 사유 코드와 후속 경로
  - NO_ALERT_MATCH·PROFILE_MISMATCH → 스킬 밖 조사 에이전트(읽기 전용) + C-8 생성 요청
  - ONLY_DRAFT → 검토 대기 안내 / CONTEXT_UNAVAILABLE → 누락 항목 안내
  - AMBIGUOUS → 사람에게 선택 요청 / STALE_KNOWLEDGE → 깨진 참조 안내, F-4 검토 큐 등록
- [x] 선택 결과를 트레이스 속성으로 기록 (skill_id, skill_version, 선택 사유)
- [x] 일치·불일치 사례 시험: C-1~C-4 알럿별 일치 사례 4개 + 불일치 사례(알럿 없음, 프로파일 다름, draft만 존재, 필수 context 없음, 동률) 각 1개 이상, A-8 시나리오로 생성
**변경안 v2 (2026-10-16)**
- [x] [P0] 알럿 매칭: 테스트베드 알럿 이름(OrderApi*)을 어휘집 별칭으로 정규 이름에 연결 (F-083)
- [x] [P0] 웹훅 수신(B-10 실제 구현 전까지 스텁): alerts[] 를 하나씩 처리(최상위 status 무시), 사건 키 (정규 alertname, service, namespace), 구성원 = Grafana fingerprint → {pod, status, startsAt, endsAt, values}, 한 번의 발생 = fingerprint + startsAt, 모든 구성원 resolved 일 때만 종결, 5분·4시간 재전송은 병합 — 김성언 합의 필요
- [x] [P0] 선택 결과에 경로 결정: 캐시 적중(skill.yaml 빠른 경로) / 에이전트 조사(SKILL.md 참고), MVP 에서 두 경로 모두 시험
- [x] [P2] description 기반 LLM 선택: 조건 매칭 결과가 없을 때만 후보 제시(선택 근거 필수, 확정은 조건 매칭 또는 사람) — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 사건 묶기: 같은 시간 창에 KG 이웃 서비스에서 발화한 알럿을 한 조사 단위로 묶어 오케스트레이터에 전달 — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- C-9. 스킬 검토·버전 관리
- B-10. 알럿 수신·사건 관리
- C-6. 런북·스킬 형식 정의 (Signal 어휘집)
- 테스트베드 규격 v1 (김재걸 「에이전트 인터페이스」·「MVP 시나리오」, sero-testbed 6fb7a91) — [P0]

## 완료 기준
- [x] 선택한 스킬과 선택 근거를 제시한다.
- [x] 맞는 스킬이 없으면 그 이유를 안내한다.
- [x] [P0] CPU 과부하에서 파드 2개 알럿이 한 사건이 되고, 한 파드만 resolved 면 사건이 유지되며, 재전송이 새 사건을 만들지 않는다. MVP 알럿 2개가 맞는 런북으로 선택된다.
- [x] [P2] 복합 장애에서 두 서비스 알럿이 하나의 조사 단위로 묶인다. — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Python, 스킬 저장소(C-9 활성 버전 API), 조건 매칭

## 결과물
스킬 선택 기능, 선택 결과 예시, 일치·불일치 시험 결과표

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `D-2-skill-selection`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 15건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/selection/`(no_match_reason·동률·트레이스 속성), `docs/reviews/D-2-selection.md`, 웹훅 사건 `sero/testbed/webhook.py`·`test_d2_testbed.py`(실측 웹훅 픽스처 포함)
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).
