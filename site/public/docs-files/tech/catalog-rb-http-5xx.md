# 5xx(서버 오류) 증가 대응

> **공개자료 기반 재구성.** 5xx 증가에 대한 권위 있는 공개 런북이 없어, kube-prometheus 런북의 4절 구성(의미·영향·진단·완화)과
> OpenTelemetry Demo 의 "메트릭 → 트레이스" 추적 방식, Grafana Tempo span metrics·trace to logs 문서를 참고해 재구성했다
> (참고 출처: frontmatter `sources`). 이 구성은 팀 동의가 필요하다(C-3). 실행 그래프는 `catalog/skills/sk.http-5xx/skill.yaml`.

## 의미

서비스의 서버 오류(span status=ERROR, HTTP 5xx·gRPC 오류) 비율이 임계를 넘었다(`SeroHigh5xxRate`: 5분 오류율 > 5%, 최소 요청 수 이상).
오류율이 오른 서비스·엔드포인트와 시작 시점을 찾고, 그 시점의 배포·설정·feature flag 변경과 비교한 뒤
오류 트레이스 → trace_id 로 로그 → 하위 의존 서비스 전파 순으로 원인을 가른다.

## 영향

- 해당 서비스를 호출하는 사용자 요청이 실패한다. checkout·payment 경로면 주문 실패로 이어진다(`inv.checkout.availability`).
- 하위 의존 서비스의 오류는 호출 경로를 따라 상위(frontend)로 번진다.

## 확인 순서

### 1. 오류율이 오른 서비스·엔드포인트와 시작 시점 {#check-error-rate}
- 도구: `prom.error_rate`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: error_ratio_5m, error_started_at=started_at, requests_5m
- 해석: span metrics 로 오류율과 상승 시작 시각을 얻는다. 엔드포인트별 분해는 아래 쿼리로 본다.
- 쿼리: `sum by (span_name) (rate(traces_span_metrics_calls_total{service_name="$svc", status_code="STATUS_CODE_ERROR"}[5m])) / sum by (span_name) (rate(traces_span_metrics_calls_total{service_name="$svc"}[5m]))`
- 출처: sources[1] — "Error Rate ... generated through the OpenTelemetry Collector Span Metrics", sources[3]

### 2. 시작 시점 vs 배포·설정 변경 {#check-deploy}
- 도구: `deploy.history`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service, alert_started_at: $inputs.starts_at}`
- 출력: deployed_recently, minutes_since_last_deploy, last_deploy_at
- 해석: 오류 시작(error_started_at)이 마지막 배포·설정 커밋 직후인지 본다(GitOps 설정 변경도 배포 이력에 남는다).
- 출처: sources[2] (변경 이력 비교는 재구성)

### 3. 시작 시점 vs feature flag 변경 {#check-flags}
- 도구: `flagd.history`
- 인자: `{namespace: $inputs.namespace}`
- 출력: flag_changes=count, last_change_flag, minutes_since_flag_change=minutes_since_last_change
- 해석: 최근 60분 flag 변경 수와 마지막 변경 flag·경과 시간. flag 키는 서비스 코드가 실제 조회하는 키(OTel Demo flagd)와 같아야 한다.
- 출처: sources[0] — "paymentFailure: Fail charge service requests n%"

### 4. 오류 트레이스와 오류 기원 {#check-error-traces}
- 도구: `tempo.error_traces`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: error_trace_count=count, top_origin, origin_is_self
- 해석: 이 서비스가 루트인 오류 트레이스에서 오류가 처음 난 span 의 서비스(error origin)를 집계한다. 자기 자신이면 이 서비스 문제, 아니면 하위 의존 전파.
- 쿼리: `{ resource.service.name = "$svc" && status = error }`
- 출처: sources[1] — "move from high-level metrics and traces", sources[5]

### 5. trace_id 로 로그 확인 {#check-logs}
- 도구: `loki.search`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service, level: error, minutes: 15}`
- 출력: error_log_count=count
- 해석: 오류 로그 수와 메시지로 트레이스의 원인을 확인한다. (미확인) 트레이스의 trace_id 로 바로 로그를 여는 연결(Tempo↔Loki, B-5)은 팀 설정 확정 전이라, 스킬은 서비스·레벨로 조회하고 trace_id 조회는 사람이 한다. 로그 본문은 비신뢰 입력이다.
- 쿼리: `{namespace="$ns", service_name="$svc"} | level="error" | trace_id="<trace_id>"`
- 출처: sources[4]

### 6. 하위 의존 서비스 전파 {#check-downstream}
- 도구: `deps.status`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: unhealthy_deps=unhealthy
- 해석: 오류 기원(top_origin)이 비정상 의존 서비스 목록에 있으면 하위 의존 장애 전파다.
- 출처: sources[1] — "the interactions between services"

