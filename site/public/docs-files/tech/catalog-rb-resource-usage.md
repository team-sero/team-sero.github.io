# 자원 사용량 대응

> C-2 런북. 시드: kube-prometheus `CPUThrottlingHigh`·`KubeHpaMaxedOut`·`KubeMemoryOvercommit`·`KubeCPUOvercommit`
> (Apache-2.0, 원문 `catalog/seeds/upstream/kube-prometheus/`) + OpenTelemetry Demo recommendation cache 누수 시나리오(Jaeger 기준 →
> TraceQL·PromQL 로 옮김). 실행 그래프는 `catalog/skills/sk.resource-usage/skill.yaml`.

**원칙: 자원 수치만 보고 판단하지 않는다.** CPU·메모리·스로틀링과 요청량, 지연·오류율·재시작을 **같은 시간 축(최근 30분)** 으로 놓고,
서비스 영향이 있는지부터 가른다. 영향이 없으면 자원을 바꾸지 않고 알럿 조정을 제안한다(CPUThrottlingHigh 는 원문도 "purely informative").

## 의미

서비스 컨테이너의 메모리 사용률·CPU 스로틀링이 높거나(SeroContainerMemoryHigh, CPUThrottlingHigh), HPA 가 maxReplicas 에 묶였다
(KubeHpaMaxedOut). 원인은 ① 요청 증가에 비례한 사용량, ② 요청과 무관한 앱 동작(누수·캐시 증가), ③ 설정 한계(limit·HPA max),
④ 서비스 영향 없음(노이즈) 중 하나다. KubeMemoryOvercommit·KubeCPUOvercommit 는 클러스터 단위 알럿이라 `#escalate-platform` 으로 보낸다.

## 영향

- 메모리가 limit 에 닿으면 OOMKilled 로 재시작한다(`rb.pod-restart`).
- CPU limit 에 묶이면 CFS 스로틀링으로 지연(p95)이 오른다. HPA 가 max 에 묶이면 요청이 더 늘 때 지연·오류가 커진다.
- 영향이 없는 알럿은 온콜 피로만 늘린다(노이즈).

## 확인 순서

모든 시계열 조회는 같은 창(`minutes: 30`)으로 맞춘다.

### 1. 메모리 사용량과 추세 {#check-memory}
- 도구: `prom.memory_trend`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service, minutes: 30}`
- 출력: mem_trend=trend, mem_slope=slope_mi_per_min, mem_usage_ratio=usage_ratio_max
- 해석: rising = 컨테이너 수명 동안 꾸준히 증가(누수 의심), elevated = 기준선보다 높게 평탄(캐시 등), flat = 평상시.
- 쿼리: `max(container_memory_working_set_bytes{namespace="$ns", container="$svc"} / on(pod) kube_pod_container_resource_limits{resource="memory", container="$svc"})`
- 쿼리: `deriv(container_memory_working_set_bytes{namespace="$ns", container="$svc"}[10m])`
- 출처: sources[4] — "Recommendation Service (CPU% and Memory)"

### 2. CPU 사용량과 스로틀링 {#check-cpu}
- 도구: `prom.cpu_throttling`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service, minutes: 30}`
- 출력: throttle_ratio_5m, demand_to_limit, cpu_usage_m_5m, cpu_usage_ratio, cpu_high_pod_ratio
- 해석: 스로틀 비율이 높고 수요/limit 가 1 을 넘으면 CPU limit 가 수요보다 낮다. `SeroContainerCpuHigh`(limit 대비 사용률)는 파드별 사용률(cpu_usage_ratio)과 limit 근처 파드 비율(cpu_high_pod_ratio)로 본다. 스로틀링 비율은 보조 근거다 — 프로세스 하나는 1코어를 넘겨 쓰지 못해 낮게 나올 수 있으므로, 낮다고 해서 용량 부족을 배제하지 않는다.
- 쿼리: `sum(increase(container_cpu_cfs_throttled_periods_total{namespace="$ns", container="$svc"}[5m])) / sum(increase(container_cpu_cfs_periods_total{namespace="$ns", container="$svc"}[5m]))`
- 출처: sources[0] — "Check if CPU resource requests are adjusted accordingly to the app usage"

