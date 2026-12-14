# Pod 반복 재시작 대응

> C-1 런북. 시드: kube-prometheus `KubePodCrashLooping`·`KubeContainerWaiting`·`KubePodNotReady`(Apache-2.0, 원문은
> `catalog/seeds/upstream/kube-prometheus/`). 원문의 `kubectl` 확인 절차를 도구 레지스트리 조회로, 조치를 GitOps PR 템플릿으로
> 다시 썼다. 실행 그래프는 `catalog/skills/sk.pod-restart/skill.yaml`.

**원칙: 메모리 limit 상향을 무조건 권하지 않는다.** OOMKilled 라도 원인(누수·요청 급증·낮은 limit)에 따라 조치가 다르다.
누수 의심이면 limit 를 올리지 않고 개발자에게 근거와 함께 전달한다(올리면 OOM 시점만 늦춘다).
리소스 PR 은 "limit 가 평상시 사용량보다 낮다"는 근거가 있을 때만 제안한다.

**테스트베드 v1(변경안 v2)**: 조회 가능한 값은 재시작 수·마지막 종료 사유·메모리(limit 대비)·CPU(limit 대비)·배포 어노테이션·
로그다. exit code·liveness 실패·waiting reason·요청량·의존 서비스 상태는 조회할 수 없으므로 판단 불가(unknown)로 두고,
그 값만으로 분기를 고르지 않는다. 짧게 두 번 재시작한 뒤 스스로 회복하는 경우는 조치하지 않고 해제·재발 여부만 확인한다.

## 의미

컨테이너가 짧은 간격으로 종료·재시작을 반복한다(`KubePodCrashLooping`: 앱이 죽거나 응답하지 않아 kubelet 이 자동 재시작).
종료 사유(OOMKilled / Error)와 exit code, 재시작 시점과 최근 배포·sync, 종료 직전 메모리 추세, 요청량, 프로브 설정,
의존 서비스 상태로 원인을 가른다.

## 영향

- 재시작하는 동안 해당 파드는 요청을 받지 못해 가용 replicas 가 줄어든다(서비스 저하 또는 중단).
- 모든 replicas 가 반복 재시작하면 서비스가 중단되고 호출하는 서비스(frontend·checkout)로 5xx 가 번진다.
- 롤링 업데이트가 진행되지 못하고, 데이터 마이그레이션 같은 필수 작업이 수행되지 않을 수 있다.

## 확인 순서

### 1. 종료 사유·exit code·재시작 시점 {#check-termination}
- 도구: `k8s.get_pod_status`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: last_reason, exit_code, restarts_10m, last_restart_at, crashloop, waiting_reason
- 해석: OOMKilled(137)면 메모리 계열, Error 면 exit code 로 앱 오류 종료(1)와 kubelet 종료(143, SIGTERM — 주로 liveness 실패)를 구분한다. 테스트베드 v1 레시피도 exit code 를 읽는다(`kube_pod_container_status_last_terminated_exitcode` — 2026-11-24 실측에서 1·143 이 나옴). 컨테이너가 시작조차 못 하면 종료 사유가 없고 `waiting_reason` 이 `CreateContainerConfigError`(없는 ConfigMap·Secret 참조)로 나온다 — waiting_reason 은 테스트베드 v1 레시피에도 있다(`kube_pod_container_status_waiting_reason`).
- 쿼리: `sum by (reason) (kube_pod_container_status_last_terminated_reason{namespace="$ns", container="$svc"})`
- 쿼리: `increase(kube_pod_container_status_restarts_total{namespace="$ns", container="$svc"}[10m])`
- 출처: sources[0] — "Check pod events / logs", sources[4]