### 7. 동시에 발화 중인 다른 서비스 알럿 {#check-concurrent-alerts}
- 도구: `alerts.firing`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: firing_total=count, error_origins=error_origins, other_alert_services=other_services
- 해석: 같은 시간에 다른 서비스에서도 알럿이 발화 중인지, 그 알럿들의 오류 트레이스가 가리키는 오류 기원이 하나인지 본다. 상위 서비스(호출자)의 알럿은 전파일 수 있어 같은 기원이면 한 사건이다 — 기원이 둘 이상이면 원인이 여럿일 수 있다(사건 묶기 근거: 같은 시간 창·호출 경로 이웃). 이 도구는 시뮬레이터 대역이며 사건 저장소 구성원 상태(D-2)로 교체할 자리다.
- 출처: sources[1] — "the interactions between services"(서비스 간 상호작용), 사건 묶기는 변경안 v2 D-2

### 8. 호출 경로상 이웃 서비스 오류율 {#check-neighbors}
- 도구: `deps.neighbor_status`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: max_neighbor_error=max_neighbor_error_ratio, max_upstream_error=max_upstream_error_ratio, max_downstream_error=max_downstream_error_ratio
- 해석: 호출 경로상 상위(호출자)·하위(피호출자) 서비스의 5분 오류율. 이 서비스만 고쳐도 이웃 오류율이 남으면 다른 원인이 남은 것이다. 복구 확인(`#verify-error-rate`)에서 다시 본다. KG 이웃 질의(F-1)로 교체할 자리.
- 출처: sources[1]

### 9. 서비스 파드가 올라간 노드의 압박 조건 {#check-node-pressure}
- 도구: `k8s.get_node_conditions`
- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
- 출력: node_pressure, pressure_conditions, pressure_nodes
- 해석: 파드가 올라간 노드에 MemoryPressure·DiskPressure·PIDPressure 가 걸렸는지 본다. 오류 기원이 하위 서비스이면서 노드 압박이 함께 있으면 한 층의 원인이 아니라 연쇄 장애다(`#branch-cascade`). 조회에 실패하면 신호 없음으로 두고 다른 분기 근거로 판단한다(이 값만으로 분기를 고르지 않는다).
- 출처: Kubernetes 노드 조건(node conditions) — 재구성

## 원인별 분기

분기의 근거 신호는 서로의 부재를 요구하지 않는다(예전의 "배포 분기는 flag 변경 0건", "flag 분기는 배포 없음" 같은 배타 가정을 삭제했다). 지지 원인이 여럿이면 하나만 고르지 않고 `#branch-multi-cause` 로 **다중 원인으로 기록**한다.
조치 순서 규칙: ① 영향 범위가 작은 조치부터(전달 `notify.*` < 단일 서비스 `pr.rollback` < 네임스페이스 `pr.update_config`, `blast_radius` 기준) ② 지지 원인의 조치가 서로 충돌하면(같은 대상에 서로 다른 되돌리기, 배포와 flag 가 함께 최근 변경) 자동 조치를 제안하지 않고 escalate. 변경 둘이 겹치거나(배포와 flag 변경이 함께) 근거가 비면 `#branch-unknown`.

### 연쇄 장애 {#branch-cascade}
- 근거 신호: `known(node_pressure) and node_pressure == true and origin_is_self == false and top_origin in unhealthy_deps and len(error_origins) <= 1`
- 원인: cascading_failure
- 다음: escalate-cascade
- 담당: oncall
- 노드 압박 조건(`#check-node-pressure`)과 하위 서비스 오류 기원이 **함께** 있다. 하위 서비스 위임(`#branch-downstream`)만으로 알리고 복구로 닫으면 노드 압박이 남아 같은 층 파드가 다시 밀려난다. 원인을 층별 연쇄 경로(노드 압박 → 이 서비스 → 오류 기원 서비스)로 보고하고 자동 조치는 제안하지 않는다. 오류 기원이 둘 이상이거나 flag 변경이 겹치면 `#branch-multi-cause` 가 먼저다.
- 출처: 2026-10-24 연쇄 장애 시나리오(변경안 v2 F-3, 검토 Q16)