### 3. 요청량 {#check-traffic}
- 도구: `prom.request_rate`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service, minutes: 30}`
- 출력: traffic_trend=trend, traffic_ratio=ratio
- 해석: 기준 구간(사건 창 바로 앞 평시) 대비 spike(≥2.0배)·rising(≥1.3배)이면 요청 비례 증가 후보. falling 은 ≤0.7배.
- 쿼리: 테스트베드는 요청 로그(event=request)를 세는 질의 — 쓰기 요청(GET·HEAD 가 아닌 것) `sum(count_over_time({namespace="baemin", container="$svc"} | json event, method | event="request" | method!~"GET|HEAD" [60s]))`(조회 GET 은 오류·느린 것만 로그에 남아 요청량이 아니다). 시뮬레이터는 `sum(rate(traces_span_metrics_calls_total{service_name="$svc", span_kind="SPAN_KIND_SERVER"}[1m]))`
- 출처: sources[4] — "Service Latency (from SpanMetrics)", sources[1]

### 4. 지연 (서비스 영향 1) {#check-latency}
- 도구: `prom.latency_p95`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service, minutes: 30}`
- 출력: p95_ms_5m, latency_ratio=ratio
- 쿼리: `histogram_quantile(0.95, sum by (le) (rate(traces_span_metrics_duration_milliseconds_bucket{service_name="$svc"}[5m])))`
- 출처: sources[4] — "long tail latency in our p95, 99, and 99.9 histograms"

### 5. 오류율 (서비스 영향 2) {#check-errors}
- 도구: `prom.error_rate`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service, minutes: 30}`
- 출력: error_ratio_5m
- 쿼리: `sum(rate(traces_span_metrics_calls_total{service_name="$svc", status_code="STATUS_CODE_ERROR"}[5m])) / sum(rate(traces_span_metrics_calls_total{service_name="$svc"}[5m]))`
- 출처: sources[4] — "Error Rate"

### 6. 재시작 (서비스 영향 3) {#check-restarts}
- 도구: `k8s.get_pod_status`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: restarts_10m, last_reason
- 해석: 재시작이 있으면 `rb.pod-restart` 를 함께 본다(관계 follow_up).
- 출처: sources[0] — "Check if application is performing normally"

### 7. 리소스 설정(limit vs 평상시 사용량) {#check-limits}
- 도구: `k8s.get_resources`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: cpu_limit_to_baseline, memory_limit_to_baseline, baseline_cpu_m, baseline_memory_mi, cpu_limit_m, memory_limit_mi, cpu_request_m, memory_request_mi
- 출처: sources[0], sources[2] — "Check if Memory resource requests are adjusted to the app usage"

### 8. HPA 상태 {#check-hpa}
- 도구: `k8s.get_hpa`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: hpa_exists=exists, hpa_maxed=maxed, current_replicas, hpa_max_replicas=max_replicas, hpa_cpu_util=current_cpu_utilization, hpa_target_util=target_cpu_utilization
- 해석: HPA 가 있고 현재 replicas 가 max 에 닿았으면(`maxed`) 증설 여유가 없다. 이 신호는 노이즈 분기에서도 쓴다 — HPA max 에 묶인 알럿은 영향이 아직 안 보여도 노이즈가 아니라 용량 부족 후보다(`hpa_maxed == false` 일 때만 노이즈).
- 쿼리: `kube_horizontalpodautoscaler_status_current_replicas{namespace="$ns", horizontalpodautoscaler="$svc"} >= kube_horizontalpodautoscaler_spec_max_replicas{namespace="$ns", horizontalpodautoscaler="$svc"}`
- 출처: sources[1] — "max replicas too low / too low value for requests such as CPU"

### 9. 직전 배포 {#check-deploy}
- 도구: `deploy.history`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service, alert_started_at: $inputs.starts_at}`
- 출력: deployed_recently
- 해석: 사용률 상승이 배포 직후인지 본다. 배포 직후면 용량 부족으로 단정하지 않는다(배포 결함은 `rb.deploy-failure`).
- 출처: sources[0] — "When mixed with other alerts"(다른 변경과 겹치는지 확인)