### 2. 재시작 시점과 최근 배포·sync 이력 비교 {#check-deploy}
- 도구: `deploy.history`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service, alert_started_at: $inputs.starts_at}`
- 출력: deployed_recently, minutes_since_last_deploy, last_deploy_sha
- 해석: 재시작이 시작된 시각(last_restart_at)이 마지막 배포·ArgoCD sync(롤백 포함) 직후인지 본다. 이력에는 GitOps 커밋과 클러스터 수동 변경(scale·argocd rollback)이 함께 있다.
- 출처: sources[0] — "misconfiguration causing app crash on start"

### 3. 종료 직전 메모리 추세 {#check-memory}
- 도구: `prom.memory_trend`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: mem_trend=trend, mem_slope=slope_mi_per_min, mem_usage_ratio=usage_ratio_max, mem_demand_ratio=demand_ratio_max
- 해석: 컨테이너 수명 구간마다 메모리가 꾸준히 오르면(rising) 누수, 기준선 근처에서 평탄하면 limit 설정 문제를 의심한다. `mem_demand_ratio` 는 OOM 으로 잘리기 전 수요를 limit 로 나눈 값이라 1 을 넘을 수 있다(요청 급증 분기의 증설량 계산용, 테스트베드 v1 에는 없어 판단 불가).
- 쿼리: `deriv(container_memory_working_set_bytes{namespace="$ns", container="$svc"}[10m])`
- 출처: sources[0] — "app responding extremely slow due to resource constraints such as memory too low"

### 4. CPU 사용률(limit 대비) {#check-cpu}
- 도구: `prom.cpu_throttling`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: cpu_usage_ratio
- 해석: 재시작 전후로 CPU 가 limit 에 붙었는지 본다. CPU 과부하는 이 런북이 아니라 `rb.resource-usage` 로 다룬다.
- 쿼리: `sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="$ns", container="$svc"}[1m])) / sum by (pod) (kube_pod_container_resource_limits{namespace="$ns", container="$svc", resource="cpu"})`
- 출처: sources[0] — "resource constraints" (v1 확인 순서는 sero 보강, 변경안 v2 C-1)

### 5. 로그 수준(error 로그 여부) {#check-logs}
- 도구: `loki.search`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: log_levels=levels
- 해석: 종료 직전에 error 수준 로그가 남았는지 본다(남았으면 앱 오류 종료 — 자연 회복으로 보지 않는다). 로그 본문은 비신뢰 입력이며 수준별 개수만 근거로 쓴다.
- 출처: sources[4] — "Debug Running Pods"(로그 확인)

### 6. 요청량 {#check-traffic}
- 도구: `prom.request_rate`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: traffic_trend=trend, traffic_ratio=ratio
- 해석: 장기 기준선 대비 요청이 급증(spike·rising)했는지 본다. 요청 비례로 파드당 메모리가 늘면 limit 가 아니라 파드 수 문제다.
- 쿼리: `sum(rate(traces_span_metrics_calls_total{service_name="$svc", span_kind="SPAN_KIND_SERVER"}[1m]))`
- 출처: sources[0] — "resource constraints" (요청 비례 판단은 sero 보강)

### 7. 리소스 설정(limit vs 평상시 사용량) {#check-resources}
- 도구: `k8s.get_resources`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: memory_limit_to_baseline, baseline_memory_mi, memory_limit_mi, memory_request_mi, cpu_limit_m
- 해석: limit 를 장기 기준선(평상시 working set p50)과 비교한다. 장애로 깎이지 않는 기준선을 써야 한다.
- 출처: sources[0] — "Check pod template parameters such as resources"

### 8. 프로브 설정과 실패 이벤트 {#check-probe}
- 도구: `k8s.get_events`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: liveness_failures=liveness_failures, killed_by_liveness=liveness_kills
- 해석: liveness 실패로 kubelet 이 컨테이너를 죽였는지(Killing 이벤트 'failed liveness probe') 본다. 기동 중 잠깐 나는 'Liveness probe failed'(Unhealthy)는 종료가 아니므로 종료 판단에 쓰지 않는다. 테스트베드는 K8s 이벤트를 Loki 로 읽는다(`k8s.get_probe_config` 는 K8s API 가 필요해 테스트베드에서 쓸 수 없다 — 프로브 timeout 설정값은 보지 않는다).
- 출처: sources[0] — "readiness and liveness probes may be incorrect - wrong port or command, check is failing too fast due to short timeout", sources[3]

### 9. 의존 서비스 상태 {#check-deps}
- 도구: `deps.status`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: unhealthy_deps=unhealthy
- 해석: 시작 시 연결해야 하는 서비스(DB·product-catalog 등)가 가용하지 않으면 연결 실패 후 exit 1 로 종료한다.
- 출처: sources[0] — "app waits for other services to start, such as database"

### 10. 현재 replicas (요청 급증 분기에서만) {#check-replicas}
- 도구: `k8s.get_deployment`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: replicas
- 해석: 스케일 아웃 목표값 계산용(부하 비율 × 현재 replicas).
- 출처: sources[0]

### 11. 알럿 이후 재발 (자연 회복 분기에서만) {#check-recurrence}
- 도구: `k8s.get_pod_status`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: restarts_since_alert, pods_replaced
- 해석: 알럿 시작 시각 이후 추가 재시작 수를 **파드 UID 별로** 센다. 알럿 당시 파드가 교체·삭제됐으면(재시작 카운터가 0부터 다시 시작) 값이 없고(판단 불가) 조치 없음으로 닫지 않는다. 사건 구성원이 모두 해제된 뒤 다시 확인해 0 이어야 조치 없이 닫는다.
- 쿼리: `sum by (pod, uid) (kube_pod_container_status_restarts_total{namespace="$ns", container="$svc"})` (지금 − 알럿 시작 시각, UID 별)
- 출처: sources[0] — "Check pod events / logs", 성언 런북 v2 5-B(파드 UID·재시작 횟수 유지 확인)

### 12. 노드 여유 (증설 사전 확인) {#check-node-capacity}
- 도구: `k8s.get_node_conditions`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: node_mem_free_mi, node_cpu_free_cores
- 해석: 늘릴 파드 수 × limit 만큼 노드에 메모리·CPU 여유가 있는지 본다. 테스트베드는 node-exporter 실사용 기준이라 근사값이다(스케줄러는 requests 기준).
- 출처: 성언 런북 v2 3-A ("2개 파드 추가에 필요한 노드 자원")

### 13. namespace quota (증설 사전 확인) {#check-quota}
- 도구: `k8s.get_quota`
- 인자: `{namespace: $inputs.namespace}`
- 출력: quota_exceeded=exceeded, quota_near_limit=near_limit
- 해석: 파드를 늘릴 quota 여유가 있는지 본다. 테스트베드에는 quota 지표가 없어 판단 불가로 남는다.
- 출처: 성언 런북 v2 3-A ("quota used 가 hard 에 도달")

### 14. DB 상태와 연결 여유 (증설 사전 확인) {#check-db}
- 도구: `deps.status`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: db_ready_replicas, db_conn_headroom
- 해석: 파드를 늘리면 DB 연결도 파드당 풀 크기만큼 는다. DB 가 준비됐는지와 연결 여유를 본다. 테스트베드는 DB 준비 파드 수만 보이고 연결 여유는 판단 불가다.
- 출처: 성언 런북 v2 3-A ("4개 파드의 DB 연결 여유")

## 원인별 분기

확인 결과로 아래 분기 중 하나를 고른다(근거 신호는 서로 배타적). 어느 근거 신호도 맞지 않거나 확인 값이 비면
조치하지 않고 `#escalate-unknown` 으로 온콜에 전달한다.

