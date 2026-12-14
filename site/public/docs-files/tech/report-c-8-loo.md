# C-8 leave-one-out 평가 — 런북 하나를 가리고 재생성

> 재생성: `.venv/bin/python -m sero.generate.loo --out docs/reports/C-8-loo.md` (tests/test_generate.py 가 재생성 결과와 이 파일의 일치를 확인한다). 생성기 = OfflineGenerator(결정적).

## 방법

- 가림: C-1~C-4 런북 하나와 짝 스킬을 카탈로그에서 빼고 나머지를 시드(활성) — 문서 검색·이웃 스킬에서도 빠진다.
- Signal: 원본 `alerts[0]`, 서비스 `*`. 근거 조건 두 가지:
  - **문서+이웃**: 제공 문서(저장소 runbooks/ + kube-prometheus 원문) + 활성 이웃 스킬, 사건 기록 없음
  - **문서+이웃+사건**: 위 + A-8 시나리오 14종을 시뮬레이터로 재현해 합성한 사건 이벤트(진단 원인·성공 조치·확인 조건; 런북·분기 이름은 없음)
- 지표: 확인 순서 도구 집합 재현율·정밀도, 분기 수(원인 불명 포함)·원인 재현율, 조치 이름 재현율·정밀도, 미확인 항목 비율, C-6 검증·lint 오류, 재생성 런북 → C-7 변환 스킬의 C-10 일관성.

## 요약

| 가린 런북 | 근거 | 도구 재현율 | 도구 정밀도 | 분기 수(원본→재생성) | 원인 재현율 | 조치 재현율 | 조치 정밀도 | 미확인 비율 | 검증/lint 오류 | C-10 (오류/경고/정보) |
|---|---|---|---|---|---|---|---|---|---|---|
| rb.pod-restart | 문서+이웃 | 0.33 (4/12) | 0.80 | 10→1 | 0.00 | 0.20 | 1.00 | 0.33 (3/9) | 0/0 | OK (0/1/1) |
| rb.pod-restart | 문서+이웃+사건 | 0.75 (9/12) | 0.75 | 10→7 | 0.75 | 1.00 | 1.00 | 0.04 (1/27) | 0/0 | OK (0/0/0) |
| rb.resource-usage | 문서+이웃 | 0.08 (1/13) | 1.00 | 5→1 | 0.00 | 0.00 | - | 0.25 (1/4) | 0/0 | OK (0/1/0) |
| rb.resource-usage | 문서+이웃+사건 | 0.61 (8/13) | 1.00 | 5→4 | 0.38 | 0.75 | 1.00 | 0.00 (0/18) | 0/0 | OK (0/0/0) |
| rb.http-5xx | 문서+이웃 | 0.00 (0/9) | - | 6→1 | 0.00 | 0.00 | - | 0.50 (2/4) | 0/0 | OK (0/1/1) |
| rb.http-5xx | 문서+이웃+사건 | 0.67 (6/9) | 0.86 | 6→4 | 0.60 | 1.00 | 1.00 | 0.00 (0/17) | 0/0 | OK (0/0/0) |
| rb.deploy-failure | 문서+이웃 | 0.27 (3/11) | 0.60 | 2→1 | 0.00 | 0.67 | 1.00 | 0.27 (3/11) | 0/0 | OK (0/1/2) |
| rb.deploy-failure | 문서+이웃+사건 | 0.64 (7/11) | 0.78 | 2→3 | 0.50 | 1.00 | 1.00 | 0.06 (1/18) | 0/0 | OK (0/0/1) |

## 조건 비교(평균)

| 근거 | 도구 재현율 | 원인 재현율 | 조치 재현율 | 미확인 비율 |
|---|---|---|---|---|
| 문서+이웃 | 0.17 | 0.00 | 0.22 | 0.34 |
| 문서+이웃+사건 | 0.67 | 0.56 | 0.94 | 0.02 |

## 런북별 상세

### rb.pod-restart — 문서+이웃 (`KubePodCrashLooping`)