### 10. 현재 replicas (용량 부족 분기에서만) {#check-replicas}
- 도구: `k8s.get_deployment`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: replicas
- 해석: 스케일 아웃 목표값 계산용(테스트베드 v1 은 지표가 있는 파드 수).
- 출처: sources[1]

### 11. 느린 트레이스의 앱 속성 (미확인) {#check-traces}
- 쿼리: `{ resource.service.name = "$svc" && span.app.cache_hit = false } | select(span.app.products.count)`
- 쿼리: `{ resource.service.name = "$svc" && duration > 500ms }`
- 해석: OTel Demo 시나리오는 Jaeger 에서 recommendation 트레이스를 지연 순으로 보고 `app.cache_hit=false`·`app.products.count` 가 큰 요청을 찾는다. 같은 조회를 TraceQL 로 옮겼다. 지연 트레이스 조회 도구가 레지스트리에 없어(D-8) 사람이 확인하는 보조 단계다.
- 출처: sources[4], sources[5]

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

### 15. 수요 확인 (증설식 선택) {#check-demand}
- 도구: `prom.request_rate`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service, minutes: 30}`
- 출력: current_rps, baseline_rps, cpu_ms_per_request
- 해석: 사건 창 초당 요청 수와, 기준 구간(사건 창 이전 평시)의 요청 하나당 CPU(ms = 기준 구간 CPU 코어 ÷ 기준 구간 초당 요청 × 1000). 기준 구간이 없으면(조회 시작 하한에 막힘) 값이 없고 수요식을 쓰지 않는다. 이 단계 뒤에 증설식을 가른다 — 포화(`max(cpu_usage_ratio, mem_usage_ratio) >= params.saturation` 또는 스로틀 ≥ `params.throttle_ratio_max`)이고 수요를 구했으면 `#act-scale-out-demand`, 포화인데 수요를 못 구했으면 `#act-scale-out-saturated`, 포화가 아니면 `#act-scale-out-cpu`.
- 출처: sero 보강(W12a) — 요청 로그 세는 질의(MCP 명세 v1.2 4.2)

## 원인별 분기

서비스 영향 = `latency_ratio >= params.latency_ratio_max or error_ratio_5m >= params.error_ratio_max or restarts_10m > 0`.
근거 신호는 서로 배타적이며, 어느 것도 맞지 않으면 `#escalate-unknown`. 영향 지표(지연·오류율)를 조회할 수 없으면(테스트베드 v1)
판단 불가로 두며, **영향 불명을 "영향 없음"으로 읽어 노이즈로 분류하지 않는다**(변경안 v2 P-4).

### 요청 증가에 비례 {#branch-traffic-proportional}
- 근거 신호: `traffic_trend in ['spike', 'rising'] and (latency_ratio >= params.latency_ratio_max or error_ratio_5m >= params.error_ratio_max or restarts_10m > 0)`
- 기준값: `latency_ratio_max=1.5, error_ratio_max=0.01`
- 원인: hpa_max_reached, traffic_spike
- 다음: act-scale-out
- 요청이 늘어 파드당 사용량이 올랐고 서비스 영향이 있다. HPA 가 max 에 묶였으면(hpa_maxed) maxReplicas 를, 없으면 replicas 를 늘린다. 증설량은 요청 증가에 비례한다(`#act-scale-out`).
- 출처: sources[1] — "Horizontal Pod Autoscaler won't be able to add new pods"