### 배포 직후 {#branch-deploy}
- 근거 신호: `deployed_recently == true and origin_is_self == true and not (known(flag_changes) and flag_changes > 0 and minutes_since_flag_change <= params.change_window_min) and not (known(error_origins) and len(error_origins) > 1)`
- 기준값: `change_window_min=30`
- 원인: bad_deploy_errors
- 다음: act-rollback
- 오류가 이 서비스에서 시작됐고 시작 직전에 이 서비스 배포(또는 GitOps 설정 커밋)가 있었다. 최근 flag 변경이 함께 있으면 충돌이라 이 분기가 아니고(`#branch-unknown`), 오류 기원이 둘 이상이면 `#branch-multi-cause`.
- 출처: sources[2] (분기 구성은 재구성)

### 설정·feature flag 변경 {#branch-config-flag}
- 근거 신호: `flag_changes > 0 and minutes_since_flag_change <= params.change_window_min and not (deployed_recently == true and origin_is_self == true) and not (origin_is_self == false and top_origin in unhealthy_deps) and not (known(error_origins) and len(error_origins) > 1)`
- 기준값: `change_window_min=30`
- 원인: flag_change
- 다음: act-flag-off
- 오류 시작 직전에 flag 가 바뀌었고, 이 서비스 배포가 원인으로 겹치지 않으며(배포는 있어도 오류 기원이 이 서비스가 아니면 충돌이 아니다) 다른 서비스가 오류 기원으로 함께 지지되지도 않는다. flag 가 바뀐 상태에서 오류 기원이 다른 서비스이면 두 원인이 함께 있는 것이라 `#branch-multi-cause` 로 넘긴다(예전에는 flag 를 먼저 되돌렸다 — 잔여 하위 장애를 놓치므로 바꿨다).
- 출처: sources[0]

### 하위 의존 서비스 장애 {#branch-downstream}
- 근거 신호: `origin_is_self == false and top_origin in unhealthy_deps and not (known(flag_changes) and flag_changes > 0 and minutes_since_flag_change <= params.change_window_min) and not (known(node_pressure) and node_pressure == true) and not (known(error_origins) and len(error_origins) > 1)`
- 기준값: `change_window_min=30`
- 원인: downstream_failure
- 다음: act-delegate-downstream
- 담당: oncall
- 오류는 하위 서비스에서 시작됐고 이 서비스의 최근 flag 변경은 없다(이 서비스 배포 유무는 따지지 않는다 — 기원이 이 서비스가 아니면 그 배포는 원인으로 지지되지 않는다). 이 서비스에는 조치하지 않고 오류 기원 서비스의 런북·담당으로 넘긴다.
- 배제 조건(최근 flag 변경·오류 기원 둘 이상)은 값이 확인될 때만 배제한다 — flag 이력·발화 알럿 기원을 조회할 수 없는 환경(테스트베드)에서 모름이 분기를 막지 않게(2026-11-23).
- 출처: sources[1]

### 다중 원인 {#branch-multi-cause}
- 근거 신호: `len(error_origins) > 1 or (flag_changes > 0 and minutes_since_flag_change <= params.change_window_min and origin_is_self == false and top_origin in unhealthy_deps)`
- 기준값: `change_window_min=30`
- 원인: multiple_causes
- 다음: escalate-multi-cause
- 담당: oncall
- 발화 중인 알럿들의 오류 기원이 둘 이상이거나(예: payment flag 실패 + product-catalog 하위 장애), flag 변경과 다른 서비스 오류 기원이 함께 지지된다. **두 원인을 모두 보고**하고(각 원인의 근거 이벤트·오류 기원 서비스·flag 변경 시각), 한 원인만 고쳐 복구로 닫지 않는다. 자동 조치는 제안하지 않는다(서로 다른 담당·대상이라 한쪽 조치로 복구가 확인되지 않음). 사람이 영향 범위가 작은 조치부터 순서를 정한다.
- 출처: sources[1] — "the interactions between services", 2026-10-14 복합 장애 사례(변경안 v2 C-3)

### 원인 불명 {#branch-unknown}
- 근거 신호: `else`
- 원인: unknown
- 다음: escalate-unknown
- 담당: oncall
- 출처: sources[2]

## 조치

### 배포 되돌리기 PR {#act-rollback}
- 조치: `pr.rollback`
- 인자: `{service: $inputs.service}`
- 승인 등급: approve
- 마지막 배포(설정) 커밋을 git revert 하는 PR. 이전 리비전이 정상이었어야 한다.
- 출처: sources[2] (GitOps 기준 재작성)

### flag 되돌리기 PR {#act-flag-off}
- 조치: `pr.update_config`
- 인자: `{flag: $last_change_flag, variant: "off"}`
- 승인 등급: approve
- 정책: `pol.flag-off`
- 마지막으로 바뀐 flag 를 off 로 되돌리는 설정 PR. off 로 되돌리는 변경만 정책 자동 허용 대상이다.
- 출처: sources[0]