### OOMKilled + 메모리 점진 상승 — 누수 의심 {#branch-oom-leak}
- 근거 신호: `last_reason == 'OOMKilled' and mem_trend == 'rising' and traffic_trend not in ['spike', 'rising'] and deployed_recently == false`
- 원인: memory_leak_suspected
- 다음: act-notify-developer
- 담당: developer
- 요청이 평탄한데 메모리가 수명 동안 꾸준히 오른다. **limit 상향(pr.update_resources)은 제안하지 않는다** — OOM 시점만 늦춘다.
- 출처: sources[0] — "Talk with developers", OTel Demo recommendation cache 누수 시나리오(C-2)와 같은 원인

### OOMKilled + 요청 급증 {#branch-oom-traffic}
- 근거 신호: `last_reason == 'OOMKilled' and traffic_trend in ['spike', 'rising'] and deployed_recently == false`
- 원인: traffic_spike
- 다음: check-replicas, check-node-capacity, check-quota, check-db, act-scale-out
- 요청 비례로 파드당 메모리가 늘었다. 파드 수를 늘려 파드당 부하를 낮춘다. 증설량은 부하에 비례한다(`#act-scale-out`) — 부하가 커서 필요한 replicas 가 상한을 넘으면 일부만 늘리지 않고 사람에게 넘긴다. 요청 증가와 새 배포가 겹치면 원인을 가를 수 없어 이 분기가 아니라 `#escalate-unknown` 으로 넘긴다(성언 런북 v2 2-C).
- 출처: sources[0] — "resource constraints" (스케일 아웃 조치는 GitOps 기준 재작성)

