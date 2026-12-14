# D-3. 스킬 기반 조사 실행

## 목적
정해진 대응 절차에 따라 조사한다.

## 기능 내용
오케스트레이터가 사건을 조사 단위로 나눠 역할 에이전트(수집·분석·검증)에 맡기고 결과를 모은다(F-077). 캐시 적중이면 skill.yaml 그래프를 따라가는 결정론적 상태 기계를 빠른 경로로 실행한다(check 는 읽기 도구 호출, decide 는 코드가 조건식 평가 — 근거가 없으면 미해결 → escalate, act 는 조치를 실행하지 않고 조치안을 만들어 E 단계로). 모든 도구 호출은 게이트웨이(D-8 단일 지점)를 지나고, 게이트웨이가 _meta(incident_id·run_id)를 붙이며 테스트베드 호출 규칙(시작 하한·구간·namespace)을 강제한다(F-084).

## 작업
- [x] 실행 상태·분기 구현: selected → investigating → proposing → handed_off / escalated / stopped / closed
- [x] 노드 실행기: check(어댑터 호출 + interpret, 원시 로그·알럿은 비신뢰 입력으로 감쌈), decide(조건식 평가, 키 누락 시 미해결), act(조치안 + 승인 해시 대상 생성), escalate(담당자·사유·근거 전달)
- [x] 도구 호출 연결: D-1 읽기 도구, 일시 오류 1회 재시도 후 on_error 또는 escalate _(D-1 은 스텁·시뮬레이터·실환경 제안 어댑터·테스트베드 MCP 로 연결)_
- [x] 중단·종료 조건 확인: 최대 단계 수·도구 호출 수·제한 시간·토큰 예산, 같은 노드 재방문 상한, 초과 시 부분 기록 남기고 정지
- [ ] 노드 이벤트 기록(입력, 도구 요청·실제 결과, out 값, 선택 엣지와 평가한 조건식)과 OTel 스팬 연결 (B-12 저장 형식과 합의) — ⏳ _임시 결정 A5 — 검토 대기(`docs/devlog/v2-p2-review.md`)_
- [x] 진단 출력 생성: 원인 후보·근거 링크·반대 근거·상태 (D-9 LLM 설정 사용)
- [ ] 조치 실행 모드 3종(suggest·approve·policy-auto)과 정책 범위 검사, 사후 조건 실패 시 approve 전환 — 모드 정책은 팀·멘토 합의 필요 — ⏳ _임시 결정 A6 — 검토 대기(`docs/devlog/v2-p2-review.md`)_
- [x] 시험: C-1~C-4 정상 실행 / 도구 지연으로 한도 초과 / 필수 키 누락 / 도구 오류 / 로그에 지시문을 심은 인젝션 사례
**변경안 v2 (2026-10-16)**
- [x] [P0] 오케스트레이터 최소 골격 + 실행 문맥(F-084): incident_id(B-10)·run_id(실행마다 발급)·RUN_STARTED_AT 보유, 수집·검증 에이전트에는 조회 가능 시작 시각만 읽기 전용으로
- [x] [P0] MCP 게이트웨이: 테스트베드 도구 5개, _meta 자동 부착, 호출 규칙 사전 검사(시작 하한·구간 3시간·step 15초·namespace), SERO_RULE → rule_violation, 30초 차단 (D-1·D-8 협의)
- [x] [P0] 시간 창: [max(RUN_STARTED_AT + 구간 함수 길이, startsAt − 10분), 지금], 실행 이전 장기 기준선 사용 금지
- [x] [P0] verify(읽기 전용 테스트베드): 사건 구성원 모두 resolved + 해제 후 관찰 구간 재발 없음, 조치 제안은 승인 대기로 기록
- [x] [P0] MVP 최소 경로: 오케스트레이터 + 단일 조사 에이전트 + skill.yaml 빠른 경로
- [x] [P0] 로그(user_id·order_id 등)를 LLM 입력에 넣기 전 마스킹
- [x] [P0] 사건·에이전트별 토큰 집계, 사건당 상한 초과 시 부분 기록 후 정지(closure budget_exceeded)
- [x] [P2] 역할 분리: 수집(MCP 읽기 도구만) / 분석(도구 없음, 근거 이벤트만 입력) / 검증(읽기 도구 + 반례 탐색), 역할별 프롬프트·도구 권한 — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 조사 에이전트 3개 동시 실행(워크로드 상태 / 배포·설정 이력 / 의존 서비스) — 설정 누락 결함 추적 (F-081) — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 결론 합치기: 첫 참 채택 폐기, 지지 원인이 여럿이면 다중 원인, 충돌하면 F-3 conflicts_with 확인 후 escalate — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 반증 에이전트 + 판정: 반례부터 탐색, 다수결 + 기각권 — 기각 1건이면 사람 판단(verifier_veto), 근거 이벤트 ID 없는 기각은 무효 (F-079) — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] verify 범위 확장: 사건 영향 범위 전체(KG 이웃 불변식 + 발화 중 알럿 0건), confirmed/remediated 분리 (F-078) — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 시험: 2026-10-14 복합 장애(payment flag + product-catalog) 재해결 — 잔여 장애를 보고하는지 — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- D-1. 읽기 전용 조회 도구 제공
- D-2. 적용 가능한 스킬 선택
- D-9. LLM 연결 설정 관리
- B-12. 사건별 데이터 저장 (노드 이벤트 저장 형식)
- 테스트베드 규격 v1 (김재걸 「에이전트 인터페이스」·「MVP 시나리오」, sero-testbed 6fb7a91) — [P0]

## 완료 기준
- [x] 단계·도구 결과·판단 이력을 남긴다.
- [x] 종료 조건과 실행 한도에 따라 멈춘다.
- [x] [P0] MVP 2개를 빠른 경로와 에이전트 경로 모두로 통과하고, 모든 호출에 _meta 가 붙으며 서버 SERO_RULE 이 0건이다. _(가짜 서버 SERO_RULE 0 · 실제 테스트베드는 서버 검사 미구현이라 게이트웨이 기준 0, 실측 8/8)_
- [x] [P2] 복합 장애에서 두 원인을 찾거나 escalate 하고, 역할별 권한 밖 도구 호출이 차단되며, 예산 초과 시 정지한다. — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Python(오케스트레이터·상태 기계), MCP 클라이언트(streamable-http), LLM API, 스킬 실행 모듈, OpenTelemetry

## 결과물
조사 실행 코드, 실행 기록, 진단 출력 예시

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `D-3-skill-investigation`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 23건 · 남음 2건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/executor/`(한도·재시도·인젝션·승인 해시 시험 `test_executor.py`), 오케스트레이터·에이전트 `sero/agent/`, 게이트웨이 `sero/testbed/gateway.py`, 실측 8/8(`docs/devlog/v2-p0-card-split.md`)
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).
