# Scoutflo 가져오기 리포트 — 확인 절차·원인 가설 추출률

> 2차 플랜 Phase 1. 재생성: `.venv/bin/python -m sero.convert.scoutflo_report --out docs/reports/scoutflo-import.md` (tests/test_scoutflo.py 가 일치 확인)

- 원문: [Scoutflo/Scoutflo-SRE-Playbooks](https://github.com/Scoutflo/Scoutflo-SRE-Playbooks) `K8s Playbooks/` 커밋 `acc55da0`(MIT) — `catalog/seeds/upstream/scoutflo/` (NOTICE)
- 경로: `import_upstream_file`(형식 `scoutflo` 자동 감지) → `validate_runbook` → `convert_runbook`. 규칙은 `sero/convert/patterns.py`(결정적, LLM 없음).
- 용어: **도구 매핑** = Playbook 단계가 레지스트리 읽기 도구 키 라인을 얻음 · **근거 자료 확인** = Diagnosis 문단이 근거 자료로 지정했지만 Playbook 에 없는 조회를 확인 순서에 추가 · **조건식화** = 분기 후보가 확인 노드 출력 키만 쓰는 `근거 신호`를 얻음(나머지는 `when: "false"` + ambiguous_condition) · **원인 정규화** = 원인 어휘 코드로 분류(`unclassified` 제외) · **조치 매핑** = 조치 동사 절이 조치 레지스트리 이름을 얻음(신뢰도 ≥ 0.7).
- 분기별 조치·승인 등급·복구 확인은 원문에 없어 전부 (미확인) — 분기마다 `unmapped_action`(data.todo=branch_action) 검토 항목이 Phase 2 입력이다.

## 1. 전체 집계

| 범위 | 플레이북 | 확인 단계 → 도구 매핑 | 근거 자료 확인 추가 | Diagnosis 문단(가설/개요/fallback·mitigation) | 분기 후보 → 조건식화 | 원인 정규화 | 조치 후보 → 레지스트리 매핑 | 검증 오류(런북/스킬) | 검토 항목 |
|---|---|---|---|---|---|---|---|---|---|
| 전체 | 232 | 873/1651 (53%) | 67 | 1675 (1371/134/170) | 365/1375 (27%) | 856/1375 (62%) | 63/240 (26%) | 0/0 | 7373 |
| 대상 4개 카테고리 | 77 | 374/504 (74%) | 27 | 592 (460/64/68) | 225/464 (48%) | 385/464 (83%) | 44/145 (30%) | 0/0 | 2240 |
| 01-Control-Plane | 24 | 30/165 (18%) | 11 | 181 (138/18/25) | 22/138 (16%) | 69/138 (50%) | 1/8 (12%) | 0/0 | 806 |
| 02-Nodes | 24 | 81/167 (49%) | 4 | 167 (128/14/25) | 29/128 (23%) | 77/128 (60%) | 5/31 (16%) | 0/0 | 759 |
| 03-Pods | 41 | 220/278 (79%) | 13 | 298 (228/30/40) | 127/232 (55%) | 187/232 (81%) | 29/111 (26%) | 0/0 | 1185 |
| 04-Workloads | 25 | 104/153 (68%) | 10 | 197 (151/23/23) | 70/151 (46%) | 135/151 (89%) | 7/12 (58%) | 0/0 | 698 |
| 05-Networking | 27 | 45/180 (25%) | 14 | 224 (175/20/29) | 30/175 (17%) | 100/175 (57%) | 10/33 (30%) | 0/0 | 959 |
| 06-Storage | 9 | 29/66 (44%) | 1 | 64 (45/9/10) | 5/45 (11%) | 18/45 (40%) | 0/0 (-) | 0/0 | 270 |
| 07-RBAC | 6 | 5/42 (12%) | 2 | 43 (37/0/6) | 11/37 (30%) | 26/37 (70%) | 0/2 (0%) | 0/0 | 205 |
| 08-Configuration | 6 | 32/36 (89%) | 3 | 42 (30/6/6) | 9/30 (30%) | 27/30 (90%) | 0/5 (0%) | 0/0 | 148 |
| 09-Resource-Management | 8 | 43/52 (83%) | 3 | 71 (59/8/4) | 22/59 (37%) | 50/59 (85%) | 7/20 (35%) | 0/0 | 249 |
| 10-Monitoring-Autoscaling | 3 | 7/21 (33%) | 1 | 26 (22/3/1) | 6/22 (27%) | 13/22 (59%) | 1/2 (50%) | 0/0 | 108 |
| 11-Installation-Setup | 1 | 3/6 (50%) | 0 | 12 (10/1/1) | 2/10 (20%) | 6/10 (60%) | 2/2 (100%) | 0/0 | 41 |
| 12-Namespaces | 2 | 4/13 (31%) | 0 | 14 (12/2/0) | 0/12 (0%) | 0/12 (0%) | 0/0 (-) | 0/0 | 66 |
| 13-Proactive | 56 | 270/472 (57%) | 5 | 336 (336/0/0) | 32/336 (10%) | 148/336 (44%) | 1/14 (7%) | 0/0 | 1879 |

- 검증 오류 합계: 런북 0 · 스킬 0 (목표 0, 경고 허용)
- 조건식화된 분기의 원인 분포: node_pressure 54, quota_exceeded 38, bad_deploy 29, probe_misconfigured 29, app_crash 25, insufficient_capacity 25, image_pull_failure 19, missing_config 18, memory_limit_too_low 17, traffic_spike 17, cpu_limit_too_low 13, scheduling_failure 13, node_not_ready 11, image_pull_auth 10, memory_leak_suspected 9, dependency_unavailable 8, registry_rate_limited 8, config_change 6, hpa_max_reached 4, resource_constraint 4, rollout_stuck 3, memory_spike 2, registry_unreachable 2, resource_misconfigured 1

## 2. 대상 카테고리 플레이북별

| 플레이북 | 확인 단계 → 도구 | 근거 확인 | 문단(가설) | 분기 → 조건식 | 원인 정규화 | 조치 후보 → 매핑 | 검증 오류 | 검토 항목 |
|---|---|---|---|---|---|---|---|---|
| 03-Pods/CPUThrottlingHigh-container.md | 7/7 | 0 | 6(5) | 4/5 | 5/5 | 1/1 | 0/0 | 22 |
| 03-Pods/ContainerHighCPUThrottling-container.md | 7/7 | 1 | 6(5) | 3/5 | 4/5 | 1/1 | 0/0 | 25 |
| 03-Pods/ContainerHighMemoryUsage-container.md | 6/7 | 1 | 6(5) | 5/5 | 5/5 | 0/1 | 0/0 | 24 |
| 03-Pods/ContainerMemoryNearLimit-container.md | 7/7 | 2 | 6(5) | 5/6 | 6/6 | 1/4 | 0/0 | 33 |
| 03-Pods/ContainerRestartsFrequent-container.md | 7/7 | 1 | 6(5) | 4/5 | 5/5 | 0/2 | 0/0 | 26 |
| 03-Pods/CrashLoopBackOff-pod.md | 6/6 | 0 | 8(6) | 6/6 | 6/6 | 1/1 | 0/0 | 21 |
| 03-Pods/EvictedPods-pod.md | 6/7 | 0 | 8(6) | 6/6 | 6/6 | 2/7 | 0/0 | 31 |
| 03-Pods/FailedtoStartPodSandbox-pod.md | 3/6 | 0 | 7(5) | 1/5 | 1/5 | 1/3 | 0/0 | 32 |
| 03-Pods/ImagePullBackOff-registry.md | 3/7 | 0 | 7(5) | 5/5 | 5/5 | 0/1 | 0/0 | 25 |
| 03-Pods/KubeContainerOOMKilled-pod.md | 6/7 | 2 | 6(5) | 6/7 | 6/7 | 1/3 | 0/0 | 34 |
| 03-Pods/KubeContainerWaiting-pod.md | 6/6 | 0 | 7(5) | 2/5 | 5/5 | 1/4 | 0/0 | 29 |
| 03-Pods/KubePodContainerWaiting-pod.md | 6/7 | 0 | 6(5) | 3/5 | 3/5 | 0/0 | 0/0 | 24 |
| 03-Pods/KubePodCrashLooping-pod.md | 6/6 | 1 | 7(6) | 7/7 | 7/7 | 0/0 | 0/0 | 24 |
| 03-Pods/KubePodFrequentlyRestarting-pod.md | 7/7 | 0 | 6(5) | 3/5 | 5/5 | 2/2 | 0/0 | 26 |
| 03-Pods/KubePodImagePullBackOff-pod.md | 2/7 | 0 | 6(5) | 4/5 | 5/5 | 0/0 | 0/0 | 27 |
| 03-Pods/KubePodNotReady-pod.md | 7/7 | 0 | 8(6) | 6/6 | 6/6 | 2/5 | 0/0 | 29 |
| 03-Pods/KubePodPending-pod.md | 7/7 | 0 | 6(5) | 3/5 | 5/5 | 0/0 | 0/0 | 23 |
| 03-Pods/PendingPods-pod.md | 6/8 | 0 | 8(6) | 2/6 | 6/6 | 0/5 | 0/0 | 31 |
| 03-Pods/PodCannotAccessClusterInternalDNS-dns.md | 2/7 | 0 | 11(9) | 0/9 | 3/9 | 0/1 | 0/0 | 44 |
| 03-Pods/PodCannotConnecttoExternalServices-network.md | 1/6 | 0 | 7(5) | 0/5 | 3/5 | 0/0 | 0/0 | 30 |
| 03-Pods/PodFailsLivenessProbe-pod.md | 7/8 | 1 | 8(6) | 6/6 | 6/6 | 5/7 | 0/0 | 33 |
| 03-Pods/PodFailsReadinessProbe-pod.md | 6/8 | 0 | 8(6) | 5/6 | 6/6 | 1/4 | 0/0 | 32 |
| 03-Pods/PodIPConflict-network.md | 4/6 | 0 | 7(5) | 0/5 | 0/5 | 0/0 | 0/0 | 27 |
| 03-Pods/PodIPNotReachable-network.md | 5/6 | 0 | 7(5) | 1/5 | 3/5 | 0/0 | 0/0 | 25 |
| 03-Pods/PodLogsNotAvailable-pod.md | 3/6 | 0 | 8(6) | 0/6 | 0/6 | 0/5 | 0/0 | 36 |
| 03-Pods/PodLogsTruncated-pod.md | 3/8 | 0 | 8(6) | 2/6 | 2/6 | 1/4 | 0/0 | 38 |
| 03-Pods/PodSchedulingIgnoredNodeSelector-pod.md | 6/6 | 0 | 7(5) | 1/5 | 5/5 | 1/3 | 0/0 | 27 |
| 03-Pods/PodSecurityContext-pod.md | 4/6 | 0 | 7(5) | 2/5 | 4/5 | 0/6 | 0/0 | 28 |
| 03-Pods/PodStuckInTerminatingState-pod.md | 6/6 | 0 | 7(4) | 0/4 | 0/4 | 1/1 | 0/0 | 23 |
| 03-Pods/PodStuckinPendingDuetoNodeAffinity-pod.md | 6/6 | 0 | 8(6) | 0/6 | 6/6 | 0/8 | 0/0 | 35 |
| 03-Pods/PodTerminatedWithExitCode137-pod.md | 5/6 | 2 | 8(6) | 6/6 | 6/6 | 0/1 | 0/0 | 26 |
| 03-Pods/PodsExceedingResourceQuota-workload.md | 6/6 | 1 | 8(6) | 3/6 | 6/6 | 0/0 | 0/0 | 26 |
| 03-Pods/PodsNotBeingScheduled-pod.md | 7/7 | 0 | 9(8) | 2/8 | 8/8 | 0/5 | 0/0 | 33 |
| 03-Pods/PodsOverloadedDuetoMissingHPA-workload.md | 5/6 | 0 | 8(6) | 0/6 | 6/6 | 0/0 | 0/0 | 29 |
| 03-Pods/PodsRestartingFrequently-pod.md | 7/7 | 1 | 8(7) | 7/7 | 7/7 | 2/6 | 0/0 | 26 |
| 03-Pods/PodsStuckInUnknownState-pod.md | 5/9 | 0 | 7(6) | 1/6 | 3/6 | 0/2 | 0/0 | 34 |
| 03-Pods/PodsStuckinContainerCreatingState-pod.md | 6/8 | 0 | 7(5) | 4/5 | 5/5 | 0/3 | 0/0 | 30 |
| 03-Pods/PodsStuckinEvictedState-pod.md | 6/6 | 0 | 8(6) | 5/6 | 6/6 | 2/7 | 0/0 | 32 |
| 03-Pods/PodsStuckinImagePullBackOff-registry.md | 3/6 | 0 | 7(5) | 4/5 | 5/5 | 1/3 | 0/0 | 24 |
| 03-Pods/PodsStuckinInitState-pod.md | 6/8 | 0 | 7(5) | 2/5 | 5/5 | 1/4 | 0/0 | 34 |
| 03-Pods/PodsStuckinTerminatingState-pod.md | 6/7 | 0 | 8(5) | 1/5 | 1/5 | 1/1 | 0/0 | 27 |
| 04-Workloads/CannotScaleDeploymentBeyondNodeCapacity-workload.md | 6/6 | 0 | 8(6) | 3/6 | 6/6 | 0/0 | 0/0 | 25 |
| 04-Workloads/DaemonSetNotDeployingPodsonAllNodes-daemonset.md | 3/7 | 0 | 8(6) | 1/6 | 6/6 | 0/0 | 0/0 | 32 |
| 04-Workloads/DaemonSetPodsNotDeploying-daemonset.md | 2/6 | 0 | 7(5) | 1/5 | 4/5 | 0/0 | 0/0 | 28 |
| 04-Workloads/DaemonSetPodsNotRunningonSpecificNode-daemonset.md | 2/6 | 0 | 7(5) | 1/5 | 4/5 | 0/0 | 0/0 | 28 |
| 04-Workloads/DeploymentNotScalingProperly-deployment.md | 6/7 | 0 | 9(7) | 5/7 | 7/7 | 0/0 | 0/0 | 28 |
| 04-Workloads/DeploymentNotUpdating-deployment.md | 7/8 | 0 | 9(7) | 5/7 | 6/7 | 0/0 | 0/0 | 29 |
| 04-Workloads/HPAHorizontalPodAutoscalerNotScaling-workload.md | 5/6 | 1 | 8(6) | 2/6 | 5/6 | 1/3 | 0/0 | 28 |
| 04-Workloads/HPANotRespondingtoCustomMetrics-workload.md | 3/6 | 1 | 8(6) | 2/6 | 4/6 | 0/0 | 0/0 | 30 |
| 04-Workloads/HPANotRespondingtoMetrics-workload.md | 4/6 | 1 | 8(6) | 2/6 | 4/6 | 0/0 | 0/0 | 29 |
| 04-Workloads/InvalidMemoryCPURequests-workload.md | 4/5 | 1 | 8(6) | 4/6 | 5/6 | 2/2 | 0/0 | 25 |
| 04-Workloads/JobFailingToComplete-job.md | 4/6 | 2 | 13(11) | 6/11 | 7/11 | 3/3 | 0/0 | 41 |
| 04-Workloads/KubeDaemonSetMisScheduled-daemonset.md | 2/5 | 0 | 7(6) | 1/6 | 6/6 | 0/0 | 0/0 | 29 |
| 04-Workloads/KubeDaemonSetNotReady-daemonset.md | 7/7 | 0 | 6(5) | 2/5 | 5/5 | 0/0 | 0/0 | 24 |
| 04-Workloads/KubeDaemonSetNotScheduled-daemonset.md | 3/5 | 0 | 7(6) | 3/6 | 6/6 | 0/0 | 0/0 | 26 |
| 04-Workloads/KubeDaemonSetRolloutStuck-daemonset.md | 2/6 | 0 | 7(5) | 2/5 | 5/5 | 0/0 | 0/0 | 27 |
| 04-Workloads/KubeDeploymentGenerationMismatch-deployment.md | 6/6 | 0 | 9(7) | 5/7 | 7/7 | 0/0 | 0/0 | 25 |
| 04-Workloads/KubeDeploymentReplicasMismatch-deployment.md | 6/6 | 0 | 9(7) | 5/7 | 7/7 | 0/0 | 0/0 | 25 |
| 04-Workloads/KubeDeploymentRolloutStuck-deployment.md | 6/7 | 1 | 6(5) | 4/5 | 5/5 | 1/4 | 0/0 | 30 |
| 04-Workloads/KubeHpaMaxedOut-workload.md | 6/6 | 0 | 8(6) | 3/6 | 6/6 | 0/0 | 0/0 | 24 |
| 04-Workloads/KubeHpaReplicasMismatch-workload.md | 5/6 | 0 | 8(6) | 3/6 | 6/6 | 0/0 | 0/0 | 26 |
| 04-Workloads/KubeJobCompletion-workload.md | 4/6 | 1 | 8(6) | 2/6 | 4/6 | 0/0 | 0/0 | 29 |
| 04-Workloads/KubeJobFailed-workload.md | 4/6 | 0 | 8(6) | 4/6 | 6/6 | 0/0 | 0/0 | 26 |
| 04-Workloads/KubeStatefulSetGenerationMismatch-statefulset.md | 2/6 | 1 | 7(5) | 1/5 | 5/5 | 0/0 | 0/0 | 29 |
| 04-Workloads/KubeStatefulSetReplicasMismatch-statefulset.md | 3/6 | 0 | 7(5) | 2/5 | 4/5 | 0/0 | 0/0 | 26 |
| 04-Workloads/KubeStatefulSetUpdateNotRolledOut-statefulset.md | 2/6 | 1 | 7(5) | 1/5 | 5/5 | 0/0 | 0/0 | 29 |
| 09-Resource-Management/HighCPUUsage-compute.md | 4/6 | 2 | 12(10) | 3/10 | 7/10 | 0/6 | 0/0 | 42 |
| 09-Resource-Management/KubeCPUOvercommit-compute.md | 5/7 | 0 | 12(10) | 2/10 | 7/10 | 1/4 | 0/0 | 40 |
| 09-Resource-Management/KubeCPUQuotaOvercommit-namespace.md | 6/7 | 0 | 7(6) | 4/6 | 6/6 | 1/1 | 0/0 | 26 |
| 09-Resource-Management/KubeMemoryOvercommit-compute.md | 5/7 | 0 | 12(10) | 2/10 | 7/10 | 2/5 | 0/0 | 41 |
| 09-Resource-Management/KubeMemoryQuotaOvercommit-namespace.md | 6/7 | 0 | 7(6) | 4/6 | 6/6 | 1/1 | 0/0 | 26 |
| 09-Resource-Management/KubeQuotaAlmostFull-namespace.md | 5/6 | 0 | 7(6) | 1/6 | 6/6 | 1/1 | 0/0 | 28 |
| 09-Resource-Management/KubeQuotaExceeded-namespace.md | 6/6 | 0 | 7(6) | 4/6 | 6/6 | 1/1 | 0/0 | 23 |
| 09-Resource-Management/KubeQuotaFullyUsed-namespace.md | 6/6 | 1 | 7(5) | 2/5 | 5/5 | 0/1 | 0/0 | 23 |
| 10-Monitoring-Autoscaling/AutoscalerNotAddingNodes-autoscaler.md | 3/8 | 0 | 7(6) | 3/6 | 5/6 | 0/0 | 0/0 | 32 |
| 10-Monitoring-Autoscaling/AutoscalerScalingTooSlowly-autoscaler.md | 3/6 | 0 | 7(6) | 1/6 | 4/6 | 1/1 | 0/0 | 30 |
| 10-Monitoring-Autoscaling/MetricsServerShowsNoData-monitoring.md | 1/7 | 1 | 12(10) | 2/10 | 4/10 | 0/1 | 0/0 | 46 |

## 3. 상세 (원문 문단 → 조건식)

### 03-Pods/KubePodCrashLooping-pod.md

- 런북 `rb.scoutflo-kube-pod-crash-looping-pod` · 알럿 `KubePodCrashLooping`
- 확인 단계 6/6 (100%) 매핑, 근거 자료 확인 1개 추가 · 분기 7/7 (100%) 조건식화 · 조치 후보 0/0 (-) 매핑 · 검증 오류 0/0 · 검토 항목 24

**Playbook 단계 → 확인 순서**

| # | 원문 단계 | 도구 | 필터 인자 | 앵커 / 못 옮긴 이유 |
|---|---|---|---|---|
| 1 | Retrieve the Pod <pod-name> in namespace <namespace> and inspect its status and restart count to confirm cras… | `k8s.get_pod_status` | - | `#check-pod-status` |
| 2 | Retrieve events for the Pod <pod-name> in namespace <namespace> and filter for error patterns including 'Fail… | `k8s.get_events` | Failed, Error, CrashLoopBackOff, BackOff | `#check-events` |
| 3 | Retrieve logs from the Pod <pod-name> in namespace <namespace> for container <container-name> and filter for … | `loki.search` | fatal, panic, exception, failed to start, connection refused, permission denied | `#check-logs` |
| 4 | Retrieve the Deployment or StatefulSet <workload-name> in namespace <namespace> and check pod template parame… | `k8s.get_pod_spec_summary` | - | `#check-pod-spec` |
| 5 | Retrieve the Node <node-name> where pod <pod-name> is scheduled and verify node resource availability and con… | `k8s.get_node_conditions` | - | `#check-node-conditions` |
| 6 | Retrieve ConfigMap, Secret, and PersistentVolumeClaim resources referenced by pod <pod-name> in namespace <na… | `k8s.get_config_refs` | - | `#check-config-refs` |

**Diagnosis 문단 → 원인별 분기(조건식)**

| # | 종류 | 원문 문단 | 원인 | 조건식 (기준값) |
|---|---|---|---|---|
| 1 | hypothesis | Compare pod restart timestamps with deployment or StatefulSet change timestamps within 30 minutes and verify whether crashes began shortly after a co… | bad_deploy | `minutes_since_last_deploy <= params.deploy_window_min` (deploy_window_min=30) |
| 2 | hypothesis | Correlate pod crash timestamps with node condition transition times within 5 minutes and verify whether crashes coincide with node resource pressure … | node_pressure | `node_pressure == true` |
| 3 | hypothesis | Analyze restart frequency over the last 15 minutes to determine if restarts are constant (application crash on startup) or intermittent (resource con… | app_crash | `restarts_10m >= params.crashloop_restarts_10m` (crashloop_restarts_10m=3) |
| 3 | hypothesis | Analyze restart frequency over the last 15 minutes to determine if restarts are constant (application crash on startup) or intermittent (resource con… | resource_constraint | `restarts_10m > 0 and restarts_10m < params.crashloop_restarts_10m` (crashloop_restarts_10m=3) |
| 4 | hypothesis | Compare container exit codes and log error patterns across multiple restart cycles and verify whether the same error pattern repeats consistently, us… | app_crash | `len(matched_patterns) > 0` |
| 5 | hypothesis | Correlate pod crash timestamps with ConfigMap or Secret update timestamps within 5 minutes and verify whether crashes began after configuration chang… | config_change | `config_changed_minutes_ago <= params.config_window_min` (config_window_min=5) |
| 6 | hypothesis | Compare pod resource requests with node available resources at crash times and verify whether resource constraints prevent successful startup, using … | insufficient_capacity | `max_memory_request_ratio >= params.node_request_ratio or max_cpu_request_ratio >= params.node_request_ratio` (node_request_ratio=0.9) |
| 7 | fallback | If no correlation is found within the specified time windows: extend timeframes to 1 hour for deployment changes, review application logs for gradual… | - | 조치 후보 0 · 확인 후보 5 → 원인 불명(else) |

### 03-Pods/KubeContainerOOMKilled-pod.md

- 런북 `rb.scoutflo-kube-container-oom-killed-pod` · 알럿 `KubeContainerOOMKilled`
- 확인 단계 6/7 (86%) 매핑, 근거 자료 확인 2개 추가 · 분기 6/7 (86%) 조건식화 · 조치 후보 1/3 (33%) 매핑 · 검증 오류 0/0 · 검토 항목 34

**Playbook 단계 → 확인 순서**

| # | 원문 단계 | 도구 | 필터 인자 | 앵커 / 못 옮긴 이유 |
|---|---|---|---|---|
| 1 | Retrieve the Pod <pod-name> in namespace <namespace> and confirm container termination reason is OOMKilled wi… | `k8s.get_pod_status` | - | `#check-pod-status` |
| 2 | Retrieve container memory metrics (container_memory_working_set_bytes) leading up to the OOMKill event to und… | `prom.memory_trend` | - | `#check-memory-trend` |
| 3 | Retrieve container memory limit from pod spec and compare with peak memory usage to determine if limit is ins… | `k8s.get_resources` | - | `#check-resources` |
| 4 | Retrieve application logs before OOMKill using --previous flag and filter for memory-related patterns includi… | `loki.search` | heap, OutOfMemory, allocation failed, GC overhead | `#check-logs` |
| 5 | Retrieve memory usage trend over the last 24 hours and determine if memory grows continuously (leak) or spike… | `prom.memory_trend` | - | `#check-memory-trend-2` |
| 6 | Check if JVM heap size (for Java applications) is configured correctly relative to container memory limit, ac… | - | - | (미확인) jvm |
| 7 | Review Vertical Pod Autoscaler (VPA) recommendations if available for suggested memory limit adjustments. | `k8s.get_resources` | - | `#check-resources-2` |

**Diagnosis 문단 → 원인별 분기(조건식)**

| # | 종류 | 원문 문단 | 원인 | 조건식 (기준값) |
|---|---|---|---|---|
| 1 | hypothesis | Compare memory growth rate with request patterns and verify whether memory usage is proportional to load (needs scaling) or independent of load (memo… | traffic_spike | `traffic_trend in ['spike', 'rising']` |
| 1 | hypothesis | Compare memory growth rate with request patterns and verify whether memory usage is proportional to load (needs scaling) or independent of load (memo… | memory_leak_suspected | `mem_trend == 'rising' and traffic_trend == 'flat'` |
| 2 | hypothesis | Analyze memory usage pattern before OOMKill and verify whether it was gradual increase (leak) or sudden spike (specific operation), using high-resolu… | memory_leak_suspected | `mem_trend == 'rising'` |
| 2 | hypothesis | Analyze memory usage pattern before OOMKill and verify whether it was gradual increase (leak) or sudden spike (specific operation), using high-resolu… | memory_spike | `mem_trend == 'elevated'` |
| 3 | hypothesis | Correlate OOMKill timestamps with specific application operations (batch jobs, large queries, file processing) and verify whether specific operations… | memory_spike | `mem_trend == 'elevated'` |
| 4 | hypothesis | Check if the application uses off-heap memory (native memory, memory-mapped files, NIO buffers) that is not tracked in heap metrics but counts agains… | unclassified | (미완성) 맞는 문형 없음 |
| 5 | hypothesis | Verify if memory limit is significantly lower than request (unusual configuration) or if request equals limit (guaranteed QoS appropriate for memory-… | resource_misconfigured | `memory_limit_below_request == true` |
| 6 | fallback | If no correlation is found within the specified time windows: increase memory limit as immediate mitigation, enable heap dump on OOM for analysis, pr… | - | 조치 후보 3 · 확인 후보 2 → 원인 불명(else) |

fallback·mitigation 조치 후보: increase memory limit as immediate mitigation → `pr.update_resources`; enable heap dump on OOM for analysis → (미확인); consider splitting memory-intensive operations into separate pods → (미확인)

### 04-Workloads/KubeDeploymentRolloutStuck-deployment.md

- 런북 `rb.scoutflo-kube-deployment-rollout-stuck-deployment` · 알럿 `KubeDeploymentRolloutStuck`
- 확인 단계 6/7 (86%) 매핑, 근거 자료 확인 1개 추가 · 분기 4/5 (80%) 조건식화 · 조치 후보 1/4 (25%) 매핑 · 검증 오류 0/0 · 검토 항목 30

**Playbook 단계 → 확인 순서**

| # | 원문 단계 | 도구 | 필터 인자 | 앵커 / 못 옮긴 이유 |
|---|---|---|---|---|
| 1 | Retrieve the Deployment <deployment-name> in namespace <namespace> and check rollout status and conditions. | `k8s.get_deployment` | - | `#check-deployment` |
| 2 | Identify the new ReplicaSet and check why its pods are not becoming ready. | `k8s.get_deployment` | - | `#check-deployment-2` |
| 3 | Retrieve pods from the new ReplicaSet and check their status (Pending, CrashLoopBackOff, ImagePullBackOff). | `k8s.get_pod_status` | - | `#check-pod-status` |
| 4 | Retrieve events for the failing pods to identify specific failure reasons. | `k8s.get_events` | - | `#check-events` |
| 5 | Check if readiness probes are failing on new pods. | `k8s.get_probe_config` | - | `#check-probe-config` |
| 6 | Verify resource requests can be satisfied by cluster capacity. | `k8s.get_resources` | - | `#check-resources` |
| 7 | Check for PodDisruptionBudget blocking the rollout. | - | - | (미확인) poddisruptionbudget |

**Diagnosis 문단 → 원인별 분기(조건식)**

| # | 종류 | 원문 문단 | 원인 | 조건식 (기준값) |
|---|---|---|---|---|
| 1 | hypothesis | Analyze new pod failures to categorize: CrashLoopBackOff indicates application or configuration issues, Pending indicates resource or scheduling issu… | app_crash | `crashloop == true` |
| 2 | hypothesis | Check readiness probe configuration and verify probes are appropriate for the application startup time, using probe settings and application startup … | probe_misconfigured | `readiness_failures_10m > 0` |
| 3 | hypothesis | Verify the new image is correct, accessible, and functional by checking image tag and pull status, using image configuration and pull events as suppo… | image_pull_failure | `image_pull_failures > 0` |
| 4 | hypothesis | Compare new pod spec with old working pods to identify configuration changes that may cause failures, using deployment revision diff as supporting ev… | bad_deploy | `deployed_recently == true` |
| 5 | hypothesis | Check for PDB violations that prevent old pods from being terminated before new pods are ready, using PDB status and eviction events as supporting ev… | rollout_stuck | (미완성) 맞는 문형 없음 |
| 6 | fallback | If no correlation is found within the specified time windows: rollback deployment to previous working version, fix the new version issues, redeploy w… | - | 조치 후보 4 · 확인 후보 1 → 원인 불명(else) |

fallback·mitigation 조치 후보: rollback deployment to previous working version → `pr.rollback`; fix the new version issues → (미확인); redeploy with fixes → (미확인); increase progress deadline if startup is legitimately slow → (미확인)

### 03-Pods/PodFailsLivenessProbe-pod.md

- 런북 `rb.scoutflo-pod-fails-liveness-probe-pod` · 알럿 `PodFailsLivenessProbe`
- 확인 단계 7/8 (88%) 매핑, 근거 자료 확인 1개 추가 · 분기 6/6 (100%) 조건식화 · 조치 후보 5/7 (71%) 매핑 · 검증 오류 0/0 · 검토 항목 33

**Playbook 단계 → 확인 순서**

| # | 원문 단계 | 도구 | 필터 인자 | 앵커 / 못 옮긴 이유 |
|---|---|---|---|---|
| 1 | Describe pod <pod-name> in namespace <namespace> to see restart count, last termination reason, and Events sh… | `k8s.get_pod_status` | - | `#check-pod-status` |
| 2 | Retrieve events for pod <pod-name> in namespace <namespace> filtered by reason Unhealthy to see liveness prob… | `k8s.get_events` | Unhealthy | `#check-events` |
| 3 | Retrieve the liveness probe configuration for pod <pod-name> in namespace <namespace> to see path, port, time… | `k8s.get_probe_config` | - | `#check-probe-config` |
| 4 | Execute a request to the liveness probe endpoint from inside pod <pod-name> to verify the endpoint is respond… | - | - | (미확인) execute |
| 5 | Retrieve logs from pod <pod-name> in namespace <namespace> including previous container instance to see what … | `loki.search` | - | `#check-logs` |
| 6 | Check the last termination reason for pod <pod-name> in namespace <namespace> - if OOMKilled, the application… | `k8s.get_pod_status` | - | `#check-pod-status-2` |
| 7 | Describe Deployment <deployment-name> in namespace <namespace> to review probe configuration and check if ini… | `k8s.get_pod_spec_summary` | - | `#check-pod-spec` |
| 8 | Retrieve resource usage metrics for pod <pod-name> in namespace <namespace> to see if CPU/memory is at limits… | `k8s.get_resources` | - | `#check-resources` |

**Diagnosis 문단 → 원인별 분기(조건식)**

| # | 종류 | 원문 문단 | 원인 | 조건식 (기준값) |
|---|---|---|---|---|
| 1 | overview | Analyze pod events from Playbook steps 1-2 to identify liveness probe failures. Events showing "Unhealthy" with "Liveness probe failed" include the s… | - | - |
| 2 | hypothesis | If last termination reason shows "OOMKilled" (from Playbook step 6), the application ran out of memory before the liveness probe failed. Address memo… | memory_limit_too_low | `last_reason == 'OOMKilled'` |
| 3 | hypothesis | If events show "connection refused" or "timeout" for probes: - Application crashed or hung before probe execution - Check previous container logs (Pl… | app_crash | `last_reason == 'Error' and exit_code != 0` |
| 4 | hypothesis | If events show HTTP error codes, the application is responding but unhealthy: - Check application logs for errors at probe failure timestamps - Inves… | probe_misconfigured | `liveness_failures > 0` |
| 5 | hypothesis | If resource usage is at limits (from Playbook step 8), the application may be too slow to respond to probes: - CPU throttling causes slow response ti… | resource_constraint | `memory_usage_mi_p50_1h >= memory_limit_mi * params.memory_usage_high_ratio` (memory_usage_high_ratio=0.9) |
| 6 | hypothesis | If probe configuration has aggressive settings (from Playbook step 3), adjust: - timeoutSeconds too short for application response time - periodSecon… | probe_misconfigured | `liveness_failures > 0` |
| 7 | hypothesis | If endpoint responds when tested manually (from Playbook step 4) but probe fails during normal operation, the application becomes unresponsive under … | traffic_spike | `traffic_trend in ['spike', 'rising']` |
| 8 | mitigation | To resolve liveness probe failures: Fix the underlying application issue causing unresponsiveness, adjust probe timing to be more tolerant, increase … | - | 조치 후보 4 · 확인 후보 0 |

fallback·mitigation 조치 후보: Fix the underlying application issue causing unresponsiveness → (미확인); adjust probe timing to be more tolerant → `pr.update_probe`; increase resource limits if constrained → `pr.update_resources`; ensure the liveness endpoint performs minimal work (avoid database queries in l… → (미확인)

### 03-Pods/ImagePullBackOff-registry.md

- 런북 `rb.scoutflo-image-pull-back-off-registry` · 알럿 `ImagePullBackOff` · Playbook 하위 절 `For AI Agents (NLP)` 사용
- 확인 단계 3/7 (43%) 매핑, 근거 자료 확인 0개 추가 · 분기 5/5 (100%) 조건식화 · 조치 후보 0/1 (0%) 매핑 · 검증 오류 0/0 · 검토 항목 25

**Playbook 단계 → 확인 순서**

| # | 원문 단계 | 도구 | 필터 인자 | 앵커 / 못 옮긴 이유 |
|---|---|---|---|---|
| 1 | Describe pod <pod-name> in namespace <namespace> to see the exact error message for image pull failure - look… | `k8s.get_pod_status` | - | `#check-pod-status` |
| 2 | Retrieve events for pod <pod-name> in namespace <namespace> filtered by reason Failed and sorted by timestamp… | `k8s.get_events` | Failed | `#check-events` |
| 3 | Verify the image exists and is accessible: retrieve the image name for pod <pod-name> in namespace <namespace… | - | - | (미확인) manually |
| 4 | Check imagePullSecrets configuration: retrieve the imagePullSecrets for pod <pod-name> in namespace <namespac… | - | - | (미확인) imagepullsecret |
| 5 | Describe Deployment <deployment-name> in namespace <namespace> to verify the image reference is correct (regi… | `k8s.get_pod_spec_summary` | - | `#check-pod-spec` |
| 6 | Test registry connectivity from a pod in the same namespace by executing a request to the registry URL. | - | - | (미확인) test registry connectivity |
| 7 | Check node disk space where pod is scheduled by SSH to the node - insufficient disk prevents image pulls. | - | - | (미확인) ssh |

**Diagnosis 문단 → 원인별 분기(조건식)**

| # | 종류 | 원문 문단 | 원인 | 조건식 (기준값) |
|---|---|---|---|---|
| 1 | overview | Analyze pod events from Playbook to identify the specific image pull error. Events showing "unauthorized" or "authentication required" indicate crede… | - | - |
| 2 | hypothesis | If events indicate authentication failure, verify imagePullSecrets configuration from Playbook output. Check if the Secret exists, contains valid cre… | image_pull_auth | `image_pull_reason == 'unauthorized'` |
| 3 | hypothesis | If events indicate image not found, verify the image name and tag exist in the registry. Check if the image was recently deleted, the tag was overwri… | image_pull_failure | `image_pull_reason == 'not_found'` |
| 4 | hypothesis | If events indicate network or connectivity issues, use the Playbook registry connectivity test results. Check if the node can reach the registry, if … | registry_unreachable | `image_pull_reason == 'network'` |
| 5 | hypothesis | If events indicate rate limiting (e.g., "too many requests"), check if the registry has pull quotas. For Docker Hub, anonymous pulls are limited - ve… | registry_rate_limited | `image_pull_reason == 'rate_limited'` |
| 6 | hypothesis | If events indicate disk space issues or "no space left on device", verify node disk space from Playbook checks. The kubelet requires sufficient disk … | node_pressure | `image_pull_reason == 'no_space'` |
| 7 | fallback | If no clear cause is identified from events: Check if the image uses a digest that no longer exists, verify if a private registry requires VPN or spe… | - | 조치 후보 0 · 확인 후보 4 → 원인 불명(else) |

## 4. 해석

- 확인 단계는 대상 자원(Pod·events·logs·Deployment·Node·ConfigMap/Secret/PVC·HPA·quota·metrics)이 분명해 대부분 결정적으로 옮겨진다. 못 옮긴 단계는 노드 SSH·exec·연결 시험·PDB·CNI·kubelet·cluster autoscaler·StatefulSet/DaemonSet 처럼 레지스트리(D-8)에 도구가 없는 대상이다.
- Diagnosis 문단은 "Compare/Correlate X with Y within N minutes and verify whether H" 형이 많아 시간 창·추세·이분 문형을 패턴 사전으로 조건식화할 수 있다. 조건식화하지 못한 문단은 (a) 관측 도구가 없는 대상(CNI·런타임·GC·보안 정책) 또는 (b) 패턴 사전에 문형이 없는 경우다 → Phase 2 LLM 초안·사람 편집 대상(검토 항목 data.todo=branch_condition).
- 원문 조치는 대부분 fallback 문장 속 나열이며 분기와 연결되지 않는다(조치 후보는 `## 조치` 에만 남고 스킬에서 빠진다).