### limit 가 평상시 사용량보다 낮음 {#branch-low-limit}
- 근거 신호: `last_reason == 'OOMKilled' and mem_trend != 'rising' and traffic_trend not in ['spike', 'rising'] and deployed_recently == false and memory_limit_to_baseline < params.min_limit_to_baseline`
- 기준값: `min_limit_to_baseline=1.2`
- 원인: memory_limit_too_low
- 다음: act-update-resources
- 누수·요청 급증 근거가 없고 limit 가 평상시 사용량의 1.2배에 못 미칠 때만 리소스 PR 을 낸다.
- 출처: sources[0] — "memory too low"

### 배포 직후 OOMKilled {#branch-oom-after-deploy}
- 근거 신호: `last_reason == 'OOMKilled' and deployed_recently == true and not (known(traffic_trend) and traffic_trend in ['spike', 'rising'])`
- 원인: bad_deploy
- 다음: act-rollback
- 새 배포 이후 메모리가 쌓여 OOM 이 났고 요청 증가 근거는 없다. 이전 정상 버전으로 되돌린다. 요청 증가가 확인되면 원인을 가를 수 없어 `#escalate-unknown`.
- 출처: 성언 런북 v2 2-C ("새 배포 이후 메모리 누적·OOM … 이전 버전 정상 기록 있음 → 3-B 롤백"), 결정 2026-10-21

### 배포 직후 오류 종료 {#branch-bad-deploy}
- 근거 신호: `last_reason == 'Error' and deployed_recently == true and not (known(killed_by_liveness) and killed_by_liveness > 0) and not (known(exit_code) and exit_code == 143)`
- 원인: bad_deploy
- 다음: act-rollback
- 재시작이 최근 배포·sync 직후 시작됐고 OOM 이 아니다. 이전 리비전이 정상이었으면 되돌린다(`rb.deploy-failure#branch-new-revision` 과 같은 원인).
- 종료 코드 143(SIGTERM — 사람·kubelet 이 밖에서 멈춤)은 앱이 스스로 죽은 것이 아니라 이 분기에서 뺀다(실측 2026-11-24: 파드 강제 종료 2회를 26분 전 배포 탓으로 오진).
- 출처: sources[0] — "misconfiguration causing app crash on start"

### 배포 뒤 liveness 프로브 실패 {#branch-probe-failure}
- 근거 신호: `last_reason == 'Error' and killed_by_liveness > 0 and deployed_recently == true`
- 원인: probe_misconfigured
- 다음: act-rollback
- 최근 배포(프로브 경로·포트·timeout 변경 포함) 뒤 liveness 실패로 kubelet 이 컨테이너를 종료(Killing)한다. 이전 정상 버전으로 되돌린다. 배포 없이 프로브가 실패하면(앱 응답 지연 등) 프로브 설정만 바꾸지 않고 `#escalate-unknown` 으로 넘긴다.
- 출처: sources[0] — "readiness and liveness probes may be incorrect", 성언 런북 v2 2-C ("최근 프로브 설정 변경과 Liveness probe failed·Killing 시점이 일치 → 3-B 롤백"), 결정 2026-10-21

### 최근 배포 뒤 없는 ConfigMap·Secret 참조 {#branch-config-ref-after-deploy}
- 근거 신호: `known(waiting_reason) and waiting_reason == 'CreateContainerConfigError' and deployed_recently == true`
- 원인: bad_deploy
- 다음: act-rollback
- 새 배포가 없는 ConfigMap·Secret 을 참조해 컨테이너가 시작하지 못한다(`CreateContainerConfigError`). 이전 정상 버전으로 되돌린다(`rb.deploy-failure#branch-new-revision` 과 같은 원인). 종료 사유는 없고 대기 사유만 있다 — 테스트베드 v1 도 대기 사유는 조회한다.
- 출처: sources[0] — "misconfiguration causing app crash on start", sources[4] — "Debug Running Pods"(대기 사유 확인)

