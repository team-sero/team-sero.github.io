# C-7 변환 비교 리포트 — 변환 스킬 vs 사람이 쓴 스킬

> 자동 생성 문서. 재생성: `.venv/bin/python -m sero.convert.compare --out docs/reports/C-7-compare.md`
> 변환기: `sero.convert.convert_runbook` (OfflineExtractor, 결정적). 사람 스킬: `catalog/skills/sk.*/skill.yaml`.

## 요약

| 카드 | 런북 | 노드 | 엣지 | decide ref | decide 대상(조치) | decide when 정확 | from | 도구·조치 | 검증 오류 | 검토 항목 |
|---|---|---|---|---|---|---|---|---|---|---|
| C-1 | `rb.pod-restart` | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 0 | 0 |
| C-2 | `rb.resource-usage` | 100% | 72% | 100% | 100% | 50% | 100% | 100% | 0 | 5 |
| C-3 | `rb.http-5xx` | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 0 | 1 |
| C-4 | `rb.deploy-failure` | 100% | 81% | 100% | 100% | 33% | 100% | 100% | 0 | 3 |
| **평균** | | **100%** | **88%** | **100%** | **100%** | **71%** | **100%** | **100%** | | |

- 노드·엣지: 사람 스킬 기준 일치 비율(id·from·to·when 문자열 비교). decide when 정확 = 같은 ref 의 조건 집합이 같음.
- `refined` = 런북 한 분기를 사람이 원인별로 엣지 여러 개(조건 세분화)로 나눈 경우. 런북 근거 신호만으로는 재현할 수 없어 변환기는 ambiguous_condition 검토 항목을 남긴다.

## C-1 `rb.pod-restart` → `sk.pod-restart`

- 노드 사람 25 / 변환 25 / 공통 25, 엣지 사람 33 / 변환 33 / 공통 33
- 검토 항목 0: 없음

| decide ref | 사람 엣지 | 변환 엣지 | 대상 일치 | when |
|---|---|---|---|---|
| `branch-bad-deploy` | 1 | 1 | O | exact |
| `branch-config-ref-after-deploy` | 1 | 1 | O | exact |
| `branch-config-ref-missing` | 1 | 1 | O | exact |
| `branch-dependency-wait` | 1 | 1 | O | exact |
| `branch-low-limit` | 1 | 1 | O | exact |
| `branch-oom-after-deploy` | 1 | 1 | O | exact |
| `branch-oom-leak` | 1 | 1 | O | exact |
| `branch-oom-traffic` | 1 | 1 | O | exact |
| `branch-probe-failure` | 1 | 1 | O | exact |
| `branch-transient-restart` | 1 | 1 | O | exact |
| `escalate-unknown` | 1 | 1 | O | exact |

차이 목록:

- 조치 인자: act_delegate_dependency 사람 스킬에만 ['summary']
- 조치 인자: act_notify_config_owner 사람 스킬에만 ['summary']
- 조치 인자: act_notify_developer 사람 스킬에만 ['summary']
- applies_when.alerts: 변환 ['KubePodCrashLooping', 'SeroPodRestartLoop', 'KubePodNotReady', 'KubeContainerWaiting'] / 사람 ['KubePodCrashLooping', 'SeroPodRestartLoop']
- relations 2개는 사람 스킬에만(변환기는 관계를 만들지 않음 — F-3)

## C-2 `rb.resource-usage` → `sk.resource-usage`

- 노드 사람 27 / 변환 27 / 공통 27, 엣지 사람 36 / 변환 34 / 공통 26
- 검토 항목 5: ambiguous_condition 4, unverified 1

| decide ref | 사람 엣지 | 변환 엣지 | 대상 일치 | when |
|---|---|---|---|---|
| `branch-app-behavior` | 2 | 1 | O | refined |
| `branch-config-limit` | 3 | 3 | O | refined |
| `branch-cpu-capacity` | 1 | 1 | O | exact |
| `branch-noise` | 1 | 1 | O | exact |
| `branch-traffic-proportional` | 2 | 1 | O | refined |
| `escalate-unknown` | 1 | 1 | O | exact |

차이 목록:

- 조치 인자: act_notify_developer 사람 스킬에만 ['summary']
- 조치 cause 다름: act_notify_developer 변환 None / 사람 memory_leak_suspected
- 인자 다름: check_cpu 변환 {'namespace': '$inputs.namespace', 'service': '$inputs.service', 'minutes': 30} / 사람 {'namespace': '$inputs.namespace', 'service': '$inputs.service', 'minutes': '$params.window_minutes'}
- 인자 다름: check_demand 변환 {'namespace': '$inputs.namespace', 'service': '$inputs.service', 'minutes': 30} / 사람 {'namespace': '$inputs.namespace', 'service': '$inputs.service', 'minutes': '$params.window_minutes'}
- 인자 다름: check_errors 변환 {'namespace': '$inputs.namespace', 'service': '$inputs.service', 'minutes': 30} / 사람 {'namespace': '$inputs.namespace', 'service': '$inputs.service', 'minutes': '$params.window_minutes'}
- 인자 다름: check_latency 변환 {'namespace': '$inputs.namespace', 'service': '$inputs.service', 'minutes': 30} / 사람 {'namespace': '$inputs.namespace', 'service': '$inputs.service', 'minutes': '$params.window_minutes'}
- 인자 다름: check_memory 변환 {'namespace': '$inputs.namespace', 'service': '$inputs.service', 'minutes': 30} / 사람 {'namespace': '$inputs.namespace', 'service': '$inputs.service', 'minutes': '$params.window_minutes'}
- 인자 다름: check_traffic 변환 {'namespace': '$inputs.namespace', 'service': '$inputs.service', 'minutes': 30} / 사람 {'namespace': '$inputs.namespace', 'service': '$inputs.service', 'minutes': '$params.window_minutes'}
- 분기 rb.resource-usage#branch-app-behavior: 사람 스킬이 원인별로 조건을 세분화(2개 엣지) — 변환은 런북 근거 신호 그대로
- 분기 rb.resource-usage#branch-config-limit: 사람 스킬이 원인별로 조건을 세분화(3개 엣지) — 변환은 런북 근거 신호 그대로
- 분기 rb.resource-usage#branch-traffic-proportional: 사람 스킬이 원인별로 조건을 세분화(2개 엣지) — 변환은 런북 근거 신호 그대로
- applies_when.alerts: 변환 ['SeroContainerMemoryHigh', 'SeroContainerCpuHigh', 'CPUThrottlingHigh', 'KubeHpaMaxedOut', 'KubeMemoryOvercommit', 'KubeCPUOvercommit'] / 사람 ['SeroContainerMemoryHigh', 'SeroContainerCpuHigh', 'CPUThrottlingHigh', 'KubeHpaMaxedOut']
- params 사람 스킬에만: ['window_minutes']
- relations 1개는 사람 스킬에만(변환기는 관계를 만들지 않음 — F-3)

## C-3 `rb.http-5xx` → `sk.http-5xx`

- 노드 사람 18 / 변환 18 / 공통 18, 엣지 사람 19 / 변환 19 / 공통 19
- 검토 항목 1: unverified 1

| decide ref | 사람 엣지 | 변환 엣지 | 대상 일치 | when |
|---|---|---|---|---|
| `branch-cascade` | 1 | 1 | O | exact |
| `branch-config-flag` | 1 | 1 | O | exact |
| `branch-deploy` | 1 | 1 | O | exact |
| `branch-downstream` | 1 | 1 | O | exact |
| `branch-multi-cause` | 1 | 1 | O | exact |
| `branch-unknown` | 1 | 1 | O | exact |

차이 목록:

- 조치 인자: act_delegate_downstream 사람 스킬에만 ['summary']
- 인자 다름: check_logs 변환 {'namespace': '$inputs.namespace', 'service': '$inputs.service', 'level': 'error', 'minutes': 15} / 사람 {'namespace': '$inputs.namespace', 'service': '$inputs.service', 'level': 'error', 'minutes': '$params.log_window_minutes'}
- params 사람 스킬에만: ['log_window_minutes']
- relations 1개는 사람 스킬에만(변환기는 관계를 만들지 않음 — F-3)

## C-4 `rb.deploy-failure` → `sk.deploy-failure`

- 노드 사람 19 / 변환 19 / 공통 19, 엣지 사람 21 / 변환 20 / 공통 17
- 검토 항목 3: ambiguous_condition 2, unverified 1

| decide ref | 사람 엣지 | 변환 엣지 | 대상 일치 | when |
|---|---|---|---|---|
| `branch-cluster-cause` | 2 | 2 | O | refined |
| `branch-new-revision` | 2 | 1 | O | refined |
| `escalate-unknown` | 1 | 1 | O | exact |

차이 목록:

- 조치 인자: act_notify_capacity 사람 스킬에만 ['summary']
- 조치 인자: act_notify_quota 사람 스킬에만 ['summary']
- 분기 rb.deploy-failure#branch-cluster-cause: 사람 스킬이 원인별로 조건을 세분화(2개 엣지) — 변환은 런북 근거 신호 그대로
- 분기 rb.deploy-failure#branch-new-revision: 사람 스킬이 원인별로 조건을 세분화(2개 엣지) — 변환은 런북 근거 신호 그대로
- relations 1개는 사람 스킬에만(변환기는 관계를 만들지 않음 — F-3)

## 오픈소스 원문 import → 변환 (kube-prometheus 9종)

원문(`catalog/seeds/upstream/kube-prometheus/*.md`)을 `convert_runbook(format='upstream')` 으로 import(C-6 draft 런북 정규화) → 변환했다.
원문에는 원인별 분기가 없으므로 변환 스킬은 확인 단계 → decide(else) → 원인 불명 전달이며, 조치 후보는 분기와 연결되기 전까지
스킬에 들어가지 않는다(unmapped_action 검토 항목).

| 알럿 | 런북 ID | import 검증 오류/경고 | lint 오류 코드 | 확인(도구 매핑) | 조치(매핑) | 스킬 노드 | 스킬 검증 오류 | 검토 항목 |
|---|---|---|---|---|---|---|---|---|
| CPUThrottlingHigh | `rb.cpu-throttling-high` | 0/0 | LINT_ACTION_MISSING | 3(1) | 4(2) | 3 | 0 | 16 |
| KubeCPUOvercommit | `rb.kube-cpu-overcommit` | 0/0 | LINT_ACTION_MISSING | 3(1) | 5(0) | 3 | 0 | 18 |
| KubeContainerWaiting | `rb.kube-container-waiting` | 0/0 | - | 5(2) | 0(0) | 4 | 0 | 11 |
| KubeDeploymentGenerationMismatch | `rb.kube-deployment-generation-mismatch` | 0/0 | LINT_ACTION_MISSING | 9(7) | 4(1) | 9 | 0 | 22 |
| KubeDeploymentReplicasMismatch | `rb.kube-deployment-replicas-mismatch` | 0/0 | LINT_ACTION_MISSING | 6(4) | 2(0) | 6 | 0 | 15 |
| KubeHpaMaxedOut | `rb.kube-hpa-maxed-out` | 0/0 | LINT_ACTION_MISSING | 2(2) | 2(1) | 4 | 0 | 9 |
| KubeMemoryOvercommit | `rb.kube-memory-overcommit` | 0/0 | LINT_ACTION_MISSING | 3(1) | 5(0) | 3 | 0 | 18 |
| KubePodCrashLooping | `rb.kube-pod-crash-looping` | 0/0 | - | 12(5) | 1(1) | 7 | 0 | 24 |
| KubePodNotReady | `rb.kube-pod-not-ready` | 0/0 | - | 12(5) | 1(1) | 7 | 0 | 24 |

### KubePodCrashLooping 상세

- 검토 항목 24개 (import 단계 16개 포함): low_confidence 6, missing_section 3, unmapped_action 1, unregistered_tool 7, unverified 7
- 변환 스킬 노드: `check_template`, `check_events`, `check_logs`, `check_template_parameters`, `check_app_waits_other_services`, `decide_cause`, `esc_unknown`
- 사람이 쓴 `rb.pod-restart`(C-1)와 비교: 원문에는 분기 근거 신호·조치 연결·복구 기준이 없어 6개 분기·6개 조치를 재현하지 못한다. 원문의 확인 절차(종료 상태·이벤트·로그·프로브·의존 서비스)는 도구로 매핑됐다.

