# C-1. [Alert 1] Pod 재시작 대응 런북 작성

## 목적
반복 재시작 원인에 맞는 대응 절차를 정리한다.

## 기능 내용
종료 사유·exit code·재시작 시점과 최근 배포·sync 이력·종료 직전 메모리 추세·요청량·프로브 설정·의존 서비스 상태를 확인하고, 원인별 조사·조치(GitOps PR 템플릿)·전달 기준과 불변식 기반 복구 확인을 제시한다. kube-prometheus 공식 런북(KubePodCrashLooping 등)을 시드로 쓴다. 테스트베드 MVP 에서는 규격 v1 지표(재시작 수·종료 사유·메모리·CPU·배포 어노테이션·로그)로 판단하고, 조회할 수 없는 신호는 미확인으로 둔다.

## 작업
- [x] 시드 정리: KubePodCrashLooping·KubeContainerWaiting·KubePodNotReady, 출처 표기
- [x] 확인 순서 작성: 종료 사유·exit code → 재시작 시점과 최근 배포·sync 이력 비교 → 종료 직전 메모리 추세 → 요청량 → 프로브 설정 → 의존 서비스 상태
- [x] 원인별 분기 정의 (분기마다 판단 근거 신호 명시)
  - OOMKilled + 사용량 점진 상승(누수 의심) → 상향 대신 개발자 전달
  - OOMKilled + 요청 급증 → 스케일 아웃 PR (조치량은 부하 비례, 아래 [P2])
  - limit이 평상시 사용량보다 낮음 → 리소스 PR
  - 배포 직후 오류 종료 → 롤백 PR
  - 프로브 실패 → 프로브 설정 PR
  - 의존성 대기 → 해당 서비스 런북으로 위임
- [x] 복구 확인: 보호 불변식이 정한 시간 동안 OK 유지 (명령 성공만으로 복구 판정하지 않음)
- [x] 재현 사례로 검토: A-8 시나리오 2개 이상 실행, 메모리 부족과 다른 원인이 서로 다른 분기로 가는지 표로 정리
**변경안 v2 (2026-10-16)**
- [x] [P0] 분기 "짧은 재시작 후 자연 회복": 종료 사유 Error(OOMKilled 아님)·메모리 limit 대비 여유·직전 배포 없음·알럿 뒤 추가 재시작 없음 → 조치 없음(closure no_action), 사건 구성원이 모두 resolved 되면 종결, 재발하면 escalate
- [x] [P0] 확인 순서를 테스트베드 v1 지표로: 10분 재시작 수 → 마지막 종료 사유 → 메모리 사용률(limit 대비) → CPU 사용률 → 배포 어노테이션 → 로그(error_type). exit code·liveness 실패·waiting reason 은 unknown, 조회 불가 신호만으로 분기를 고르지 않음
- [x] [P0] 알럿 `OrderApiPodRestarting` 은 어휘집 별칭으로 `SeroPodRestartLoop` 에 연결 (F-083)
- [x] [P2] "OOMKilled + 요청 급증" 조치량: 레플리카 = ceil(현재 replicas × 부하 비율 × 여유율), v1 부하 비율 = max(CPU, 메모리 사용률) ÷ 목표 사용률, 쿼터·상한(E-2) 초과 시 escalate — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 분기 "새 리비전이 없는 ConfigMap·Secret 참조(CreateContainerConfigError)" → 롤백 PR 또는 설정 담당 전달 (테스트베드는 waiting_reason 수집 확인 후) — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] SKILL.md 섹션: Service Ownership(서비스별 소유자·온콜·에스컬레이션), 알려진 장애 패턴 — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- A-8. 장애 시나리오·초기화 관리
- B-3. Kubernetes 상태·이벤트 조회
- C-6. 런북·스킬 형식 정의
- 테스트베드 규격 v1 (김재걸 「에이전트 인터페이스」·「MVP 시나리오」, sero-testbed 6fb7a91) — [P0]

## 완료 기준
- [x] 메모리 부족과 다른 종료 원인을 구분한다.
- [x] 메모리 상향을 무조건 권하지 않고 근거별 조치를 안내한다.
- [x] [P0] MVP 짧은 재시작에서 조치 없이 확인만 하고, 모든 구성원이 resolved 된 뒤 종결한다(5회 반복, 오답 조치 0건).
- [x] [P2] 부하 배수 ×2~×10 에서 조치량이 부하에 비례하거나, 상한을 넘으면 사람에게 넘긴다. — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Markdown(YAML frontmatter), Git, kube-prometheus 런북, Kubernetes 운영 자료

## 결과물
재시작 대응 런북, 재현 사례 검토표

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `C-1-pod-restart-runbook`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 15건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `catalog/runbooks/rb.pod-restart.md`·`catalog/skills/sk.pod-restart/`, 재현표 `docs/reviews/C-1-replay.md`, `test_c1_testbed.py`, MVP 짧은 재시작 가짜 5/5 + 실제 테스트베드 실측
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).