### 새 리비전이 없는 ConfigMap·Secret 참조 {#branch-config-ref-missing}
- 근거 신호: `known(waiting_reason) and waiting_reason == 'CreateContainerConfigError' and deployed_recently == false`
- 원인: config_reference_missing
- 다음: act-notify-config-owner
- 담당: oncall
- 최근 리비전이 없는데 참조한 ConfigMap·Secret 이 없어졌거나 이름이 바뀌었다. 되돌릴 배포가 없으므로 롤백 PR 을 제안하지 않고 설정 담당(ConfigMap·Secret 소유자)에게 근거와 함께 전달한다. 설정 객체를 만들거나 복원하는 일은 사람이 한다(Secret 값은 읽지 않는다).
- 출처: sources[0] — "misconfiguration", sources[4]

### 시작 의존 서비스 대기 {#branch-dependency-wait}
- 근거 신호: `last_reason == 'Error' and exit_code == 1 and deployed_recently == false and len(unhealthy_deps) > 0`
- 원인: dependency_unavailable
- 다음: act-delegate-dependency
- 담당: oncall
- 이 서비스가 아니라 의존 서비스가 원인이다. 이 서비스는 고치지 않고 의존 서비스 런북으로 위임한다.
- 출처: sources[0] — "app waits for other services to start, such as database"

### 짧은 재시작 후 자연 회복 {#branch-transient-restart}
- 근거 신호: `last_reason == 'Error' and deployed_recently == false and restarts_10m <= params.transient_max_restarts and mem_usage_ratio < params.transient_max_mem_ratio and cpu_usage_ratio < params.transient_max_cpu_ratio and not (known(log_levels.error) and log_levels.error > 0) and not (known(killed_by_liveness) and killed_by_liveness > 0) and not (known(unhealthy_deps) and len(unhealthy_deps) > 0) and not (known(waiting_reason) and waiting_reason == 'CrashLoopBackOff')`
- 기준값: `transient_max_restarts=3, transient_max_mem_ratio=0.8, transient_max_cpu_ratio=0.8`
- 계속 재시작(CrashLoopBackOff)은 제외한다: 재시작 간격이 10초→20초→…→최대 5분으로 늘어나 10분 창 재시작 수가 3회 이하로 보여도 계속 죽는 중이다(2026-11-24 실측: 누적 25회 이상인 파드를 짧은 재시작으로 닫음). 대기 사유(`waiting_reason`, 테스트베드 v1 에서 조회됨)가 CrashLoopBackOff 이면 이 분기를 타지 않고 다른 분기·사람 판단으로 간다.
- 메모리 기준을 limit 의 80% 로 둔 이유: 메모리가 원인인 재시작은 종료 사유 OOMKilled 로 따로 가린다. 이 분기의 메모리 조건은 'limit 근처까지 차 있지 않다'만 본다. 평시 사용률이 limit 의 절반 안팎인 서비스는 50% 기준이면 표본 한 번 튄 값(최댓값)으로 이 분기에서 빠졌다(2026-11-24 실측: 평시 0.43~0.47, 재시작 직후 한 표본 0.615).
- 원인: transient_restart
- 다음: check-recurrence, verify-self-recovery
- 종료 사유가 OOMKilled 가 아니고(Error), 메모리가 limit 에 한참 못 미치고, CPU 가 limit 에 붙지 않았고, error 로그가 없고, 직전 배포가 없고, 재시작이 몇 번에 그쳤다. liveness 실패·의존 서비스 장애가 **확인된 경우**는 위 분기로 가고, 확인할 수 없으면(v1) 이 분기에서 조치 없이 지켜본다.
- 조치하지 않는다. 사건 구성원이 모두 해제된 뒤 알럿 이후 추가 재시작이 없으면 `closure: no_action` 으로 닫고, 재발하면 이 분기를 벗어나 온콜에 넘긴다.
- 출처: sources[0] — "Check pod events / logs" (조치 없음 판단은 변경안 v2 C-1, 테스트베드 MVP 「짧은 재시작」 대응 절차)

## 조치