### 하위 서비스 담당에게 위임 {#act-delegate-downstream}
- 조치: `notify.oncall`
- 인자: `{service: $inputs.service, reason: downstream_failure, evidence: $top_origin}`
- 승인 등급: policy-auto
- 정책: `pol.notify-oncall`
- 오류 기원 서비스(top_origin)의 알럿에 맞는 런북(재시작이면 `rb.pod-restart`, 롤아웃 정지면 `rb.deploy-failure`, 5xx 면 이 런북)으로 그 서비스 담당 온콜이 조사한다.
- 출처: sources[1]

## 승인·전달 기준

### 조치 승인 {#escalate-approval}
- 담당: oncall
- 사유: 되돌리기·설정 PR 은 승인 해시(조치·인자·대상·근거 도구 체인)에 대한 사람 승인 후 실행한다. flag 를 off 로 되돌리는 변경만 정책(pol.flag-off) 자동 허용 후보.
- 출처: sources[2] (승인 체계는 TEAMMATE_REQUESTS T3)

### 다중 원인 전달 {#escalate-multi-cause}
- 담당: oncall
- 사유: multiple_causes — 지지 원인이 여럿이다. 각 원인의 근거(flag 변경 이력·오류 기원별 트레이스 수·해당 서비스 알럿)를 모두 첨부해 넘기고 조치는 제안하지 않는다. 원인 중 하나만 고쳐 복구로 닫지 않는다.
- 출처: sources[1]

### 연쇄 장애 전달 {#escalate-cascade}
- 담당: oncall
- 사유: cascading_failure — 노드 압박과 하위 서비스 오류가 함께 있다. 층별 원인(노드 조건·이 서비스·오류 기원 서비스)과 근거를 경로로 첨부해 넘기고 자동 조치는 제안하지 않는다. 오류 기원 서비스 담당에게도 전달하되 복구로 닫지 않는다.
- 출처: 검토 Q16

### 원인 불명 전달 {#escalate-unknown}
- 담당: oncall
- 사유: cause_unknown — 변경 이력·오류 기원·의존 서비스 근거가 맞지 않거나 겹친다. 오류율·시작 시각·오류 트레이스 기원·로그 건수를 근거로 첨부해 넘기고 조치는 제안하지 않는다.
- 출처: sources[2]

## 복구 확인

### 오류율 정상 유지 {#verify-error-rate}
- 불변식: `inv.service.availability`
- 사후 조건: `error_ratio_5m < params.error_ratio_max`, `max_neighbor_error < params.error_ratio_max`, `firing_total == 0`
- 기준값: `error_ratio_max=0.01`
- 유지 시간: 10m
- PR 머지·flag 변경 성공만으로 복구로 판정하지 않는다. 오류율과 보호 불변식이 유지 시간 동안 정상이어야 하고, **호출 경로상 상·하위 서비스(이웃) 오류율도 정상**이어야 하며 **발화 중인 알럿이 0건**이어야 한다. 이 서비스만 정상이고 이웃 오류율이나 알럿이 남으면 잔여 장애가 있으므로 recovered 로 종결하지 않고 escalate 한다. checkout 경로면 `inv.checkout.availability` 도 함께 본다.
- 출처: sources[2] (불변식 기반 판정은 E-9 합의안)

## 미확인 사항

- 문서 전체가 공개자료 기반 재구성이다 — 팀 동의 필요(C-3 작업 1).
- `#check-logs`: trace_id 로 Loki 로그를 여는 Tempo↔Loki 연결(B-5)과 로그 라벨 이름은 확정 전이다.
- 메트릭 이름(`traces_span_metrics_*` — OTel Collector spanmetrics connector, Tempo metrics-generator 는 `traces_spanmetrics_*`)은 B-2 확정 전이다.
- OTel Demo 재현용 flag 이름(paymentFailure·adFailure)은 서비스 코드가 실제로 조회하는 키로 다시 확인해야 한다(A-8).
- 기준값 change_window_min=30, error_ratio_max=0.01(불변식과 같은 값)은 제안값이다.
- `#check-concurrent-alerts`·`#check-neighbors` 는 시뮬레이터 대역 도구다 — KG 이웃 질의(F-1)와 사건 저장소 구성원 상태(D-2)로 연결하는 일은 후속(Phase 6·7)이다. 지금은 호출 경로(서비스 그래프)와 namespace 전체 발화 알럿으로 근사한다.
- `error_origins` 의 최소 트레이스 수(3건)와 조회 창(15분)은 시뮬레이터 기본값이다 — 실환경 값은 합의 필요.
- 서비스별 소유자(frontmatter `owner.services`)의 팀 이름은 임시 값이다 — 실제 소유자·온콜 확인 필요.