### 요청과 무관한 증가 — 앱 동작(누수·캐시) {#branch-app-behavior}
- 근거 신호: `traffic_trend not in ['spike', 'rising'] and (mem_trend == 'rising' or (mem_trend == 'elevated' and (latency_ratio >= params.latency_ratio_max or error_ratio_5m >= params.error_ratio_max or restarts_10m > 0)))`
- 원인: memory_leak_suspected, app_cache_growth
- 다음: act-notify-developer
- 담당: developer
- 요청은 평탄한데 메모리가 꾸준히 오르거나(누수), 높게 머물며 영향이 있다(캐시). limit 를 올리지 않고 개발자에게 근거와 함께 전달한다.
- 출처: sources[4] — recommendationCacheFailure 누수 시나리오, sources[1] — "For memory based scaling ensure there are no memory leaks"

### 설정 한계(limit·HPA max) {#branch-config-limit}
- 근거 신호: `traffic_trend not in ['spike', 'rising'] and mem_trend not in ['rising', 'elevated'] and (latency_ratio >= params.latency_ratio_max or error_ratio_5m >= params.error_ratio_max or restarts_10m > 0) and ((throttle_ratio_5m >= params.throttle_ratio_max and demand_to_limit > 1) or memory_limit_to_baseline < params.min_limit_to_baseline or hpa_maxed == true)`
- 기준값: `throttle_ratio_max=0.25, min_limit_to_baseline=1.2`
- 원인: cpu_limit_too_low, memory_limit_too_low, hpa_max_reached
- 다음: act-update-cpu-limit, act-update-memory-limit, act-raise-hpa-max
- 요청·앱 동작 변화 없이 limit(또는 HPA max)가 평상시 수요보다 낮아 영향이 생겼다. 우선순위: 메모리 limit → CPU limit → HPA max.
- 출처: sources[0] — "When mixed with other alerts: Give specific container in the pod more CPU limits", sources[1] — "max replicas too low"

### CPU 사용률 높음 — 용량 부족 {#branch-cpu-capacity}
- 근거 신호: `cpu_high_pod_ratio >= params.min_high_pod_ratio and cpu_usage_ratio >= params.cpu_high_ratio and restarts_10m == 0 and mem_trend != 'rising' and deployed_recently == false and not (known(traffic_trend) and traffic_trend in ['spike', 'rising']) and not (known(demand_to_limit) and throttle_ratio_5m >= params.throttle_ratio_max and demand_to_limit > 1)`
- 기준값: `min_high_pod_ratio=0.5, cpu_high_ratio=0.8`
- 원인: cpu_capacity_shortage
- 다음: check-replicas, check-node-capacity, check-quota, check-db, check-demand, act-scale-out-cpu, act-scale-out-demand, act-scale-out-saturated
- 여러 파드가 같은 시간대에 CPU limit 근처까지 올랐고, 재시작이 없고, 메모리는 그대로이며, 직전 배포가 없다. 요청 증가가 확인되면 `#branch-traffic-proportional`, 수요가 limit 를 넘어 스로틀되면 `#branch-config-limit` 로 간다. 파드 수를 늘리거나 CPU limit 를 올리는 PR 을 제안하고 승인을 기다린다. 롤백·파드 재시작·메모리 limit 상향은 하지 않는다(부하·배포와 무관한 조치).
- 사건이 이미 해제된 뒤 조사했으면 제안을 실행 대상으로 두지 않고 용량 검토로 기록한다.
- 출처: sources[0] — "Check if CPU resource requests are adjusted accordingly to the app usage", sources[1] — "max replicas too low"(파드 수 부족)

