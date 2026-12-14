
## 현재 스펙 <!-- spec -->

# k8s/observability

지표, 로그, K8s 이벤트를 모으고 트레이스는 Tempo가 OTLP로 받는다. order-api 계측은 아직 없어 보내는 서비스가 없다. 네임스페이스 `observability`는 base가 만든다.

## Mimir (mimir.yaml, files/mimir-config.yaml)
* 카드 B-0대로 프로그램 하나(모놀리식) StatefulSet. 이미지 `grafana/mimir:3.2.1`, 포트 9009, `multitenancy_enabled: false`.
* 부품 간 주소는 모두 127.0.0.1. readinessProbe `/ready`(initialDelaySeconds 15).
* 저장은 `/data`(볼륨 2Gi), 백엔드 filesystem. `compactor_blocks_retention_period: 7d`.
* resources: requests cpu 100m / memory 256Mi, limits cpu "1" / memory 1Gi.

## Loki (loki.yaml, files/loki-config.yaml)
* 카드 B-0대로 프로그램 하나(모놀리식) StatefulSet `loki`와 Service `loki`(포트 3100). 이미지 `grafana/loki:3.7.9`.
* `auth_enabled: false`. 테넌트를 끈다. 켜면 `X-Scope-OrgID` 헤더가 필요하다.
* `common.instance_addr: 127.0.0.1`, `replication_factor: 1`, ring kvstore `inmemory`. 데이터는 `/loki`(볼륨 `data` 2Gi, filesystem).
* `schema_config`: from `2026-10-01`, store `tsdb`, schema `v13`, index period 24h. 형식을 바꿀 때는 기존 줄을 고치지 않고 새 날짜 줄을 더한다.
* `limits_config.retention_period: 168h`(7일). `compactor.retention_enabled: true`, `delete_request_store: filesystem`.
* `analytics.reporting_enabled: false`.
* readinessProbe `/ready`(initialDelaySeconds 15, periodSeconds 10).
* resources: requests cpu 100m / memory 256Mi, limits cpu "1" / memory 1Gi.
* 볼륨 권한은 따로 맞추지 않는다. k3d, kind의 local-path가 0777로 만든다는 전제다.
* 설정은 configMapGenerator `loki-config`(`loki.yaml`)로 넣는다.

## Tempo (tempo.yaml, files/tempo-config.yaml)
* 카드 B-0대로 프로그램 하나 StatefulSet `tempo`와 Service `tempo`. 인자 `-target=all`, `-config.file=/etc/tempo/tempo.yaml`. 이미지 `grafana/tempo:3.1.1`, replicas 1.
* Service 포트: `http` 3200, `otlp-grpc` 4317, `otlp-http` 4318.
* 트레이스는 OTLP로 받는다. `distributor.receivers.otlp.protocols`의 grpc는 `0.0.0.0:4317`, http는 `0.0.0.0:4318`. 주소를 안 적으면 localhost에서만 받아 다른 파드가 못 보낸다.
* 서버 `http_listen_port: 3200`, `grpc_listen_port: 9095`, `log_level: warn`.
* `querier.frontend_worker.frontend_address: 127.0.0.1:9095`, `backend_worker.backend_scheduler_addr: 127.0.0.1:9095`. 부품 간 주소를 자기 자신으로 적는다(Mimir, Loki와 같다).
* `stream_over_http_enabled: true`. Grafana가 검색 결과를 HTTP로 이어 받는다.
* 테넌트는 기본값(끔)이다.
* 저장: `storage.trace.backend: local`, WAL `/var/tempo/wal`, 블록 `/var/tempo/blocks`. 볼륨 `data` 2Gi를 `/var/tempo`에 마운트한다. 재시작 후 WAL을 이어 읽는다.
* 보관: `backend_worker.compaction.block_retention: 168h`(7일, Mimir·Loki와 같다).
* `usage_report.reporting_enabled: false`.
* readinessProbe `/ready`(initialDelaySeconds 15, periodSeconds 10). `terminationGracePeriodSeconds: 60`.
* resources: requests cpu 100m / memory 256Mi, limits cpu "1" / memory 1Gi.
* 볼륨 권한은 따로 맞추지 않는다(local-path 0777 전제).
* 설정은 configMapGenerator `tempo-config`(`tempo.yaml`)로 넣는다.
* 직접 질의: `/api/v2/traces/<트레이스 ID>`, `/api/search`(TraceQL). 검색은 최근 30초 안에 들어온 트레이스를 뺀다.

