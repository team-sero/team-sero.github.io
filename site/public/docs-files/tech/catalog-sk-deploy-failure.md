
# 배포 실패 원인·복원 조사 (C-4)

실행 그래프는 같은 폴더의 `skill.yaml` 이 단일 출처다. 원천 런북: `catalog/runbooks/rb.deploy-failure.md`
(시드: kube-prometheus KubeDeploymentReplicasMismatch·KubeDeploymentGenerationMismatch·KubeContainerWaiting, Argo CD 롤백 문서).

## Goal

배포 실패(롤아웃 정지·replicas 불일치)를 Deployment 조건 → 이벤트·쿼터 → 새 ReplicaSet readiness → Argo CD 앱 상태·직전 리비전 diff 순으로 확인해, 새 리비전 문제는 복원(Argo CD 이전 리비전 + git revert PR)하고 클러스터 원인은 복원 없이 전달한다.

- 알럿: `KubeDeploymentReplicasMismatch`, `KubeDeploymentGenerationMismatch`, `KubeDeploymentRolloutStuck`, `KubeContainerWaiting`
- 필수 context: `k8s.deployment`, `argocd.app`

## Workflow

1. `check_conditions` (`k8s.get_deployment`) — Progressing/ProgressDeadlineExceeded, ReplicaFailure, 새 RS ready/desired ← `#check-conditions`
2. `check_events` (`k8s.get_events`) ← `#check-events` → `check_quota` (`k8s.get_quota`) ← `#check-quota` — 이미지 pull·FailedCreate·쿼터·FailedScheduling
3. `check_new_pods` (`k8s.get_pod_status`) — 새 RS 파드 대기 사유 ← `#check-new-pods`
4. `check_argocd` (`argocd.app_status`) ← `#check-argocd` → `check_revision_diff` (`argocd.revision_diff`) ← `#check-revision-diff` → `check_deploy` (`deploy.history`) ← `#check-deploy`
5. **코드 추적(저장소 MCP 대역)**: `check_code_diff` (`repo.get_diff`) — 직전 리비전 diff ← `#check-code-diff` → `check_commit` (`repo.get_commit`) — 결함 후보 커밋 ← `#check-commit` → `check_pr` (`repo.get_pull_request`) — 작성자·리뷰·변경 파일 ← `#check-pr` → `check_code_match` (`repo.match_error`) — 오류 로그·트레이스와 변경 파일 대조 ← `#check-code-match`
6. `decide_cause`

| 분기 (런북 앵커) | 근거 | 조치 노드 → 조치 |
|---|---|---|
| `branch-new-revision` | 롤아웃 정지 + 클러스터 원인 없음 + 새 RS 미준비 + 이전 RS Ready + 최근 배포 + **결함 커밋·PR 확인**(저장소 커밋 = 마지막 배포, PR 있음) (pull 실패면 cause=image_pull_failure, 아니면 bad_deploy) | `act_argocd_rollback` → `argocd.rollback_revision`, 이어서 `act_git_revert` → `pr.rollback`(결함 커밋 지정) |
| `branch-cluster-cause` | 롤아웃 정지 + 쿼터 초과 / FailedCreate·FailedScheduling | `act_notify_quota`·`act_notify_capacity` → `notify.oncall` (복원 안 함) |
| else (`escalate-unknown`) | 위 모두 거짓(저장소 도구 실패·커밋 불일치 포함) | `esc_unknown` (온콜 전달) |

7. `verify_recovery` — `inv.deploy.replicas-available`·`inv.service.availability` 10분 유지 + `rollout_complete == true`, `new_rs_ready == replicas`

## Synthesize Findings

