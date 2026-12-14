# 배포 실패 대응

> C-4 런북. 시드: kube-prometheus `KubeDeploymentReplicasMismatch`·`KubeDeploymentGenerationMismatch`·`KubeContainerWaiting`
> (Apache-2.0, 원문 `catalog/seeds/upstream/kube-prometheus/`). 원문 조치(노드 추가·Recreate·수동 삭제·kubectl rollout undo)는
> GitOps 기준(git revert PR · Argo CD 이전 리비전)으로 다시 썼다. 실행 그래프는 `catalog/skills/sk.deploy-failure/skill.yaml`.

**원칙: 새 리비전 문제만 복원한다.** 새 리비전에서만 실패하고 이전 리비전이 정상이면 복원(Argo CD 이전 리비전 + git revert PR)한다.
쿼터·노드 부족 같은 클러스터 원인은 리비전을 되돌려도 해결되지 않으므로 복원하지 않고 플랫폼 담당에게 전달한다.

## 의미

Deployment 가 선언한 replicas 를 새 리비전으로 채우지 못하고 있다(`KubeDeploymentReplicasMismatch`), 관측 generation 이 맞지 않거나
(`KubeDeploymentGenerationMismatch`), 롤아웃이 진행 기한을 넘겼다(`Progressing=False, reason=ProgressDeadlineExceeded`).
새 ReplicaSet 파드가 이미지 pull·스케줄링·쿼터·오류 종료 때문에 준비되지 못한 것이 보통의 원인이다.

## 영향

- 서비스 저하 또는 중단. 롤링 업데이트가 멈춰 새 버전이 반영되지 않는다.
- 이전 ReplicaSet 파드가 남아 있으면 서비스는 유지되지만 용량이 줄 수 있고, 다음 배포가 막힌다.

## 확인 순서

### 1. Deployment 조건 {#check-conditions}
- 도구: `k8s.get_deployment`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: replicas, ready_replicas, progressing_reason, progress_deadline_exceeded, replica_failure, rollout_complete, new_rs_ready=new_replicaset.ready, new_rs_desired=new_replicaset.desired
- 해석: `Progressing=False`(reason `ProgressDeadlineExceeded`)와 `ReplicaFailure`(파드 생성 실패 메시지)를 본다.
- 쿼리: `kube_deployment_status_condition{namespace="$ns", deployment="$svc", condition="Progressing", status="false"}`
- 쿼리: `kube_deployment_spec_replicas{namespace="$ns", deployment="$svc"} - kube_deployment_status_replicas_updated{namespace="$ns", deployment="$svc"}`
- 출처: sources[0] — "Check deployment status via kubectl describe deployment", sources[3]

### 2. 이벤트(이미지 pull·스케줄링·쿼터) {#check-events}
- 도구: `k8s.get_events`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: image_pull_failures, failed_create, quota_exceeded, backoff, event_reasons=reasons
- 해석: `Failed`(pull)·`BackOff` 는 새 리비전 이미지 문제, `FailedCreate ... exceeded quota` 는 쿼터, `FailedScheduling` 은 노드 부족·affinity 문제다.
- 출처: sources[2] — "Check pod events via kubectl describe pod", sources[0] — "affinity rules ... not enough nodes"

### 3. namespace 쿼터 {#check-quota}
- 도구: `k8s.get_quota`
- 인자: `{namespace: $inputs.namespace}`
- 출력: ns_quota_exceeded=exceeded, quota_near_limit=near_limit
- 출처: sources[6], sources[1] — "resources - maybe it tries to use unavailable resource"

### 4. 새 ReplicaSet 파드 readiness {#check-new-pods}
- 도구: `k8s.get_pod_status`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: waiting_reason, last_reason, exit_code, crashloop, ready_pods, total_pods
- 해석: 새 RS 파드가 ImagePullBackOff·CrashLoopBackOff 로 대기하는지, 이전 RS 파드는 Ready 인지 본다.
- 출처: sources[1] — "Investigate if new pods are not crashing", "Check the status of the pods which belong to the replica sets"

### 5. Argo CD 앱 상태 {#check-argocd}
- 도구: `argocd.app_status`
- 인자: `{service: $inputs.service, namespace: $inputs.namespace}`
- 출력: sync_status, health_status, argocd_revision=revision, previous_revision, auto_sync
- 해석: Synced 인데 Degraded 면 Git 의 최신 리비전 자체가 문제다. auto_sync 가 켜져 있으면 Argo CD 롤백 전에 꺼야 한다.
- 출처: sources[5]