- 근거: 사건 0건 - · 문서 `catalog/seeds/upstream/kube-prometheus/KubePodCrashLooping.md`, `catalog/seeds/upstream/kube-prometheus/KubePodNotReady.md` · 이웃 `sk.deploy-failure(shared_tools)`, `sk.http-5xx(shared_tools)`, `sk.resource-usage(shared_tools)`
- 놓친 도구: `deploy.history`, `k8s.get_deployment`, `k8s.get_node_conditions`, `k8s.get_quota`, `k8s.get_resources`, `prom.cpu_throttling`, `prom.memory_trend`, `prom.request_rate` · 추가 도구: `k8s.get_probe_config`
- 놓친 원인: `bad_deploy`, `config_reference_missing`, `dependency_unavailable`, `memory_leak_suspected`, `memory_limit_too_low`, `probe_misconfigured`, `traffic_spike`, `transient_restart`
- 놓친 조치: `notify.oncall`, `pr.rollback`, `pr.scale_out`, `pr.update_resources` · 추가 조치: -
- 미확인 절: -

### rb.pod-restart — 문서+이웃+사건 (`KubePodCrashLooping`)

- 근거: 사건 6건 `inc-bad-deploy-crash`, `inc-dependency-wait`, `inc-low-memory-limit`, `inc-oom-leak`, `inc-oom-traffic-spike`, `inc-probe-failure` · 문서 `catalog/seeds/upstream/kube-prometheus/KubePodCrashLooping.md`, `catalog/seeds/upstream/kube-prometheus/KubePodNotReady.md` · 이웃 `sk.resource-usage(shared_tools)`, `sk.deploy-failure(shared_tools)`, `sk.http-5xx(shared_tools)`
- 놓친 도구: `k8s.get_node_conditions`, `k8s.get_quota`, `prom.cpu_throttling` · 추가 도구: `argocd.revision_diff`, `k8s.get_hpa`, `k8s.get_probe_config`
- 놓친 원인: `config_reference_missing`, `transient_restart`
- 놓친 조치: - · 추가 조치: -
- 미확인 절: -

### rb.resource-usage — 문서+이웃 (`SeroContainerMemoryHigh`)

- 근거: 사건 0건 - · 문서 `catalog/seeds/upstream/kube-prometheus/KubeMemoryOvercommit.md` · 이웃 `sk.pod-restart(shared_tools)`
- 놓친 도구: `deploy.history`, `deps.status`, `k8s.get_deployment`, `k8s.get_hpa`, `k8s.get_node_conditions`, `k8s.get_pod_status`, `k8s.get_quota`, `prom.cpu_throttling`, `prom.error_rate`, `prom.latency_p95`, `prom.memory_trend`, `prom.request_rate` · 추가 도구: -
- 놓친 원인: `alert_noise`, `app_cache_growth`, `cpu_capacity_shortage`, `cpu_limit_too_low`, `hpa_max_reached`, `memory_leak_suspected`, `memory_limit_too_low`, `traffic_spike`
- 놓친 조치: `alert.tune`, `notify.developer`, `pr.scale_out`, `pr.update_resources` · 추가 조치: -
- 미확인 절: -

### rb.resource-usage — 문서+이웃+사건 (`SeroContainerMemoryHigh`)

- 근거: 사건 3건 `inc-resource-noise`, `inc-cpu-throttling`, `inc-hpa-maxed` · 문서 `catalog/seeds/upstream/kube-prometheus/KubeMemoryOvercommit.md` · 이웃 `sk.pod-restart(shared_tools)`, `sk.deploy-failure(shared_tools)`, `sk.http-5xx(shared_tools)`
- 놓친 도구: `deploy.history`, `deps.status`, `k8s.get_deployment`, `k8s.get_node_conditions`, `k8s.get_quota` · 추가 도구: -
- 놓친 원인: `app_cache_growth`, `cpu_capacity_shortage`, `memory_leak_suspected`, `memory_limit_too_low`, `traffic_spike`
- 놓친 조치: `notify.developer` · 추가 조치: -
- 미확인 절: -

### rb.http-5xx — 문서+이웃 (`SeroHigh5xxRate`)

- 근거: 사건 0건 - · 문서 - · 이웃 -
- 놓친 도구: `alerts.firing`, `deploy.history`, `deps.neighbor_status`, `deps.status`, `flagd.history`, `k8s.get_node_conditions`, `loki.search`, `prom.error_rate`, `tempo.error_traces` · 추가 도구: -
- 놓친 원인: `bad_deploy_errors`, `cascading_failure`, `downstream_failure`, `flag_change`, `multiple_causes`
- 놓친 조치: `notify.oncall`, `pr.rollback`, `pr.update_config` · 추가 조치: -
- 미확인 절: `impact`, `meaning`