### 서비스 영향 없음 — 노이즈 {#branch-noise}
- 근거 신호: `known(latency_ratio) and known(error_ratio_5m) and not (latency_ratio >= params.latency_ratio_max or error_ratio_5m >= params.error_ratio_max or restarts_10m > 0) and mem_trend != 'rising' and hpa_maxed == false`
- 원인: alert_noise
- 다음: act-tune-alert
- 지연·오류·재시작이 정상이고 HPA 가 max 에 묶여 있지 않다. 자원을 바꾸지 않고 알럿 임계 조정을 제안한다. HPA 가 max 에 묶였는데 영향 지표가 아직 정상이면(요청 증가 초기) 노이즈로 닫지 않고 `#escalate-unknown` 으로 넘겨 용량 여유를 사람이 보게 한다 — 요청이 더 늘면 `#branch-traffic-proportional` 로 간다.
- 출처: sources[0] — "The alert is purely informative ... User shouldn't increase CPU limits unless the application is behaving erratically", sources[1] — "for some services maximizing HPA is in fact desired"

## 조치

### 스케일 아웃 PR (replicas 또는 HPA maxReplicas) {#act-scale-out}
- 조치: `pr.scale_out`
- 인자: `{service: $inputs.service, replicas: "$ceil(current_replicas * traffic_ratio * params.headroom)"}`
- 기준값: `headroom=1.2, max_replicas=4, db_pool_per_pod=10`
- 사전 확인: `args.replicas <= params.max_replicas`, `args.replicas > current_replicas`, `node_mem_free_mi >= (args.replicas - current_replicas) * memory_limit_mi`, `quota_exceeded == false and len(quota_near_limit) == 0`, `db_ready_replicas >= 1`
- 이 경로는 노드·quota·DB 확인 단계를 따로 두지 않는다(CPU 용량 경로만 둠) — 해당 값은 판단 불가로 조치안에 "사전 확인 미완료"로 남는다.
- 승인 등급: approve
- 정책: `pol.scale-out-small`
- HPA 가 있으면 maxReplicas 를, 없으면 replicas 를 바꾸는 GitOps PR. 목표 = ceil(현재 replicas × 부하 비율 × 여유율) 이며 부하 비율은 요청 증가 비율(`traffic_ratio`, 이 분기는 요청량이 늘었을 때만 선택되므로 항상 있다)이다 — `rb.pod-restart#act-scale-out` 과 같은 식이고 그쪽은 요청량이 없어도 쓰도록 사용률을 부하로 쓴다. 증설 상한은 4(결정 2026-10-21): 필요한 replicas 가 상한을 넘으면 상한까지로 깎은 조치안을 제안만 하고(실행 안 함) 필요량·부족분을 적어 사람에게 넘긴다(예: replicas 2 에서 요청 ×1.5 → 4, ×2 이상 → 4 제안 + 인계, Q8 (나) 2026-10-29).
- 사전 확인 중 하나라도 거짓이면(상한에 막혀 늘릴 수 없는 경우 포함) 조치하지 않고 넘기고(사전 조건 미충족), 확인할 수 없는 항목이 있으면 **어디까지 확인했는지와 함께 "사전 확인 미완료"를 조치안에 적어** 제안한다 — 승인자가 남은 항목을 확인한다(성언 런북 v2 3-A, 결정 2026-10-21).
- 출처: sources[1]

