# C-4. [Alert 4] 배포 실패 대응 런북 작성

## 목적
배포 실패의 원인과 복원 절차를 정리한다.

## 기능 내용
Deployment 조건·이벤트(이미지 pull, 스케줄링, 쿼터)·새 ReplicaSet 준비 상태·ArgoCD 앱 상태와 직전 리비전 diff를 확인하고, 수정 또는 정상 버전 복원(git revert PR·ArgoCD 이전 리비전)을 안내한다. kube-prometheus 공식 런북을 시드로 쓰되 조치는 GitOps 기준으로 다시 쓴다.

## 작업
- [x] 시드 정리: KubeDeploymentReplicasMismatch·KubeDeploymentGenerationMismatch·KubeContainerWaiting(ImagePullBackOff)
- [x] 실패 원인 확인 순서 작성: Deployment 조건(Progressing=False·ProgressDeadlineExceeded, ReplicaFailure) → 이벤트 → 새 ReplicaSet 파드 readiness → ArgoCD 앱 상태와 직전 리비전 diff
- [x] 복원 조건 정의: 새 리비전에서만 실패하고 이전 리비전이 정상이면 git revert PR 또는 ArgoCD 이전 리비전 / 쿼터·노드 부족 등 클러스터 원인은 복원하지 않고 전달
- [x] 복구 확인 항목 작성: 목표 replicas 가용 + 보호 불변식이 정한 시간 동안 유지
- [x] ArgoCD 롤백 공식 절차 확인 후 반영
**변경안 v2 (2026-10-16)**
- [x] [P2] 확인 순서에 코드 추적 추가(저장소 MCP): 직전 리비전 diff → 커밋·PR(작성자·리뷰·변경 파일) → 오류 로그·트레이스와 변경 파일 대조 — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 복원 조건: ArgoCD 이전 리비전 + git revert PR 을 함께 쓰는 이유(selfHeal 되돌림 방지)와 하나만 써도 되는 조건 분리 — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 출력: 결함 커밋·PR 링크(회고·재발방지 PR 입력) — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_
- [ ] [P3] 테스트베드: 배포 근거는 get_annotations(tags deploy)의 시각·버전, Alert 4 추가 후 재현 — ⏳ _[P3] 김재걸 테스트베드 확장 대기(검토 문서 2절 P3)_

## 선행 작업
- A-8. 장애 시나리오·초기화 관리
- B-3. Kubernetes 상태·이벤트 조회
- B-4. 배포·설정 이력 조회
- C-6. 런북·스킬 형식 정의

## 완료 기준
- [x] 배포 실패 근거를 확인할 절차가 있다.
- [x] 정상 버전 복원과 복구 확인 기준이 명시된다.
- [x] [P2] v2 배포 결함 사례에서 결함 커밋과 PR 을 근거로 제시한다. — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Markdown(YAML frontmatter), Git, Kubernetes 운영 자료, ArgoCD

## 결과물
배포 실패 대응 런북

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `C-4-deploy-failure-runbook`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 11건 · 남음 1건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `rb.deploy-failure.md`(Argo CD 공식 문서 출처·롤백 절차), `docs/reviews/C-4-replay.md`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).