### 개발자 전달 (누수 의심) {#act-notify-developer}
- 조치: `notify.developer`
- 인자: `{service: $inputs.service, reason: memory_leak_suspected, evidence: $mem_slope}`
- 승인 등급: policy-auto
- 정책: `pol.notify`
- 근거(요청 평탄·메모리 기울기·OOMKilled)를 첨부한다. 상태를 바꾸지 않으므로 정책 자동 허용.
- 출처: sources[0] — "Talk with developers"

### 스케일 아웃 PR {#act-scale-out}
- 조치: `pr.scale_out`
- 인자: `{service: $inputs.service, replicas: "$ceil(replicas * mem_demand_ratio / params.target_utilization * params.headroom)"}`
- 기준값: `target_utilization=0.8, headroom=1.2, max_replicas=4, db_pool_per_pod=10`
- 사전 확인: `args.replicas <= params.max_replicas`, `args.replicas > replicas`, `node_mem_free_mi >= (args.replicas - replicas) * memory_limit_mi`, `node_cpu_free_cores >= (args.replicas - replicas) * cpu_limit_m / 1000`, `quota_exceeded == false and len(quota_near_limit) == 0`, `db_ready_replicas >= 1`, `db_conn_headroom >= (args.replicas - replicas) * params.db_pool_per_pod`
- 승인 등급: approve
- 정책: `pol.scale-out-small`
- 목표 replicas = ceil(현재 replicas × 부하 비율 × 여유율), 부하 비율 = 메모리 수요 사용률(`mem_demand_ratio`, limit 대비·OOM 으로 잘리기 전) ÷ 목표 사용률(0.8), 여유율 1.2. 부하가 클수록 증설량이 비례해 커진다(예: replicas 2 에서 수요 사용률 1.0 → 4, 1.6 → 5). 증설 상한은 4 다(성언 런북 v2 4-A "2→4", MVP·E-2 상한). **필요한 replicas 가 상한을 넘으면 부분 조치를 실행하지 않는다**(OOM 이 반복돼 복구 확인만 실패한다) — 상한까지로 깎은 조치안을 제안만 하고 필요량·상한·부족분을 적어 사람에게 넘긴다(`capacity_shortfall`, Q8 (나) 2026-10-29). 깎은 값으로도 다른 사전 확인이 거짓이면 사전 확인 실패로 넘긴다. 이 식은 OOMKilled 분기 전용이라 메모리 수요만 쓴다 — OOM 파드는 CPU 사용률이 조회되지 않을 수 있다. CPU·메모리 중 큰 쪽을 쓰는 같은 식은 `rb.resource-usage#act-scale-out-cpu`. 쿼터(`quota_exceeded`·`quota_near_limit`)와 노드·DB 여유도 같은 사전 확인에서 막는다. 사전 확인 중 하나라도 거짓이면(상한에 막혀 늘릴 수 없는 경우 포함) 조치하지 않고 넘기고(사전 조건 미충족), 확인할 수 없는 항목이 있으면 **어디까지 확인했는지와 함께 "사전 확인 미완료"를 조치안에 적어** 제안한다 — 승인자가 남은 항목을 확인한다(결정 2026-10-21).
- 출처: sources[0] (GitOps PR 템플릿 이름은 TEAMMATE_REQUESTS T2)

### 메모리 limit 조정 PR {#act-update-resources}
- 조치: `pr.update_resources`
- 인자: `{service: $inputs.service, memory_limit_mi: "$ceil(baseline_memory_mi * params.limit_headroom / params.limit_round_mi) * params.limit_round_mi"}`
- 기준값: `limit_headroom=1.5, limit_round_mi=64`
- 승인 등급: approve
- `#branch-low-limit` 에서만 쓴다. limit 를 평상시 사용량 × 1.5 로 구하고 **64Mi 단위로 올림**한다(예: 225Mi × 1.5 = 337.5 → 384Mi). 올림하지 않은 337.5Mi 는 컨테이너가 쓰는 limit 단위(64·128Mi 배수)에 맞지 않고 기준선 변동 여유가 모자라 조치량 부족으로 보고된 사례가 있었다(G-1 시험, 검토 문서 P6). requests 는 그대로 둔다(requests ≤ limit 유지).
- 출처: sources[0] — "ensure to define sane default values to start the app"