### CPU 용량 스케일 아웃 PR — 기존 식 {#act-scale-out-cpu}
- 조치: `pr.scale_out`
- 인자: `{service: $inputs.service, replicas: "$ceil(replicas * max(cpu_usage_ratio, mem_usage_ratio) / params.target_utilization)"}`
- 기준값: `target_utilization=0.6, saturation=0.95, surge=2, db_pool_per_pod=10`
- 사전 확인: `args.replicas > replicas`, `args.replicas <= replicas * params.surge`, `node_mem_free_mi >= (args.replicas - replicas) * memory_limit_mi`, `node_cpu_free_cores >= (args.replicas - replicas) * cpu_limit_m / 1000`, `quota_exceeded == false and len(quota_near_limit) == 0`, `db_ready_replicas >= 1`, `db_conn_headroom >= (args.replicas - replicas) * params.db_pool_per_pod`
- 승인 등급: approve
- 정책: `pol.scale-out-small`
- 쓰는 때: 사용률(max(CPU, 메모리)) < `params.saturation`(0.95)이고 스로틀이 낮다. 목표 replicas = ceil(현재 replicas × max(CPU 사용률, 메모리 사용률) ÷ 목표 사용률). 사용률이 포화 전이라 부하 비례로 읽을 수 있다.
- 고정 상한(예전 4대)은 없다(W12a, REVIEW_CHECKLIST) — 대수 범위는 W5c 경계(`sero/graph/arg_bounds.py`: HPA·쿼터·노드·DB, 한 번에 현재의 2배)가 잡는다. 사전 확인 중 하나라도 거짓이면 조치하지 않고 넘기고(사전 조건 미충족), 확인할 수 없는 항목이 있으면 **어디까지 확인했는지와 함께 "사전 확인 미완료"를 조치안에 적어** 제안한다 — 승인자가 남은 항목을 확인한다(성언 런북 v2 3-A, 결정 2026-10-21).
- 출처: sources[1] (사용률 기반 계산식은 sero 보강)

### CPU 용량 스케일 아웃 PR — 수요식 {#act-scale-out-demand}
- 조치: `pr.scale_out`
- 인자: `{service: $inputs.service, replicas: "$min(ceil(current_rps * cpu_ms_per_request / (cpu_limit_m * params.target_utilization)), replicas * params.surge)"}`
- 기준값: `target_utilization=0.6, surge=2, db_pool_per_pod=10`
- 사전 확인: `args.replicas > replicas`, `args.replicas <= ceil(current_rps * cpu_ms_per_request / (cpu_limit_m * params.target_utilization))`, `args.replicas <= replicas * params.surge`, `node_mem_free_mi >= (args.replicas - replicas) * memory_limit_mi`, `node_cpu_free_cores >= (args.replicas - replicas) * cpu_limit_m / 1000`, `quota_exceeded == false and len(quota_near_limit) == 0`, `db_ready_replicas >= 1`, `db_conn_headroom >= (args.replicas - replicas) * params.db_pool_per_pod`
- 승인 등급: approve
- 정책: `pol.scale-out-small`
- 쓰는 때: 포화(사용률 ≥ `params.saturation` 또는 스로틀 ≥ `params.throttle_ratio_max`)이고 사건 창 초당 요청(`current_rps`)과 기준 구간 요청당 CPU(`cpu_ms_per_request`)를 구했으며 필요 대수가 현재보다 크다.
- 필요 대수 = ceil(초당 요청 × 요청당 CPU ÷ (CPU limit × 목표 사용률)). 포화 상태의 사용률은 limit 근처에서 잘려 수요를 못 보여주므로 요청량으로 수요를 직접 잰다. 요청당 CPU = 기준 구간(사건 창 이전 평시)의 CPU 사용 코어 ÷ 기준 구간 초당 요청.
- 한 번에 현재의 `params.surge`(2)배까지만 올린다(단계적) — 필요량이 더 크면 2배를 먼저 제안하고 복구 확인에서 다시 잰다. 사전 확인 식에 필요 대수 식을 넣어 어떤 식과 입력값을 썼는지 조치안에 남는다.
- 출처: sero 보강(W12a)

