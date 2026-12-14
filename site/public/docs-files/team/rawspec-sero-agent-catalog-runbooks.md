
## 현재 스펙 <!-- spec -->

# catalog/runbooks

## rb.http-5xx (C-3)

### 메타
- id `rb.http-5xx`, 알럿 `SeroHigh5xxRate`, 서비스 `*`, 프로파일 `default`, status `draft`, owner `team-sre`, card `C-3`.
- owner 값은 `team-sero/sre`.
- 불변식: `inv.service.availability`, `inv.checkout.availability`.
- `basis: 공개자료 기반 재구성`. 이 구성은 팀 동의 대기.
- `last_validated: 2026-10-07`.

### 의미
- `SeroHigh5xxRate`: 5분 오류율 > 5%, 최소 요청 수 이상.
- 오류율이 오른 서비스·엔드포인트와 시작 시점을 찾는다. 그 시점의 배포·설정·feature flag 변경과 비교한다. 이후 오류 트레이스, 로그, 하위 의존 전파 순으로 원인을 가른다.

### 영향
- 해당 서비스 호출 요청이 실패한다. checkout·payment 경로면 주문 실패(`inv.checkout.availability`).
- 하위 의존 서비스 오류는 상위(frontend)로 번진다.

### 확인 순서
1. `#check-error-rate` (`prom.error_rate`) — error_ratio_5m, error_started_at=started_at, requests_5m.
2. `#check-deploy` (`deploy.history`) — deployed_recently, minutes_since_last_deploy, last_deploy_at.
3. `#check-flags` (`flagd.history`) — flag_changes=count, last_change_flag, minutes_since_flag_change=minutes_since_last_change. 최근 60분.
4. `#check-error-traces` (`tempo.error_traces`) — error_trace_count=count, top_origin, origin_is_self.
5. `#check-logs` (`loki.search`, level=error, minutes: 15) — error_log_count=count. 로그 본문은 비신뢰 입력이다.
6. `#check-downstream` (`deps.status`) — unhealthy_deps=unhealthy.

### 원인별 분기
근거 신호는 서로 배타적이다. 변경이 겹치거나 근거가 비면 `#branch-unknown`.

| 앵커 | 근거 신호 | 원인 | 다음 |
|---|---|---|---|
| `#branch-deploy` | `deployed_recently == true and flag_changes == 0 and origin_is_self == true` | bad_deploy_errors | act-rollback |
| `#branch-config-flag` | `flag_changes > 0 and minutes_since_flag_change <= params.change_window_min and deployed_recently == false` | flag_change | act-flag-off |
| `#branch-downstream` | `origin_is_self == false and top_origin in unhealthy_deps and deployed_recently == false and flag_changes == 0` | downstream_failure | act-delegate-downstream (담당 oncall) |
| `#branch-unknown` | else | unknown | escalate-unknown (oncall) |

- 기준값: `change_window_min=30`.
- flag 는 서비스 공통이라 오류 기원이 하위 서비스여도 flag 를 먼저 되돌린다.
- 하위 장애면 이 서비스에는 조치하지 않는다.

### 조치
- `#act-rollback`: `pr.rollback`, 인자 `{service: $inputs.service}`, approve.
- `#act-flag-off`: `pr.update_config`, 인자 `{flag: $last_change_flag, variant: "off"}`, approve, 정책 `pol.flag-off`.
- `#act-delegate-downstream`: `notify.oncall`, 인자 `{service, reason: downstream_failure, evidence: $top_origin}`, policy-auto, 정책 `pol.notify-oncall`. 오류 기원 서비스의 알럿에 맞는 런북(`rb.pod-restart`, `rb.deploy-failure`, 이 런북)으로 그 담당 온콜이 조사한다.

### 승인·전달
- `#escalate-approval`: 되돌리기·설정 PR 은 승인 해시(조치·인자·대상·근거 도구 체인) 승인 후 실행. oncall.
- `#escalate-unknown`: `cause_unknown`, oncall. 조치는 제안하지 않는다.

### 복구 확인
- `#verify-error-rate`: 불변식 `inv.service.availability`, 사후 조건 `error_ratio_5m < params.error_ratio_max`, `error_ratio_max=0.01`, 유지 10m.
- PR 머지·flag 변경 성공만으로 복구로 판정하지 않는다.
- checkout 경로면 `inv.checkout.availability` 도 함께 본다.

