# Scoutflo 분기 초안 리포트 — PatternDrafter 적용 전후 (2차 플랜 Phase 2)

> 재생성: `.venv/bin/python -m sero.convert.branches_report --out docs/reports/scoutflo-branches.md` (tests/test_branches.py 가 일치 확인).
> 대상: Phase 1 리포트(scoutflo-import.md)의 4개 카테고리. 가져오기 → `PatternDrafter`(원인 → 조치 표 `sero/convert/remedies.py`, 알럿 계열 → 복구 기본값) → 런북 키 라인 반영 → 검증·변환·C-10.
> **실행 가능한 분기** = 근거 신호가 확인 노드 출력 키만으로 평가되고(`condition_status == ok`) 등록 조치가 연결된 원인 분기(else 제외). 초안은 모두 `(초안)` 표시 + 검토 항목(todo=confirm_action·confirm_verify) — 활성화 전 사람 검토가 필요하다.

## 1. 요약

| 범위 | 플레이북 | 원인 분기 | 조치 채워짐 (전 → 후) | 실행 가능 = 조건 ok + 조치 (전 → 후) | 남은 항목(조치/조건) | 검증 오류 런북·스킬 | C-10 error / warning | 초안 검토 항목 |
|---|---|---|---|---|---|---|---|---|
| 03-Pods | 41 | 232 | 0/232 (0%) → 187/232 (81%) | 0/232 (0%) → 127/232 (55%) | 45/105 | 0·0 | 0 / 22 | 225 |
| 04-Workloads | 25 | 151 | 0/151 (0%) → 135/151 (89%) | 0/151 (0%) → 70/151 (46%) | 16/81 | 0·0 | 0 / 1 | 160 |
| 09-Resource-Management | 8 | 59 | 0/59 (0%) → 50/59 (85%) | 0/59 (0%) → 22/59 (37%) | 9/37 | 0·0 | 0 / 1 | 58 |
| 10-Monitoring-Autoscaling | 3 | 22 | 0/22 (0%) → 13/22 (59%) | 0/22 (0%) → 6/22 (27%) | 9/16 | 0·0 | 0 / 0 | 16 |
| **합계** | 77 | 464 | 0/464 (0%) → 385/464 (83%) | 0/464 (0%) → 225/464 (48%) | 79/239 | 0·0 | 0 / 24 | 459 |

적용 후 lint 오류 코드(플레이북 수): `LINT_ACTION_MISSING` 24, `LINT_BRANCH_NO_SIGNAL` 68 — 모두 가져오기 단계에서 생긴 것(조치 레지스트리로 옮기지 못한 원문 조치 후보 항목 `LINT_ACTION_MISSING`, 근거 신호를 만들지 못한 분기 `LINT_BRANCH_NO_SIGNAL`)이며 초안 작성기는 새 lint 오류를 만들지 않는다.

## 2. 원인 → 조치 규칙 사용

| 규칙 | 조치 | 분기 수 |
|---|---|---|
| `rule:remedy.scheduling_failure` | `notify.oncall` | 57 |
| `rule:remedy.bad_deploy` | `pr.rollback` | 42 |
| `rule:remedy.quota_exceeded` | `notify.oncall` | 39 |
| `rule:remedy.node_pressure` | `notify.oncall` | 28 |
| `rule:remedy.app_crash` | `notify.developer` | 26 |
| `rule:remedy.insufficient_capacity` | `notify.oncall` | 25 |
| `rule:remedy.traffic_spike` | `pr.scale_out` | 24 |
| `rule:remedy.image_pull_failure` | `argocd.rollback_revision` | 18 |
| `rule:remedy.memory_limit_too_low` | `pr.update_resources` | 11 |
| `rule:remedy.resource_constraint` | `notify.oncall` | 11 |
| `rule:remedy.hpa_max_reached` | `pr.scale_out` | 10 |
| `rule:remedy.node_not_ready` | `notify.oncall` | 10 |
| `rule:remedy.probe_misconfigured` | `pr.update_probe` | 10 |
| `rule:remedy.rollout_stuck` | `notify.oncall` | 10 |
| `rule:remedy.dependency_unavailable` | `notify.oncall` | 9 |
| `rule:remedy.cpu_limit_too_low` | `pr.update_resources` | 8 |
| `rule:remedy.memory_leak_suspected` | `notify.developer` | 8 |
| `rule:remedy.config_change` | `pr.rollback` | 7 |
| `rule:remedy.missing_config` | `notify.oncall` | 7 |
| `rule:remedy.resource_misconfigured` | `pr.update_resources` | 6 |
| `rule:remedy.probe_misconfigured.readiness` | `pr.update_probe` | 5 |
| `rule:remedy.registry_rate_limited` | `notify.oncall` | 5 |
| `rule:remedy.image_pull_auth` | `notify.oncall` | 4 |
| `rule:remedy.memory_spike` | `notify.developer` | 3 |
| `rule:remedy.registry_unreachable` | `notify.oncall` | 2 |

## 3. 패턴으로 못 채운 분기

조치 규칙이 없는 원인(LLM 초안·사람 편집 대상): `unclassified` 79

근거 신호가 없는 분기(todo=branch_condition): 239개 — 패턴 사전 문형이 없거나 확인 노드 출력 키가 모자라다. 조치는 채웠어도 조건이 `false` 라 실행되지 않는다.

## 4. 대표 플레이북

### 03-Pods/KubePodCrashLooping-pod.md

