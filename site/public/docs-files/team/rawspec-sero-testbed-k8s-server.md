
## 현재 스펙 <!-- spec -->

# k8s/server

공용 서버(AWS Lightsail `sero-k3s`)용 kustomize. `kubectl --context sero-aws apply -k k8s/server`.

## 구성(`kustomization.yaml`)
* resources: `../local`, `traefik-config.yaml`, `mcp-grafana.yaml`, `alert-inbox`.
* configMapGenerator `grafana-alerting`(ns observability): `alerting.yaml`=`files/grafana-alerting.yaml`. 파일을 고치면 이름 뒤 해시가 바뀌어 Grafana가 다시 뜨며 새로 읽는다.
* patches: `grafana-alerting-patch.yaml`. 서버 Grafana 에만 `/etc/grafana/provisioning/alerting` 로 ConfigMap `grafana-alerting` 을 마운트한다. 로컬 Grafana는 그대로다.
* Secret `sero-mcp-grafana-token`, `sero-mcp-access`는 저장소에 없다. 서버에서 먼저 만든다.
  * `sero-mcp-grafana-token`: Grafana 서비스 계정 `sero-mcp`(Viewer) 토큰. MCP 서버만 갖고 에이전트에는 주지 않는다.
  * `sero-mcp-access`: 에이전트가 `Authorization: Bearer`로 보내는 접속 토큰. 팀이 하나를 같이 쓴다. `alert-inbox` 도 같은 토큰을 쓴다.

## mcp-grafana (ns observability)
* Service `mcp-grafana` 포트 8000(`http`). Deployment replicas 1, 이미지 `grafana/mcp-grafana:2.0.2`.
* 실행: `command ["/app/mcp-grafana"]`(이미지 기본 실행이 sse라 통째로 바꿈), args:
  * `-t streamable-http`, `--address=0.0.0.0:8000`
  * `--allowed-hosts=<공용 서버 주소>`(DNS 리바인딩 방어)
  * `--healthz-address=:8081`(상태 확인용 별도 포트)
  * `--disable-write`, `--disable-api`
  * `--enabled-tools=prometheus,loki,tempo,dashboard,annotations`
  * `--loki-enforced-matchers=namespace="baemin"`
  * `--usage-stats=disabled`
* env: `GRAFANA_URL=http://grafana.observability.svc.cluster.local:3000`, `GRAFANA_ORG_ID="1"`, `GRAFANA_SERVICE_ACCOUNT_TOKEN`(Secret `sero-mcp-grafana-token`), `MCP_GRAFANA_SERVER_TOKEN`(Secret `sero-mcp-access`).
* 포트 `http` 8000, `healthz` 8081. readinessProbe와 livenessProbe 모두 `/healthz`(healthz 포트). readiness periodSeconds 10, liveness initialDelaySeconds 10 / periodSeconds 20.
* resources: requests cpu 20m / memory 64Mi, limits memory 256Mi(cpu limit 없음).
* Ingress `mcp-grafana`: `websecure`(443), host `<공용 서버 주소>`, path `/mcp`(`Exact`), `router.tls: "true"`, certresolver `letsencrypt`. 이름 없이 IP로 오는 요청은 Traefik이 404로 끝낸다. 토큰이 없거나 틀리면 401.

## alert-inbox (ns observability, `alert-inbox/`)
Grafana 웹훅을 클러스터 안에서 받아 쌓고, 팀원 에이전트가 443의 `/alerts` 로 가져가게 한다.
* 리소스: PVC `alert-inbox-data`(1Gi, ReadWriteOnce), Deployment `alert-inbox`(replicas 1, strategy `Recreate`), Service `alert-inbox`(8080, `http`), Ingress `alert-inbox`.
* Deployment: 이미지 `python:3.13-slim`, `command ["python","-u","/app/inbox.py"]`. 코드는 ConfigMap `alert-inbox-code`(configMapGenerator, `inbox.py`)를 `/app` 에 읽기 전용 마운트. 데이터는 `/data`. runAsNonRoot, user/group/fsGroup 10001.
* env: `INBOX_DB=/data/inbox.db`, `ALERTS_TOKEN`(Secret `sero-mcp-access` 의 key `token`).
* probe: `/healthz`. readiness periodSeconds 10, liveness initialDelaySeconds 10 / periodSeconds 20.
* resources: requests cpu 10m / memory 32Mi, limits memory 128Mi.
* Ingress: `websecure`, tls, certresolver `letsencrypt`, host `<공용 서버 주소>`, path `/alerts`(Prefix). `/webhooks/grafana` 는 밖으로 열지 않는다.