### rb.http-5xx — 문서+이웃+사건 (`SeroHigh5xxRate`)

- 근거: 사건 3건 `inc-deploy-5xx`, `inc-downstream-5xx`, `inc-flag-5xx` · 문서 - · 이웃 `sk.pod-restart(shared_tools)`, `sk.resource-usage(shared_tools)`, `sk.deploy-failure(shared_tools)`
- 놓친 도구: `alerts.firing`, `deps.neighbor_status`, `k8s.get_node_conditions` · 추가 도구: `k8s.get_pod_status`
- 놓친 원인: `cascading_failure`, `multiple_causes`
- 놓친 조치: - · 추가 조치: -
- 미확인 절: -

### rb.deploy-failure — 문서+이웃 (`KubeDeploymentReplicasMismatch`)

- 근거: 사건 0건 - · 문서 `catalog/seeds/upstream/kube-prometheus/KubeDeploymentReplicasMismatch.md`, `catalog/seeds/upstream/kube-prometheus/KubeDeploymentGenerationMismatch.md` · 이웃 `sk.resource-usage(shared_tools)`, `sk.pod-restart(shared_tools)`, `sk.http-5xx(shared_tools)`
- 놓친 도구: `argocd.app_status`, `argocd.revision_diff`, `k8s.get_events`, `k8s.get_quota`, `repo.get_commit`, `repo.get_diff`, `repo.get_pull_request`, `repo.match_error` · 추가 도구: `k8s.get_hpa`, `k8s.get_resources`
- 놓친 원인: `bad_deploy`, `cluster_capacity_shortage`, `image_pull_failure`, `quota_exceeded`
- 놓친 조치: `argocd.rollback_revision` · 추가 조치: -
- 미확인 절: -

### rb.deploy-failure — 문서+이웃+사건 (`KubeDeploymentReplicasMismatch`)

- 근거: 사건 2건 `inc-image-pull-backoff`, `inc-quota-exceeded` · 문서 `catalog/seeds/upstream/kube-prometheus/KubeDeploymentReplicasMismatch.md`, `catalog/seeds/upstream/kube-prometheus/KubeDeploymentGenerationMismatch.md` · 이웃 `sk.pod-restart(shared_tools)`, `sk.resource-usage(shared_tools)`, `sk.http-5xx(shared_tools)`
- 놓친 도구: `repo.get_commit`, `repo.get_diff`, `repo.get_pull_request`, `repo.match_error` · 추가 도구: `k8s.get_hpa`, `k8s.get_resources`
- 놓친 원인: `bad_deploy`, `cluster_capacity_shortage`
- 놓친 조치: - · 추가 조치: -
- 미확인 절: -

## 해석

- 사건 기록이 없으면 확인 순서는 문서·이웃 스킬에서만 오고, 분기는 원인 불명(else)과 문서 단서뿐이라 원인 재현율이 낮다 — 카드 C-8 이 사건 기록(B-12)을 근거로 요구하는 이유.
- 사건 기록이 있으면 진단 원인마다 분기가 생기고 성공 조치가 연결된다. 근거 신호는 관측 조건 그대로라 원본보다 구체적(서비스·flag 이름 등)일 수 있어 검토 항목으로 남긴다.
- **한계(낙관 편향)**: 합성 사건의 도구 조회·확인 조건은 A-8 시나리오 `expect`(정답 관측 신호)에서 온다. 시나리오는 C-1~C-4 런북과 함께 작성되어 원본의 도구 선택과 상관이 높으므로, 사건 조건의 도구 재현율 1.00 은 상한값으로 읽는다. 실제 B-12 사건(사람·D-3 조사 기록)으로 다시 재야 한다.
- 사건이 없는 계열 원인(예: resource-usage 의 메모리 원인들은 pod-restart 계열 알럿 사건에만 있음)은 재현되지 않는다 — 사건 선택이 알럿 계열 단위이기 때문.
- 재생성 런북은 모두 C-6 검증 오류 0, C-7 변환 후 C-10 일관성 오류 0 이어야 한다(테스트 고정). 결과 스킬은 draft 로만 저장된다.