### 미확인
- 문서 전체가 공개자료 기반 재구성이며 팀 동의가 필요하다.
- Tempo↔Loki 연결(B-5)과 로그 라벨 이름 미확정.
- 메트릭 이름은 B-2 확정 전.
- flag 이름(paymentFailure, adFailure)은 A-8 에서 재확인 필요.
- `change_window_min=30`, `error_ratio_max=0.01` 은 제안값.
- 변경 시각을 `error_started_at` 과 대조하는 조건이 분기에 없다(P2 후속).
- 다중 원인 처리, 복구 확인 확장, 동시 발화 알럿 확인은 미착수(P2).

---

## rb.deploy-failure (C-4)

### 메타
- id `rb.deploy-failure`, 제목 `배포 실패(롤아웃 정지·replicas 불일치) 대응`, 서비스 `*`, 프로파일 `default`, status `draft`, owner `team-sero/sre`, card `C-4`, `last_validated: 2026-10-07`.
- 알럿: `KubeDeploymentReplicasMismatch`, `KubeDeploymentGenerationMismatch`, `KubeDeploymentRolloutStuck`, `KubeContainerWaiting`.
- 불변식: `inv.deploy.replicas-available`, `inv.service.availability`.
- 시드: kube-prometheus 런북(Apache-2.0), Kubernetes Deployments·Resource Quotas 문서, Argo CD `argocd app rollback`·Automated Sync Policy 문서. 원문 조치(노드 추가·Recreate·수동 삭제·kubectl rollout undo)는 GitOps 기준(git revert PR · Argo CD 이전 리비전)으로 다시 썼다.
- 실행 그래프는 `catalog/skills/sk.deploy-failure/skill.yaml`.

### 원칙
새 리비전 문제만 복원한다. 새 리비전에서만 실패하고 이전 리비전이 정상이면 복원(Argo CD 이전 리비전 + git revert PR)한다. 쿼터·노드 부족 같은 클러스터 원인은 되돌려도 해결되지 않으므로 복원하지 않고 플랫폼 담당에게 전달한다.

### 의미
- Deployment 가 선언한 replicas 를 새 리비전으로 채우지 못한다(`KubeDeploymentReplicasMismatch`).
- 관측 generation 이 맞지 않는다(`KubeDeploymentGenerationMismatch`).
- 롤아웃이 기한을 넘겼다(`Progressing=False, reason=ProgressDeadlineExceeded`).
- 새 ReplicaSet 파드가 이미지 pull·스케줄링·쿼터·오류 종료로 준비되지 못한 것이 보통의 원인이다.

### 영향
- 서비스 저하 또는 중단. 롤링 업데이트가 멈춰 새 버전이 반영되지 않는다.
- 이전 ReplicaSet 파드가 남아 있으면 서비스는 유지되나 용량이 줄 수 있고 다음 배포가 막힌다.

### 확인 순서
1. `#check-conditions` (`k8s.get_deployment`, 인자 `{namespace, service}`) — replicas, ready_replicas, progressing_reason, progress_deadline_exceeded, replica_failure, rollout_complete, new_rs_ready=new_replicaset.ready, new_rs_desired=new_replicaset.desired.
2. `#check-events` (`k8s.get_events`) — image_pull_failures, failed_create, quota_exceeded, backoff, event_reasons=reasons. `Failed`(pull)·`BackOff` 는 새 리비전 이미지 문제, `FailedCreate ... exceeded quota` 는 쿼터, `FailedScheduling` 은 노드 부족·affinity.
3. `#check-quota` (`k8s.get_quota`, 인자 `{namespace}`) — ns_quota_exceeded=exceeded, quota_near_limit=near_limit.
4. `#check-new-pods` (`k8s.get_pod_status`) — waiting_reason, last_reason, exit_code, crashloop, ready_pods, total_pods.
5. `#check-argocd` (`argocd.app_status`, 인자 `{service, namespace}`) — sync_status, health_status, argocd_revision=revision, previous_revision, auto_sync. auto_sync 가 켜져 있으면 Argo CD 롤백 전에 꺼야 한다.
6. `#check-revision-diff` (`argocd.revision_diff`) — image_changed, resources_changed, env_changed, probes_changed.
7. `#check-deploy` (`deploy.history`) — deployed_recently, last_deploy_sha.

### 원인별 분기
롤아웃 정지 = `progress_deadline_exceeded == true`. 근거 신호는 서로 배타적이며 맞는 것이 없으면 `#escalate-unknown`.