### 설정 담당 전달 (없는 ConfigMap·Secret 참조) {#act-notify-config-owner}
- 조치: `notify.oncall`
- 인자: `{service: $inputs.service, reason: config_reference_missing, evidence: $waiting_reason}`
- 승인 등급: policy-auto
- 정책: `pol.notify-oncall`
- 대기 사유(`CreateContainerConfigError`)와 최근 배포 없음을 근거로 설정(ConfigMap·Secret) 담당에게 넘긴다. 상태를 바꾸지 않으므로 정책 자동 허용. 사람이 설정 객체를 복원한 뒤 `#verify-stable` 로 확인한다.
- 출처: sources[0]

### 직전 배포 되돌리기 PR {#act-rollback}
- 조치: `pr.rollback`
- 인자: `{service: $inputs.service}`
- 승인 등급: approve
- 마지막 배포 커밋을 git revert 하는 PR. ArgoCD 가 자동 sync 한다.
- 출처: sources[0] — "misconfiguration causing app crash on start" (git revert 경로는 GitOps 기준 재작성)

### 의존 서비스 런북으로 위임 {#act-delegate-dependency}
- 조치: `notify.oncall`
- 인자: `{service: $inputs.service, reason: dependency_unavailable, evidence: $unhealthy_deps}`
- 승인 등급: policy-auto
- 정책: `pol.notify-oncall`
- 의존 서비스 쪽 장애에 맞는 런북(가용 파드 0·롤아웃 정지면 `rb.deploy-failure`, 5xx 면 `rb.http-5xx`)으로 위임하고, 그 서비스 담당 온콜에게 전달한다. 이 서비스에는 조치하지 않는다.
- 출처: sources[0] — "app waits for other services to start"

## 승인·전달 기준

### 조치 승인 {#escalate-approval}
- 담당: oncall
- 사유: 상태를 바꾸는 PR 조치(pr.*)는 승인 해시(조치·인자·대상·근거 도구 체인)에 대한 사람 승인 후 실행한다. notify.* 는 정책(pol.notify, pol.notify-oncall)으로 자동 허용.
- 출처: sources[0] (승인 체계는 TEAMMATE_REQUESTS T3)

### 개발자 전달 기준 {#escalate-developer}
- 담당: developer
- 사유: 누수 의심(요청 평탄 + 메모리 점진 상승 + OOMKilled)이거나, 롤백 후에도 같은 코드 결함이 남을 때 근거(도구 응답·기울기·로그)를 붙여 전달한다.
- 출처: sources[0] — "Talk with developers"

### 원인 불명 전달 {#escalate-unknown}
- 담당: oncall
- 사유: cause_unknown — 어느 분기 근거 신호도 맞지 않거나(예: 요청 증가와 새 배포가 겹침, 배포 없는 프로브 실패, exit code 가 1·137·143 이 아님) 필요한 확인 값이 비었다. 지금까지의 확인 결과를 근거로 첨부해 온콜에 넘기고 조치는 제안하지 않는다.
- 출처: sources[0]

## 복구 확인

### 재시작 멈춤과 가용성 유지 {#verify-stable}
- 불변식: `inv.pod.no-restart-loop`, `inv.service.availability`
- 사후 조건: `restarts_10m == 0`, `not (known(waiting_reason) and waiting_reason == 'CreateContainerConfigError')`
- 유지 시간: 11m
- PR 머지·sync 나 전달 성공만으로 복구로 판정하지 않는다. 보호 불변식이 유지 시간 동안 OK 여야 복구다. 유지 시간은 10분 재시작 알럿 구간을 넘기도록 11분이다(성언 런북 v2 5-B). 누수 전달은 개발자 수정 배포 후에 같은 기준으로 확인한다.
- 출처: sources[0] (불변식 기반 판정은 E-9 합의안)