### 6. 직전 리비전 diff {#check-revision-diff}
- 도구: `argocd.revision_diff`
- 인자: `{service: $inputs.service, namespace: $inputs.namespace}`
- 출력: image_changed, resources_changed, env_changed, probes_changed
- 해석: 직전 → 현재 리비전에서 무엇이 바뀌었는지(이미지 태그·리소스·환경 변수·프로브) 확인해 복원 대상이 맞는지 본다.
- 출처: sources[1] — "Check out rollout history"

### 7. 배포 이력 {#check-deploy}
- 도구: `deploy.history`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service, alert_started_at: $inputs.starts_at}`
- 출력: deployed_recently, last_deploy_sha
- 출처: sources[1] — "Check out rollout history"

### 8. 직전 리비전 코드 diff {#check-code-diff}
- 도구: `repo.get_diff`
- 인자: `{service: $inputs.service}`
- 출력: code_from_sha=from_sha, code_to_sha=to_sha, code_changed_files=changed_files, code_authors=authors
- 해석: 직전 롤아웃 커밋 → 마지막 롤아웃 커밋 사이에 바뀐 커밋·파일·작성자를 본다. Argo CD manifest diff(`#check-revision-diff`)가 "무엇이 배포 설정에서 바뀌었나"라면 이쪽은 "어느 코드·파일이 바뀌었나"다. 저장소 MCP(GitHub) 대역 읽기 도구.
- 출처: sources[1] — "Check out rollout history"(코드 추적 단계는 sero 보강)

### 9. 결함 후보 커밋 {#check-commit}
- 도구: `repo.get_commit`
- 인자: `{service: $inputs.service, sha: $code_to_sha}`
- 출력: defect_commit_sha=sha, defect_commit_author=author, defect_commit_url=url, defect_commit_files=changed_files
- 해석: 마지막 롤아웃 커밋의 작성자·메시지·변경 파일을 본다. 배포 이력의 마지막 배포 sha(`#check-deploy` last_deploy_sha)와 같은 커밋이어야 결함 후보로 인용한다.
- 출처: sources[1] (코드 추적 단계는 sero 보강)

### 10. 결함 후보 PR {#check-pr}
- 도구: `repo.get_pull_request`
- 인자: `{service: $inputs.service, sha: $defect_commit_sha}`
- 출력: defect_pr_number=number, defect_pr_url=url, defect_pr_author=author, defect_pr_reviewers=reviewers, defect_pr_reviewed=reviewed, defect_pr_self_merged=self_merged, defect_pr_files=changed_files
- 해석: 커밋이 머지된 PR 의 작성자·리뷰어·승인·변경 파일을 본다. 리뷰 없이 머지됐으면(`self_merged`) 회고에서 리뷰 규칙을 다룬다.
- 출처: sources[1] (코드 추적 단계는 sero 보강)

### 11. 오류 로그·트레이스와 변경 파일 대조 {#check-code-match}
- 도구: `repo.match_error`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service, sha: $defect_commit_sha}`
- 출력: code_matched_files=matched_files, code_correlated=correlated
- 해석: 최근 오류 로그·오류 트레이스 메시지의 식별자(설정 키·함수·메시지 조각)가 변경 파일의 심볼과 맞는지 본다. 맞으면 그 파일이 결함 위치라는 직접 근거다. 앱이 뜨지 못한 결함(이미지 pull 실패)은 로그가 없어 맞지 않을 수 있다 — 이때는 `defect_commit_files` 와 manifest diff(`#check-revision-diff`)가 근거다. 로그 본문은 반환하지 않고 개수만 쓴다.
- 출처: sources[1] (코드 추적 단계는 sero 보강)

## 원인별 분기

롤아웃 정지 = `progress_deadline_exceeded == true`. 근거 신호는 서로 배타적이며 어느 것도 맞지 않으면 `#escalate-unknown`.