### CPU 용량 스케일 아웃 PR — 포화 하한 {#act-scale-out-saturated}
- 조치: `pr.scale_out`
- 인자: `{service: $inputs.service, replicas: "$replicas * params.surge"}`
- 기준값: `saturation=0.95, surge=2, db_pool_per_pod=10`
- 사전 확인: `args.replicas > replicas`, `args.replicas == replicas * params.surge`, `node_mem_free_mi >= (args.replicas - replicas) * memory_limit_mi`, `node_cpu_free_cores >= (args.replicas - replicas) * cpu_limit_m / 1000`, `quota_exceeded == false and len(quota_near_limit) == 0`, `db_ready_replicas >= 1`, `db_conn_headroom >= (args.replicas - replicas) * params.db_pool_per_pod`
- 승인 등급: approve
- 정책: `pol.scale-out-small`
- 쓰는 때: 포화인데 요청량·요청당 CPU 를 구하지 못했다(조회 시작 하한에 기준 구간이 막힘, 세는 질의 미지원 등).
- **포화 — 필요량 미확인(하한)**: 필요 대수를 모른 채 현재의 2배를 하한으로 올린다. 이 값은 필요량이 아니다 — 복구 확인(verify)에서 사용률·재시작이 그대로면 다시 평가한다(추가 증설 또는 사람 인계).
- 출처: sero 보강(W12a)

### 개발자 전달 (누수·캐시) {#act-notify-developer}
- 조치: `notify.developer`
- 인자: `{service: $inputs.service, reason: app_memory_growth, evidence: $mem_slope}`
- 승인 등급: policy-auto
- 정책: `pol.notify`
- 출처: sources[4]

### CPU limit 조정 PR {#act-update-cpu-limit}
- 조치: `pr.update_resources`
- 인자: `{service: $inputs.service, cpu_limit_m: "$max(baseline_cpu_m * params.cpu_limit_headroom, cpu_limit_m)", cpu_request_m: "$min(cpu_request_m, max(baseline_cpu_m * params.cpu_limit_headroom, cpu_limit_m))"}`
- 기준값: `cpu_limit_headroom=2`
- 승인 등급: approve
- CPU limit 을 평상시 사용량 × 2 와 현재 limit 중 큰 값으로 올린다(계산식: `baseline_cpu_m × cpu_limit_headroom`, 근거: 스로틀링·수요/limit 신호). requests 는 현재 값을 그대로 함께 제시하되 새 limit 를 넘지 않게 한다(request ≤ limit, 원문 "Requests can stay the same").
- 출처: sources[0] — "Give specific container in the pod more CPU limits. Requests can stay the same."

### 메모리 limit 조정 PR {#act-update-memory-limit}
- 조치: `pr.update_resources`
- 인자: `{service: $inputs.service, memory_limit_mi: "$ceil(baseline_memory_mi * params.limit_headroom / params.limit_round_mi) * params.limit_round_mi", memory_request_mi: "$min(max(memory_request_mi, ceil(baseline_memory_mi / params.limit_round_mi) * params.limit_round_mi), ceil(baseline_memory_mi * params.limit_headroom / params.limit_round_mi) * params.limit_round_mi)"}`
- 기준값: `limit_headroom=1.5, limit_round_mi=64`
- 승인 등급: approve
- limit 와 request 를 함께 제시한다. limit = 평상시 사용량(`baseline_memory_mi`) × 1.5 를 64Mi 단위로 올림, request = 평상시 사용량을 64Mi 단위로 올린 값(현재 request 가 더 크면 그 값)이며 새 limit 를 넘지 않는다(request ≤ limit — `pr.update_resources` 사전 조건). 근거는 `memory_limit_to_baseline` < 1.2 와 서비스 영향이다.
- 출처: sources[2] — "Check if Memory resource requests are adjusted to the app usage"

### HPA maxReplicas 상향 PR {#act-raise-hpa-max}
- 조치: `pr.scale_out`
- 인자: `{service: $inputs.service, replicas: "$ceil(current_replicas * hpa_cpu_util / hpa_target_util * params.headroom)"}`
- 사전 확인: `args.replicas <= params.max_replicas`, `args.replicas > current_replicas`
- 승인 등급: approve
- 정책: `pol.scale-out-small`
- 요청 증가 없이 HPA max 에만 묶인 경우다. 부하 비율은 HPA 가 보는 CPU 사용률 ÷ 목표 사용률(`hpa_cpu_util / hpa_target_util`)이고 여유율 1.2 를 곱한다. 상한 4 를 넘으면 4 로 깎은 조치안을 제안만 하고 부족분을 적어 인계한다(Q8 (나)).
- 출처: sources[1] — "max replicas too low"