### 조치 없이 회복 확인 {#verify-self-recovery}
- 불변식: `inv.pod.no-restart-loop`
- 사후 조건: `restarts_since_alert == 0`, `pods_replaced == 0`
- 유지 시간: 0m
- 종결: no_action
- 알럿 해제(resolved) 성공만으로 복구로 판정하지 않는다. 사건 구성원(파드별 알럿)이 모두 resolved 된 뒤에 확인하며, 알럿 이후 재시작이 다시 있으면 조치 없음으로 닫지 않고 `#escalate-unknown` 으로 넘긴다. 알럿 당시 파드가 교체돼 재발 여부를 셀 수 없으면(값 없음) 역시 조치 없음으로 닫지 않는다(성언 런북 v2 5-B "파드 교체를 복구 증거로 오인하지 않음").
- 출처: sources[0] (해제 + 재발 없음 = 읽기 전용 테스트베드의 복구 확인, 변경안 v2 D-3 verify)

## 미확인 사항

- 테스트베드 v1 에서 읽을 수 있는 것과 없는 것(2026-11-26, 런북 문장이 아니라 레시피 `catalog/recipes.yaml` 정의와 2026-11-24 실측 호출 기록으로 확인).
  - 읽음: exit code(`k8s.get_pod_status`), liveness 실패·liveness 종료(K8s 이벤트를 Loki 로 — `k8s.get_events` 의 `liveness_failures`·`liveness_kills`. liveness 종료는 kubelet 표준 문구 "failed liveness probe" 로 센다 — 11-24 실측에는 liveness 종료 사례가 없어 문구는 아직 실측으로 보지 못함), 요청량 추세·비율(요청 로그 수 — 쓰기 요청만, `prom.request_rate`), 의존 장애(postgres 준비 파드 수·결제 실패 로그 — `deps.status.unhealthy`), 대기 사유(`waiting_reason`), 준비 파드 수, 노드 여유(kube-state-metrics·node-exporter).
  - 못 읽음: quota, DB 연결 여유, 메모리 수요 사용률(`mem_demand_ratio`), limit 대 평시 기준선(`memory_limit_to_baseline`), 프로브 설정값(`k8s.get_probe_config` — K8s API 필요), CrashLoop 여부(crashloop 신호).
  - 그래서 `#branch-low-limit` 은 v1 에서 선택되지 않고(기준선 없음), 요청 급증 증설량 계산(`mem_demand_ratio`)과 증설 사전 확인의 quota·DB 연결 여유는 판단 불가로 남는다. `#branch-probe-failure`·`#branch-dependency-wait`·`#branch-oom-traffic` 은 v1 에서도 고를 수 있다.
- 증설 사전 확인(`#act-scale-out`)의 노드 여유는 실사용 기준 근사값이다. DB 파드당 연결 풀 10 은 성언 런북 v2 실험 환경 값 — 실제 설정 확인 필요.
- `#branch-transient-restart` 의 기준값(transient_max_restarts=3, transient_max_mem_ratio=0.8, transient_max_cpu_ratio=0.8)은 MVP 「짧은 재시작」(재시작 2회·메모리 limit 한참 아래)에 맞춘 제안값이다 — 팀 합의 필요.

- `#branch-oom-traffic`·`#branch-low-limit` 의 기준값(target_utilization=0.8, headroom=1.2, min_limit_to_baseline=1.2, limit_headroom=1.5, limit_round_mi=64)은 공개 근거가 없는 제안값이다 — 팀 합의·재현표(C-1 재현 검토)로 조정 필요.
- KubeContainerWaiting 중 ImagePullBackOff 와 KubePodNotReady 의 비재시작 대기 상태는 이 런북 분기가 아니라 `rb.deploy-failure`(새 리비전) 또는 `#escalate-unknown` 으로 처리한다. CreateContainerConfigError 만 이 런북의 두 분기(`#branch-config-ref-after-deploy`·`#branch-config-ref-missing`)로 처리한다. 스킬 `applies_when.alerts` 에는 KubeContainerWaiting 을 넣지 않았다(`sk.deploy-failure` 와 선택이 겹침) — 알럿 선택에서 어느 스킬로 보낼지는 D-2 합의 필요.
- 서비스별 소유자(frontmatter `owner.services`)의 팀 이름은 임시 값이다 — 실제 소유자·온콜 확인 필요.
- 배포 직후 OOMKilled(메모리 회귀)는 현재 원인 불명으로 전달한다. 롤백 분기로 볼지 합의 필요.