### 새 리비전에서만 실패 — 복원 {#branch-new-revision}
- 근거 신호: `progress_deadline_exceeded == true and quota_exceeded == false and ns_quota_exceeded == false and failed_create == 0 and 'FailedScheduling' not in event_reasons and new_rs_ready < new_rs_desired and ready_replicas > new_rs_ready and deployed_recently == true and defect_commit_sha == last_deploy_sha and defect_pr_number > 0`
- 원인: image_pull_failure, bad_deploy
- 다음: act-argocd-rollback, act-git-revert
- 클러스터 원인이 없고, 새 RS 파드만 준비되지 않으며 이전 RS 파드는 Ready 다(이전 리비전 정상). 이미지 pull 실패(`image_pull_failures > 0`)와 새 버전 오류 종료를 원인 코드로 구분한다.
- **결함 커밋·PR 을 근거로 제시한다**: 저장소의 직전 리비전 커밋이 배포 이력의 마지막 배포와 같고(`defect_commit_sha == last_deploy_sha`) 그 커밋에 PR 이 있어야(`defect_pr_number > 0`) 이 분기를 고른다. 이 신호가 근거 이벤트로 인용된다. 저장소 도구가 실패하거나 둘이 다르면 복원하지 않고 `#escalate-unknown`.
- **출력(회고·재발방지 PR 입력)**: 결함 커밋 sha·링크(`defect_commit_url`), 작성자, PR 번호·링크(`defect_pr_url`), 리뷰어·승인 여부(`defect_pr_reviewers`, `defect_pr_reviewed`, `defect_pr_self_merged`), 변경 파일(`defect_commit_files`), 오류 대조 결과(`code_matched_files`). 복원 PR(`#act-git-revert`)은 이 커밋을 지정해 되돌린다.
- 출처: sources[3] — "Rolling Back to a Previous Revision", sources[1] — "In rare cases roll back to previous version"

### 클러스터 원인(쿼터·노드 부족) — 복원하지 않고 전달 {#branch-cluster-cause}
- 근거 신호: `progress_deadline_exceeded == true and (quota_exceeded == true or ns_quota_exceeded == true or 'FailedScheduling' in event_reasons)`
- 원인: quota_exceeded, cluster_capacity_shortage
- 다음: act-notify-quota, act-notify-capacity
- 담당: platform
- 리비전을 되돌려도 해결되지 않는다. 쿼터 초과면 쿼터 담당, 스케줄링 실패면 노드 용량 담당(플랫폼 온콜)에게 넘긴다. 쿼터가 아닌 `FailedCreate`(admission 거부·ServiceAccount 없음·LimitRange 위반 등)는 용량 문제가 아니므로 이 분기가 아니다 — 어느 분기에도 맞지 않아 `#escalate-unknown` 으로 이벤트 사유와 함께 넘긴다.
- 출처: sources[0] — "Depending on the conditions usually adding new nodes solves the issue", sources[6]

## 조치

### Argo CD 이전 리비전으로 복원 {#act-argocd-rollback}
- 조치: `argocd.rollback_revision`
- 인자: `{service: $inputs.service, revision: $previous_revision}`
- 승인 등급: approve
- 절차: ① 앱의 자동 sync 를 끈다(자동 sync 가 켜진 앱은 롤백할 수 없다) ② `argocd app rollback <app> <history-id>`(ID 생략 시 직전 리비전) ③ 앱은 OutOfSync 로 남으므로 `#act-git-revert` 로 Git 을 맞춘다.
- **함께 쓰는 이유**: Argo CD 이전 리비전 복원은 클러스터만 되돌리고 Git 은 문제 리비전 그대로다. Git 이 문제 리비전을 가리킨 채 자동 sync·selfHeal 이 켜지면 Argo CD 가 클러스터를 다시 문제 리비전으로 되돌린다(selfHeal 되돌림). 그래서 즉시 복원(Argo CD)과 Git 원천 정합(git revert PR)을 한 쌍으로 쓰고, revert PR 이 머지돼 Git 과 클러스터가 같아진 뒤 자동 sync 를 다시 켠다.
- **Argo CD 복원만 써도 되는 조건**: 이미 수정 커밋·PR 이 머지 직전이거나 사람이 Git 을 곧 고치기로 했고, 그때까지 자동 sync 를 꺼 둔 채 OutOfSync 를 의도적으로 유지하며(복원 뒤 자동 sync 를 켜는 담당이 정해져 있음), 새 RS 가 서비스를 받지 못해 즉시 복원이 필요한 경우. 승인자가 이 조건을 확인하고 `#act-git-revert` 를 빼고 승인한다. 자동 sync 를 다시 켜는 것을 잊으면 selfHeal 로 되돌려지므로 담당·시한을 기록한다.
- **git revert PR 만 써도 되는 조건**: 이전 RS 파드가 Ready 라 서비스가 유지되고(`ready_replicas > new_rs_ready`, 이 분기의 근거), 자동 sync 가 켜져 있어 PR 머지가 곧 배포이며 몇 분 안에 머지할 수 있는 경우. 이때 자동 sync 앱에는 Argo CD 롤백 자체를 못 하므로(출처 sources[5]) 이쪽이 맞다.
- 출처: sources[4], sources[5]