### 알럿 임계 조정 제안 {#act-tune-alert}
- 조치: `alert.tune`
- 인자: `{alert: $inputs.alert, service: $inputs.service, threshold: $params.tuned_threshold}`
- 기준값: `tuned_threshold=0.9`
- 승인 등급: approve
- 임계 조정은 알럿 규칙 PR 로 사람이 승인한다. 승인자가 알럿별 임계를 수정할 수 있다.
- 출처: sources[0] — "the alert is inhibited by default in kube-prometheus"

## 승인·전달 기준

### 조치 승인 {#escalate-approval}
- 담당: oncall
- 사유: 리소스·스케일·알럿 규칙 변경 PR 은 승인 해시(조치·인자·대상·근거 도구 체인)에 대한 사람 승인 후 실행한다. 개발자 전달은 정책 자동 허용.
- 출처: sources[0] (승인 체계는 TEAMMATE_REQUESTS T3)

### 개발자 전달 기준 {#escalate-developer}
- 담당: developer
- 사유: 요청과 무관한 메모리 증가(누수·캐시)는 코드 수정 대상이다. 메모리 기울기·느린 트레이스 속성(`#check-traces`)을 근거로 붙인다.
- 출처: sources[4]

### 클러스터 용량 전달 {#escalate-platform}
- 담당: platform
- 사유: KubeMemoryOvercommit·KubeCPUOvercommit 는 클러스터 requests 합이 노드 용량을 넘은 상태다. 서비스 requests 가 사용량에 맞는지(`#check-limits`)만 확인하고 노드 추가·노드 풀 조정은 플랫폼 담당에게 넘긴다.
- 출처: sources[2], sources[3] — "Add more nodes to the cluster", "Check if cluster-autoscaler has issues with adding new nodes"

### 원인 불명 전달 {#escalate-unknown}
- 담당: oncall
- 사유: cause_unknown — 서비스 영향은 있는데 요청·앱 동작·설정 한계 근거가 없거나 확인 값이 비었다. 확인 결과를 근거로 첨부해 넘긴다.
- 출처: sources[0]

## 복구 확인

### 서비스 영향 해소 유지 {#verify-impact}
- 불변식: `inv.latency.p95`, `inv.service.availability`, `inv.pod.no-restart-loop`
- 사후 조건: `error_ratio_5m < params.error_ratio_max`, `restarts_10m == 0`
- 유지 시간: 10m
- PR 머지·sync 성공만으로 복구로 판정하지 않는다. 설정 한계 분기는 `inv.resource.cpu-throttling`·`inv.resource.memory-headroom` 도 함께 본다.
- 출처: sources[0] (불변식 기반 판정은 E-9 합의안)

## 미확인 사항

- `#check-traces`: 지연 트레이스 속성 조회는 도구 레지스트리에 없어(D-8) 수동 확인이다. 메트릭 이름(span metrics 의 `traces_span_metrics_*` vs Tempo metrics-generator 의 `traces_spanmetrics_*`)도 B-2 확정 전이다.
- 기준값(latency_ratio_max=1.5, throttle_ratio_max=0.25, cpu_limit_headroom=2, tuned_threshold=0.9, headroom=1.2, limit_round_mi=64)은 제안값이다.
  tuned_threshold 는 메모리 사용률 알럿 기준이며 다른 알럿은 승인자가 수정한다.
- 서비스별 소유자(frontmatter `owner.services`)의 팀 이름은 임시 값이다 — 실제 소유자·온콜 확인 필요.
- `#escalate-platform`: 노드 용량·cluster-autoscaler 조회 도구가 없다(D-8).
