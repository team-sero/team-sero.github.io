# C-2. [Alert 2] 자원 사용량 대응 런북 작성

## 목적
높은 자원 사용량의 원인과 영향을 조사한다.

## 기능 내용
CPU·메모리·스로틀링과 요청량, 지연·오류율을 같은 시간 축으로 확인해 요청 증가·앱 동작(누수·캐시)·설정 한계·영향 없음(노이즈)을 구분한다. OTel Demo 메모리 누수 시나리오(recommendation cache)와 kube-prometheus 자원 런북을 시드로 쓴다. 테스트베드 Alert 2(`OrderApiCpuHigh`, limit 대비 CPU 사용률)는 v1 에 영향 지표(요청량·지연·오류율)가 없으므로, 영향 미확인을 '영향 없음(노이즈)'으로 읽지 않는다.

## 작업
- [x] 시드 정리: OTel Demo recommendation cache 시나리오 + CPUThrottlingHigh·KubeHpaMaxedOut·Memory/CPU Overcommit
- [x] 조사 항목 작성: 자원과 요청량, 지연·오류율을 같은 시간 축으로 확인
- [x] 원인·영향별 분기 정의
  - 요청 증가에 비례 / 요청과 무관한 증가(누수·캐시) / 설정 한계(limit·HPA max) / 서비스 영향 없음(노이즈 알럿 → 알럿 튜닝 제안, 영향 지표가 unknown 이면 금지)
- [x] Jaeger 기준 시나리오를 Tempo(TraceQL)·Prometheus 쿼리 예시로 옮김 (B-2 메트릭 이름 확정 후) _(TraceQL 로 옮김 — B-2 메트릭 이름 확정 시 재확인)_
- [x] 복구·전달 기준 작성: 조치 제안, 담당자 전달 기준, 불변식 기반 복구 확인
**변경안 v2 (2026-10-16)**
- [x] [P0] 정규 알럿 `SeroContainerCpuHigh`(resource-usage) 추가, 별칭 `OrderApiCpuHigh` (F-083)
- [x] [P0] 분기 "CPU 사용률 높음 → 용량 부족": 여러 파드가 같은 시간대에 limit 근처·재시작 없음·메모리 변화 없음·직전 배포 없음 → 레플리카 증가(상한 4) 또는 CPU limit 상향 제안, 이미 해제됐으면 확인 후 용량 검토로 기록
- [x] [P0] 노이즈 분기: 영향 지표가 unknown 이면 노이즈 금지. 스로틀링 비율은 보조 근거(낮아도 용량 부족을 배제하지 않음)
- [x] [P2] 노이즈 근거 신호에 `hpa_maxed == false`, HPA max 분기 레플리카를 C-1 과 같은 부하 비례 식으로 — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] limit 상향 조치 인자: limit 과 request 를 함께 제시(request ≤ limit), 계산식·근거 명시 — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- A-8. 장애 시나리오·초기화 관리
- B-2. 서비스·자원 메트릭 수집
- C-6. 런북·스킬 형식 정의
- 테스트베드 규격 v1 (김재걸 「에이전트 인터페이스」·「MVP 시나리오」, sero-testbed 6fb7a91) — [P0]

## 완료 기준
- [x] 자원 수치와 서비스 영향을 함께 확인한다.
- [x] 조치 제안과 담당자 전달 기준이 명시된다.
- [x] [P0] MVP CPU 과부하에서 용량 부족으로 판단하고 레플리카 증가 또는 CPU limit 상향을 제안한다(5회 반복, 롤백·재시작·메모리 limit 상향 0건, 파드가 어긋나게 넘어도 한 사건).
- [x] [P2] 용량 부족(HPA max)과 노이즈를 요청 배수 ×1.5~×6 에서 구분한다. — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Markdown(YAML frontmatter), Git, Prometheus·TraceQL 조회 예시, OTel Demo 시나리오

## 결과물
자원 사용량 대응 런북

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `C-2-resource-usage-runbook`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 14건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `rb.resource-usage.md`·`sk.resource-usage/`, `docs/reviews/C-2-replay.md`, `test_c2_testbed.py`, MVP CPU 과부하 가짜 5/5(+P1 변형) + 실측
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).