### git revert PR (Git 원천 정합) (미확인) {#act-git-revert}
- 조치: `pr.rollback`
- 인자: `{service: $inputs.service, commit: $defect_commit_sha}`
- 승인 등급: approve
- 결함 커밋(`#check-commit`)을 git revert 하는 PR. 커밋을 지정하므로 승인 해시가 되돌릴 커밋에 묶인다. 머지 후 Git 과 클러스터가 같아지면 자동 sync 를 다시 켠다. 롤백 → revert → 자동 sync 재개 순서는 팀 운영 합의 전이다. 결함 커밋·PR 링크를 PR 설명과 회고·재발방지 PR 에 그대로 쓴다.
- 출처: TEAMMATE_REQUESTS E-3~E-6(git revert PR·Argo CD 이전 리비전) — 공개 절차 문서 미확인

### 쿼터 초과 전달 {#act-notify-quota}
- 조치: `notify.oncall`
- 인자: `{service: $inputs.service, reason: quota_exceeded, evidence: $replica_failure}`
- 승인 등급: policy-auto
- 정책: `pol.notify-oncall`
- 리비전을 되돌리지 않는다. FailedCreate 메시지(요청량·사용량·한도)를 근거로 붙인다.
- 출처: sources[6]

### 노드 용량·스케줄링 전달 {#act-notify-capacity}
- 조치: `notify.oncall`
- 인자: `{service: $inputs.service, reason: cluster_capacity_shortage, evidence: $event_reasons}`
- 승인 등급: policy-auto
- 정책: `pol.notify-oncall`
- 출처: sources[0] — "Check if cluster-autoscaler is able to create new nodes"

## 승인·전달 기준

### 조치 승인 {#escalate-approval}
- 담당: oncall
- 사유: Argo CD 롤백·git revert PR 은 승인 해시(조치·인자·대상·근거 도구 체인)에 대한 사람 승인 후 실행한다.
- 출처: sources[5] (승인 체계는 TEAMMATE_REQUESTS T3)

### 클러스터 원인 전달 {#escalate-platform}
- 담당: platform
- 사유: 쿼터·노드 부족·cluster-autoscaler 문제는 서비스 리비전과 무관하므로 복원하지 않고 근거(이벤트·쿼터 사용량)와 함께 넘긴다.
- 출처: sources[0], sources[6]

### 원인 불명 전달 {#escalate-unknown}
- 담당: oncall
- 사유: cause_unknown — 롤아웃이 기한 안에 있거나, 새·이전 리비전 모두 준비되지 않았거나(이전 리비전도 비정상), 확인 값이 비었다. 확인 결과를 근거로 첨부해 넘긴다.
- 출처: sources[1]

## 복구 확인

### 목표 replicas 가용과 불변식 유지 {#verify-rollout}
- 불변식: `inv.deploy.replicas-available`, `inv.service.availability`
- 사후 조건: `rollout_complete == true`, `new_rs_ready == replicas`
- 유지 시간: 10m
- 롤백·PR 머지·전달 성공만으로 복구로 판정하지 않는다. 목표 replicas 가 모두 가용하고 보호 불변식이 유지 시간 동안 OK 여야 한다.
- 출처: sources[3] — "kubectl rollout status", sources[0]

## 미확인 사항

- `#act-git-revert`: Argo CD 롤백 뒤 git revert PR → 자동 sync 재개 순서는 공개 절차 문서로 확인하지 못했다(팀 운영 합의 필요). Argo CD 롤백 자체(자동 sync 해제 필요, History ID)는 sources[4]·sources[5] 로 확인했다.
- KubeDeploymentGenerationMismatch(observedGeneration 불일치)는 조회 도구 출력에 observed generation 이 없어(B-3) 조건 확인에서 다루지 못한다.
- `FailedScheduling`(노드 부족)은 시뮬레이터 시나리오가 없어 재현 검토 전이다.
- `#check-code-diff`~`#check-code-match` 는 저장소 MCP(GitHub) 시뮬레이터 대역(`repo.*`)이다 — 실제 저장소 도구 연결·오류 식별자 대조 방식은 합의 필요. 실환경 어댑터는 미구현으로 명시 오류를 낸다.
- 복원 조건 분리(`#act-argocd-rollback`)는 팀 운영 합의 전의 제안이다 — 특히 "Argo CD 복원만" 조건의 자동 sync 재개 담당·시한.
- 서비스별 소유자(frontmatter `owner.services`)의 팀 이름은 임시 값이다 — 실제 소유자·온콜 확인 필요.