- 런북 `rb.scoutflo-kube-pod-crash-looping-pod` · 원인 분기 7 · 조치 0 → 7 · 실행 가능 0 → 7
- 검사: 런북 OK · 스킬 OK · C-10 error 0 · lint 오류 없음
- 복구 기준 초안: 불변식 inv.pod.no-restart-loop, inv.service.availability · 사후 조건 restarts_10m == 0 · 유지 10m (rule:verify.pod)

| 분기 | 원인 | 조치 |
|---|---|---|
| `#branch-bad-deploy` | bad_deploy | `pr.rollback` |
| `#branch-node-pressure` | node_pressure | `notify.oncall` |
| `#branch-app-crash` | app_crash | `notify.developer` |
| `#branch-resource-constraint` | resource_constraint | `notify.oncall` |
| `#branch-app-crash-2` | app_crash | `notify.developer` |
| `#branch-config-change` | config_change | `pr.rollback` |
| `#branch-insufficient-capacity` | insufficient_capacity | `notify.oncall` |

### 03-Pods/KubeContainerOOMKilled-pod.md

- 런북 `rb.scoutflo-kube-container-oom-killed-pod` · 원인 분기 7 · 조치 0 → 6 · 실행 가능 0 → 6
- 검사: 런북 OK · 스킬 OK · C-10 error 0 · lint 오류 LINT_ACTION_MISSING, LINT_BRANCH_NO_SIGNAL
- 복구 기준 초안: 불변식 inv.resource.memory-headroom, inv.pod.no-restart-loop, inv.service.availability · 사후 조건 restarts_10m == 0 · 유지 10m (rule:verify.pod+memory)

| 분기 | 원인 | 조치 |
|---|---|---|
| `#branch-traffic-spike` | traffic_spike | `pr.scale_out` |
| `#branch-memory-leak-suspected` | memory_leak_suspected | `notify.developer` |
| `#branch-memory-leak-suspected-2` | memory_leak_suspected | `notify.developer` |
| `#branch-memory-spike` | memory_spike | `notify.developer` |
| `#branch-memory-spike-2` | memory_spike | `notify.developer` |
| `#branch-resource-misconfigured` | resource_misconfigured | `pr.update_resources` |
| `#branch-unclassified` | unclassified | 남음(branch_action) |
| `#branch-unclassified` | unclassified | 남음(branch_condition) |

### 04-Workloads/KubeDeploymentRolloutStuck-deployment.md

- 런북 `rb.scoutflo-kube-deployment-rollout-stuck-deployment` · 원인 분기 5 · 조치 0 → 5 · 실행 가능 0 → 4
- 검사: 런북 OK · 스킬 OK · C-10 error 0 · lint 오류 LINT_ACTION_MISSING, LINT_BRANCH_NO_SIGNAL
- 복구 기준 초안: 불변식 inv.deploy.replicas-available, inv.service.availability · 사후 조건 rollout_complete == true · 유지 10m (rule:verify.deploy)

| 분기 | 원인 | 조치 |
|---|---|---|
| `#branch-app-crash` | app_crash | `notify.developer` |
| `#branch-probe-misconfigured` | probe_misconfigured | `pr.update_probe` |
| `#branch-image-pull-failure` | image_pull_failure | `argocd.rollback_revision` |
| `#branch-bad-deploy` | bad_deploy | `pr.rollback` |
| `#branch-rollout-stuck` | rollout_stuck | `notify.oncall` |
| `#branch-rollout-stuck` | rollout_stuck | 남음(branch_condition) |

### 03-Pods/PodFailsLivenessProbe-pod.md

- 런북 `rb.scoutflo-pod-fails-liveness-probe-pod` · 원인 분기 6 · 조치 0 → 6 · 실행 가능 0 → 6
- 검사: 런북 OK · 스킬 OK · C-10 error 0 · lint 오류 LINT_ACTION_MISSING
- 복구 기준 초안: 불변식 inv.service.availability, inv.pod.no-restart-loop · 사후 조건 restarts_10m == 0 · 유지 10m (rule:verify.pod)

| 분기 | 원인 | 조치 |
|---|---|---|
| `#branch-memory-limit-too-low` | memory_limit_too_low | `pr.update_resources` |
| `#branch-app-crash` | app_crash | `notify.developer` |
| `#branch-probe-misconfigured` | probe_misconfigured | `pr.update_probe` |
| `#branch-resource-constraint` | resource_constraint | `notify.oncall` |
| `#branch-probe-misconfigured-2` | probe_misconfigured | `pr.update_probe` |
| `#branch-traffic-spike` | traffic_spike | `pr.scale_out` |

### 03-Pods/ImagePullBackOff-registry.md

- 런북 `rb.scoutflo-image-pull-back-off-registry` · 원인 분기 5 · 조치 0 → 5 · 실행 가능 0 → 5
- 검사: 런북 OK · 스킬 OK · C-10 error 0 · lint 오류 없음
- 복구 기준 초안: 불변식 inv.service.availability, inv.deploy.replicas-available · 사후 조건 ready_pods == total_pods · 유지 10m (rule:verify.image)

| 분기 | 원인 | 조치 |
|---|---|---|
| `#branch-image-pull-auth` | image_pull_auth | `notify.oncall` |
| `#branch-image-pull-failure` | image_pull_failure | `argocd.rollback_revision` |
| `#branch-registry-unreachable` | registry_unreachable | `notify.oncall` |
| `#branch-registry-rate-limited` | registry_rate_limited | `notify.oncall` |
| `#branch-node-pressure` | node_pressure | `notify.oncall` |