## Grafana (grafana.yaml)
* 이미지 `grafana/grafana:13.2.3`. Secret `grafana-admin`(`password: sero-local`, 로컬 시험용). PVC `grafana-data` 1Gi.
* strategy RollingUpdate `maxSurge: 0`, `maxUnavailable: 1`.
* `GF_USERS_ALLOW_SIGN_UP=false`. 통계·업데이트 확인은 끈다.
* `GF_PLUGINS_DISABLE_PLUGINS`로 prometheus, loki, tempo만 남기고 플러그인을 끈다.
* `GF_PLUGINS_PREINSTALL_AUTO_UPDATE=false`.
* `GF_DATABASE_WAL=true`. `GF_DASHBOARDS_DEFAULT_HOME_DASHBOARD_PATH=/etc/grafana/dashboards/order-api.json`.
* readinessProbe `/api/health`. resources: requests cpu 50m / memory 128Mi, limits cpu "1" / memory 512Mi.
* 데이터 소스 `Mimir`(uid `mimir`, type prometheus, url `http://mimir.observability.svc.cluster.local:9009/prometheus`, isDefault, editable false, timeInterval 15s).
* 데이터 소스 `Loki`(uid `loki`, type loki, access proxy, url `http://loki.observability.svc.cluster.local:3100`, editable false). 에이전트(mcp-grafana)가 uid `loki`로 찾으니 uid를 바꾸면 로그 조회가 모두 실패한다.
* 데이터 소스 `Tempo`(uid `tempo`, type tempo, access proxy, url `http://tempo.observability.svc.cluster.local:3200`, editable false). 에이전트 쪽에 넘긴 접속 값대로 uid는 `tempo`다.
* 대시보드 provider `sero`(폴더 `S.E.R.O`, `allowUiUpdates: false`).
* 설정은 configMapGenerator `mimir-config`, `loki-config`, `tempo-config`, `grafana-datasources`, `grafana-dashboard-provider`, `grafana-dashboards`로 넣는다. kustomization resources는 `mimir.yaml`, `loki.yaml`, `tempo.yaml`, `grafana.yaml`.

## 대시보드 `sero-order-api` (제목 "order-api 메모리와 재시작")
* 변경 없음. editable false, refresh 15s, 기본 시간 now-30m. 패널 7개(메모리 사용률, 메모리 사용량, 재시작 횟수, 최근 10분 재시작, 마지막 종료 사유, CPU 사용량, 노드 메모리 사용률).

## k8s-monitoring 차트 4.5.3 (k8s-monitoring-values.yaml)
* 변경 없음.
* `cluster.name: sero-local`, `global.scrapeInterval: 15s`.
* destination `mimir`(type prometheus): `http://mimir.observability.svc.cluster.local:9009/api/v1/push`. 지표는 Mimir로만 간다.
* destination `loki`(type loki): `http://loki.observability.svc.cluster.local:3100/loki/api/v1/push`. 로그와 이벤트는 Loki로만 간다.
* clusterMetrics(cadvisor, kubelet, kube-state-metrics), 추가 지표 `container_oom_events_total`, hostMetrics(linuxHosts).
* kube-state-metrics `metricsTuning.includeMetrics`에 `kube_pod_container_status_last_terminated_exitcode`를 더한다. 137은 SIGKILL(OOMKilled 포함), 143은 SIGTERM 종료, 1은 앱 오류 종료다.
* `clusterEvents`: enabled, collector `alloy-metrics`, `namespaces: [baemin]`. 이벤트를 로그 한 줄씩으로 Loki에 보낸다.
* `podLogsViaKubernetesApi`: enabled, collector `alloy-metrics`, `namespaces: [baemin]`.
* 파드 로그 라벨: namespace, pod, container, level. `structuredMetadata.pod: ""`, `extraLogProcessingStages`(`stage.json`, `stage.labels`)로 level을 라벨로 올린다.
* 이벤트 라벨: source="kubernetes-events", reason, level(Info, Warning). 내용은 logfmt 한 줄.
* collector `alloy-metrics`: presets `small`, `clustered`, `statefulset`. `alloy.resources.limits.memory: 1Gi`.
* `pg-external`, `chaos-mesh`는 지표에서 세 곳으로 뺀다: cadvisor `excludeNamespaces`, kube-state-metrics `namespacesDenylist`, kube-state-metrics `extraMetricProcessingRules`. 로그와 이벤트는 baemin만 모은다.

## 변경 이력 <!-- changelog -->

- 2026-11-03 · [push 3f86f7b..668596a](https://github.com/team-sero/sero-testbed/commit/668596a8caa056129cfe17fdf5a0395bf4db43ee) `668596a8caa0` — Tempo StatefulSet, Service, 설정 파일, Grafana 데이터 소스 Tempo를 추가했다. (결정 배경: `raw/sero-testbed/pushes/3f86f7b-668596a`)
- 2026-10-27 · [push ecfc2d0..ecfc2d0](https://github.com/team-sero/sero-testbed/commit/ecfc2d0d6d52c8a36ef6ff996fc3cff4878211ad) `ecfc2d0d6d52` — Loki 추가, baemin 파드 로그·K8s 이벤트 수집, 마지막 종료 코드 지표 수집, Grafana Loki 데이터 소스, Alloy 메모리 limit 상향 (결정 배경: `raw/sero-testbed/pushes/ecfc2d0-ecfc2d0`)
- 2026-10-18 · [push bbfaf71..479673f](https://github.com/team-sero/sero-testbed/commit/479673f6b75d46de78619a0e2bd8727bfd286be7) `479673f6b75d` — Mimir(모놀리식), Grafana, k8s-monitoring 차트 값, 대시보드 `sero-order-api`를 추가했다. (결정 배경: `raw/sero-testbed/pushes/bbfaf71-479673f`)