- Argo CD 롤백은 자동 sync 가 꺼진 앱에서만 가능하다(Argo CD 문서). 롤백 후 앱은 OutOfSync 이므로 git revert PR 로 Git 을 맞춘다.
- **함께 쓰는 이유**: Argo CD 복원만으로는 Git 이 문제 리비전 그대로라 자동 sync·selfHeal 이 켜지면 다시 문제 리비전으로 되돌려진다. 그래서 Argo CD 이전 리비전(즉시 복원)과 git revert PR(Git 정합)을 한 쌍으로 쓴다.
- **하나만 써도 되는 조건**: Argo CD 만 — 자동 sync 를 의도적으로 꺼 두고 수정 PR 이 곧 머지되며 재개 담당·시한이 있는 임시 완화. git revert PR 만 — 이전 RS 가 서비스를 받고 있고 자동 sync 가 켜져 즉시 머지·배포할 수 있는 경우(자동 sync 앱은 Argo CD 롤백 불가). 승인자가 조건을 확인하고 한 조치만 승인할 수 있다.
- 결함은 코드 추적으로 근거를 댄다: 직전 리비전 diff → 커밋·PR(작성자·리뷰·변경 파일) → 오류 로그·트레이스와 변경 파일 대조. 결함 커밋 sha·링크와 PR 번호·링크는 복원 PR 설명과 회고·재발방지 PR 의 입력으로 그대로 남긴다.
- 클러스터 원인(쿼터·노드)에는 리비전을 되돌리지 않는다.
- 복구는 명령 성공이 아니라 목표 replicas 가용 + 불변식 유지로 판정한다.
- 원인마다 지지·반대 근거(이벤트 ID)를 함께 남기고, 반대 근거로 기각한 원인은 사유를 적는다.

## Recommended Remediation

- `act_argocd_rollback` → `argocd.rollback_revision` (승인 등급: approve) ← `#act-argocd-rollback`
- `act_git_revert` → `pr.rollback` (승인 등급: approve) ← `#act-git-revert`
- `act_notify_quota` → `notify.oncall` (승인 등급: policy-auto) ← `#act-notify-quota`
- `act_notify_capacity` → `notify.oncall` (승인 등급: policy-auto) ← `#act-notify-capacity`

## Service Ownership

서비스별 소유자(`skill.yaml escalate.service_owners`, 런북 frontmatter `owner.services` 와 같음). 온콜은 각 소유 팀의 온콜이 1차이고, 소유자가 없거나 응답이 없으면 기본 담당으로 올린다. **팀 이름은 임시 값이다 — 실제 소유자·온콜 확인 필요.**

| 서비스 | 소유자 | 온콜 | 에스컬레이션 |
|---|---|---|---|
| frontend | team-sero/web | 소유 팀 온콜 | → team-sero/sre |
| checkout | team-sero/commerce | 소유 팀 온콜 | → team-sero/sre |
| cart | team-sero/commerce | 소유 팀 온콜 | → team-sero/sre |
| payment | team-sero/payments | 소유 팀 온콜 | → team-sero/sre |
| recommendation | team-sero/discovery | 소유 팀 온콜 | → team-sero/sre |
| ad | team-sero/discovery | 소유 팀 온콜 | → team-sero/sre |
| product-catalog | team-sero/catalog | 소유 팀 온콜 | → team-sero/sre |

- 기본 담당(에스컬레이션): `team-sero/sre`
- 쿼터·노드 용량 같은 클러스터 원인은 platform 담당에게 넘긴다. 결함 커밋·PR 의 작성자에게는 회고·재발방지 PR 입력(커밋·PR 링크)과 함께 알린다.

## Topology

- `follow_up` → `sk.pod-restart` (새 RS 파드가 CrashLoopBackOff 일 때)
- 서비스·의존 관계는 지식 그래프 `kg:<node-id>` 로 참조한다(`catalog/topology/`).

## Known Failure Patterns

- `branch-new-revision` — 새 리비전 이미지 태그가 레지스트리에 없어 ImagePullBackOff(image_pull_failure), 또는 새 코드·설정 결함으로 새 RS 파드가 오류 종료(bad_deploy; 예: 설정 키 누락, 리뷰 없이 머지된 PR). 이전 RS 는 정상.
- `branch-cluster-cause` — 리비전과 무관한 namespace ResourceQuota 초과(FailedCreate)나 노드 부족(FailedScheduling). 복원해도 풀리지 않는다.