### inbox.py API
* `POST /webhooks/grafana`: JSON 객체 본문(1바이트~1MiB). 길이 0 이하나 숫자 아님은 400, 1MiB 초과는 413, JSON 객체가 아니면 400. 성공하면 `{"id": 번호}`. 받은 순서대로 번호를 붙여 SQLite 테이블 `webhooks`(id, received_at, body)에 저장하고 7일(`KEEP_DAYS`, 기본 7) 지난 것을 지운다. 번호는 지운 뒤에도 다시 쓰지 않는다. 한 줄 요약을 로그로 찍는다.
* `GET /alerts?after=<번호>&since=<RFC3339>&limit=<개수>&wait=<초>`: Bearer 토큰 필요. `after` 기본 0, `limit` 기본 50(1~200), `wait` 기본 0(0~30, 새 웹훅이 올 때까지 대기), `since` 는 타임존 필수. 잘못된 값은 400. 응답 `{items:[{id, receivedAt, webhook}], last, latest}`. `last` 는 다음 `after` 로 쓴다.
* `GET /alerts/latest`: Bearer 토큰 필요. `{"latest": 번호}`. 시작할 때 이 번호부터 읽으면 이전 알럿을 건너뛴다.
* `GET /healthz`: 200 `ok`.
* 토큰이 없거나 틀리면 401(`WWW-Authenticate: Bearer`). `ALERTS_TOKEN` 이 비면 기동하지 않는다.
* 같은 알럿이 여러 번 와도 거르지 않는다. 가져가는 쪽이 fingerprint 와 startsAt 으로 거른다.

## files/grafana-alerting.yaml
파일 provisioning. 화면과 API 에서 고칠 수 없게 잠긴다.
* 연락처 `sero-webhook`: webhook, POST, url `http://alert-inbox.observability.svc.cluster.local:8080/webhooks/grafana`, `disableResolveMessage: false`.
* 그룹 `order-api`(폴더 `S.E.R.O`, interval 20s). 규칙은 `k8s/tools/alert-rules/order-api.json` 과 같다.
  * `order-api-cpu-high`(OrderApiCpuHigh): container_cpu_usage_seconds_total 사용률/limit 가 0.8 초과, for 1m, panelId 6.
  * `order-api-pod-restarting`(OrderApiPodRestarting): kube_pod_container_status_restarts_total 의 10m increase 가 1.5 초과, for 1m, panelId 4.
  * 둘 다 `dashboardUid: sero-order-api`, `notification_settings`: receiver `sero-webhook`, group_wait 10s, group_interval 1m.

## traefik-config.yaml
* `HelmChartConfig` `traefik`(ns kube-system). k3s의 Traefik 차트 값에 더해진다.
* `persistence.enabled: true`, `certificatesResolvers.letsencrypt.acme`: `storage: /data/acme.json`, `tlsChallenge: true`(TLS-ALPN-01).
* 80은 IP를 막아 HTTP-01을 못 쓰므로 443으로 받는다. 같은 이름 인증서는 일주일에 5번까지만 받을 수 있어 볼륨을 지우지 않는다.

## check-mcp.py
* 파이썬 표준 라이브러리만 쓴다. 환경 변수 `MCP_TOKEN`(필수), `MCP_URL`(기본 `https://<공용 서버 주소>/mcp`).
* 순서: 1) 토큰 없이 initialize(401 기대), 2) initialize(`(devel)` 버전 안내), 3) `notifications/initialized`(202 기대), 4) `tools/list`, 5) `query_prometheus`(datasourceUid `mimir`, namespace별 Running 파드), 6) `query_loki_logs`(datasourceUid `loki`, `{container="order-api"}`, 24시간, limit 3).
* 토큰과 세션 ID는 찍지 않는다. README는 도구 26개를 기대값으로 적는다(스크립트는 개수를 검증하지 않고 출력만 한다).

## check-alerts.py
* 파이썬 표준 라이브러리만 쓴다. `MCP_TOKEN`(필수), `ALERTS_URL`(기본 `https://<공용 서버 주소>/alerts`).
* 순서: 1) 토큰 없이 `/latest`(401 기대), 2) `/latest` 로 마지막 번호, 3) 최근 웹훅 3개 출력. 토큰은 찍지 않는다.
* `--follow`: 시작 때 받은 번호를 `after` 로 `wait=25` 로 반복 호출해 새 웹훅을 한 줄씩 찍는다. 401 이면 종료. 그 외 200 이 아니거나 연결이 끊기면(OSError, http.client.HTTPException) 5초 뒤 같은 `after` 로 다시 부른다.

## 변경 이력 <!-- changelog -->

- 2026-11-04 · [push 3de04fb..c4e1ab3](https://github.com/team-sero/sero-testbed/commit/c4e1ab342ad756c57459d91b193c4558eb299ce3) `c4e1ab342ad7` — alert-inbox, Grafana 알럿 provisioning, check-alerts.py 추가. kustomization 에 alert-inbox 와 grafana-alerting ConfigMap, 패치 추가. (결정 배경: `raw/sero-testbed/pushes/3de04fb-c4e1ab3`)
- 2026-11-03 · [push 86751ac..86751ac](https://github.com/team-sero/sero-testbed/commit/86751ac06952d63f722bd7c96fa141f2dc08e2f2) `86751ac06952` — 신규 모듈. local에 Traefik 인증서 설정과 mcp-grafana(MCP 서버)를 더한다. 읽기 전용, 도구 묶음 제한, 로그는 namespace="baemin"만, 접속 토큰으로 보호한다. (결정 배경: `raw/sero-testbed/pushes/86751ac-86751ac`)