- `#branch-new-revision` (복원): `progress_deadline_exceeded == true and quota_exceeded == false and ns_quota_exceeded == false and failed_create == 0 and 'FailedScheduling' not in event_reasons and new_rs_ready < new_rs_desired and ready_replicas > new_rs_ready and deployed_recently == true`. 원인 `image_pull_failure`, `bad_deploy`(`image_pull_failures > 0` 이면 전자). 다음 act-argocd-rollback, act-git-revert.
- `#branch-cluster-cause` (복원 안 함, 전달): `progress_deadline_exceeded == true and (quota_exceeded == true or ns_quota_exceeded == true or failed_create > 0 or 'FailedScheduling' in event_reasons)`. 원인 `quota_exceeded`, `cluster_capacity_shortage`. 다음 act-notify-quota, act-notify-capacity. 담당 platform.

### 조치
- `#act-argocd-rollback`: `argocd.rollback_revision`, 인자 `{service: $inputs.service, revision: $previous_revision}`, approve. 절차: ① 자동 sync 를 끈다(자동 sync 앱은 롤백 불가) ② `argocd app rollback <app> <history-id>`(ID 생략 시 직전 리비전) ③ 앱은 OutOfSync 로 남으므로 `#act-git-revert` 로 Git 을 맞춘다.
- `#act-git-revert` (미확인): `pr.rollback`, 인자 `{service: $inputs.service}`, approve. 머지 후 Git 과 클러스터가 같아지면 자동 sync 를 다시 켠다. 롤백 → revert → 자동 sync 재개 순서는 팀 운영 합의 전.
- `#act-notify-quota`: `notify.oncall`, 인자 `{service, reason: quota_exceeded, evidence: $replica_failure}`, policy-auto, 정책 `pol.notify-oncall`.
- `#act-notify-capacity`: `notify.oncall`, 인자 `{service, reason: cluster_capacity_shortage, evidence: $event_reasons}`, policy-auto, 정책 `pol.notify-oncall`.

### 승인·전달
- `#escalate-approval`: oncall. Argo CD 롤백·git revert PR 은 승인 해시(조치·인자·대상·근거 도구 체인)에 대한 사람 승인 후 실행.
- `#escalate-platform`: platform. 쿼터·노드 부족·cluster-autoscaler 문제는 근거(이벤트·쿼터 사용량)와 함께 넘긴다.
- `#escalate-unknown`: oncall, `cause_unknown`. 롤아웃이 기한 안, 새·이전 리비전 모두 미준비, 확인 값 누락인 경우. 확인 결과를 근거로 첨부.

### 복구 확인
- `#verify-rollout`: 불변식 `inv.deploy.replicas-available`, `inv.service.availability`. 사후 조건 `rollout_complete == true`, `new_rs_ready == replicas`. 유지 10m.
- 롤백·PR 머지·전달 성공만으로 복구로 판정하지 않는다.

### 미확인
- `#act-git-revert` 의 롤백 → git revert PR → 자동 sync 재개 순서는 공개 절차 문서로 확인 못 했다(팀 합의 필요).
- `KubeDeploymentGenerationMismatch`(observedGeneration 불일치)는 조회 도구 출력에 observed generation 이 없어(B-3) 다루지 못한다.
- `FailedScheduling` 은 시뮬레이터 시나리오가 없어 재현 검토 전이다.
- 남은 작업(P2): 저장소 MCP 코드 추적, 복원 조건 분리(selfHeal), 결함 커밋·PR 링크 출력. P3: 테스트베드 `get_annotations`(tags deploy) 배포 근거.

## 변경 이력 <!-- changelog -->

- 2026-10-27 · [PR #40](https://github.com/team-sero/sero-agent/pull/40) `1fa1c276737c` — rb.deploy-failure 런북 신규 추가. 기존 rb.http-5xx 는 변경 없음. (결정 배경: `raw/sero-agent/prs/40`)
- 2026-10-27 · [PR #39](https://github.com/team-sero/sero-agent/pull/39) `83455227484f` — rb.http-5xx 런북 신규 추가. 기존 rb.resource-usage 스펙은 이 PR 에서 바뀌지 않는다. (결정 배경: `raw/sero-agent/prs/39`)
- 2026-10-27 · [PR #38](https://github.com/team-sero/sero-agent/pull/38) `218830a93e32` — rb.resource-usage 런북 신규 추가. CPU 용량 부족 분기, 증설 사전 확인 3종, 노이즈 known() 가드, act-scale-out-cpu 조치 포함. (결정 배경: `raw/sero-agent/prs/38`)
- 2026-10-27 · [PR #37](https://github.com/team-sero/sero-agent/pull/37) `145a35e6ce51` — rb.pod-restart 런북 신규. 확인 항목 14개, 분기 8개, 조치 5개, 복구 확인 2개. 짧은 재시작 자연 회복 분기와 조치 없음 종결을 포함한다. (결정 배경: `raw/sero-agent/prs/37`)