| kind | severity | 위치 | 메시지 |
|---|---|---|---|
| unregistered_tool | warning | `rb.kube-pod-crash-looping#check-app-responding-extremely-slow` | 원문 확인 단계에 맞는 등록 도구를 찾지 못함: app responding extremely slow due to resource constraints such as memory too low, not enough  |
| unregistered_tool | warning | `rb.kube-pod-crash-looping#check-misconfiguration-causing-app-crash` | 원문 확인 단계에 맞는 등록 도구를 찾지 못함: misconfiguration causing app crash on start |
| unregistered_tool | warning | `rb.kube-pod-crash-looping#check-missing-files-configmaps-secrets` | 원문 확인 단계에 맞는 등록 도구를 찾지 못함: missing files such as configmaps/secrets/volumes |
| unregistered_tool | warning | `rb.kube-pod-crash-looping#check-read-only-filesystem` | 원문 확인 단계에 맞는 등록 도구를 찾지 못함: read only filesystem |
| unregistered_tool | warning | `rb.kube-pod-crash-looping#check-wrong-user-permissions` | 원문 확인 단계에 맞는 등록 도구를 찾지 못함: wrong user permissions in container |
| unregistered_tool | warning | `rb.kube-pod-crash-looping#check-lack-special-capabilities-securitycontext` | 원문 확인 단계에 맞는 등록 도구를 찾지 못함: lack of special container capabilities (securityContext) |
| unregistered_tool | warning | `rb.kube-pod-crash-looping#check-app-executed-different-directory` | 원문 확인 단계에 맞는 등록 도구를 찾지 못함: app is executed in different directory than expected (for example WORKDIR from Docerkfile is  |
| missing_section | warning | `rb.kube-pod-crash-looping#branch-unverified` | 원문에 원인별 분기가 없어 원인 불명 전달(else)만 둠 |
| missing_section | warning | `rb.kube-pod-crash-looping#escalate-unknown` | 원문에 승인·전달 기준이 없어 기본 전달 항목을 넣음 |
| missing_section | warning | `rb.kube-pod-crash-looping#verify-recovery` | 원문에 복구 확인 기준이 없어 알럿 기반 불변식 제안값을 넣음 |
| unmapped_action | warning | `rb.kube-pod-crash-looping#act-talk-developers-read-documentation` | 어느 분기에도 연결되지 않은 조치라 스킬에서 제외: Talk with developers or read documentation about the app, ensure to define sane default v…  |
| low_confidence | info | `rb.kube-pod-crash-looping#check-template` | 원문 확인 단계를 도구 k8s.get_pod_status 로 자동 매핑(신뢰도 0.75) |
| low_confidence | info | `rb.kube-pod-crash-looping#check-events` | 원문 확인 단계를 도구 k8s.get_events 로 자동 매핑(신뢰도 0.85) |
| low_confidence | info | `rb.kube-pod-crash-looping#check-logs` | 원문 확인 단계를 도구 loki.search 로 자동 매핑(신뢰도 0.80) |
| low_confidence | info | `rb.kube-pod-crash-looping#check-template-parameters` | 원문 확인 단계를 도구 k8s.get_probe_config 로 자동 매핑(신뢰도 0.80) |
| low_confidence | info | `rb.kube-pod-crash-looping#check-app-waits-other-services` | 원문 확인 단계를 도구 deps.status 로 자동 매핑(신뢰도 0.75) |
| low_confidence | info | `rb.kube-pod-crash-looping#act-talk-developers-read-documentation` | 원문 완화 절차를 조치 notify.developer 로 자동 매핑(신뢰도 0.75) |
| unverified | info | `rb.kube-pod-crash-looping#check-app-responding-extremely-slow` | (미확인) 수동 확인 단계 — 조회 도구가 없어 스킬에서 제외: app responding extremely slow due to resource constraints such as memory too low, no |
| unverified | info | `rb.kube-pod-crash-looping#check-misconfiguration-causing-app-crash` | (미확인) 수동 확인 단계 — 조회 도구가 없어 스킬에서 제외: misconfiguration causing app crash on start (미확인) |
| unverified | info | `rb.kube-pod-crash-looping#check-missing-files-configmaps-secrets` | (미확인) 수동 확인 단계 — 조회 도구가 없어 스킬에서 제외: missing files such as configmaps/secrets/volumes (미확인) |
| unverified | info | `rb.kube-pod-crash-looping#check-read-only-filesystem` | (미확인) 수동 확인 단계 — 조회 도구가 없어 스킬에서 제외: read only filesystem (미확인) |
| unverified | info | `rb.kube-pod-crash-looping#check-wrong-user-permissions` | (미확인) 수동 확인 단계 — 조회 도구가 없어 스킬에서 제외: wrong user permissions in container (미확인) |
| unverified | info | `rb.kube-pod-crash-looping#check-lack-special-capabilities-securitycontext` | (미확인) 수동 확인 단계 — 조회 도구가 없어 스킬에서 제외: lack of special container capabilities (securityContext) (미확인) |
| unverified | info | `rb.kube-pod-crash-looping#check-app-executed-different-directory` | (미확인) 수동 확인 단계 — 조회 도구가 없어 스킬에서 제외: app is executed in different directory than expected (for example WORKDIR from Docer |
