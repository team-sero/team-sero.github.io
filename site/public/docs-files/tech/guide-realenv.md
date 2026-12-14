# 실환경 연동 가이드 (2차 Phase 7, 통산 Phase 24)

> **상태: 구현·계약 시험 완료, 실환경 실검증은 대기.** 이 문서의 스크립트와 실 어댑터는 기록 픽스처(`tests/sero/fixtures/real/`)로만
> 시험했고 **kind 클러스터에서 실행해 본 적이 없다**(작성 머신에 docker·kind·kubectl·helm 이 없음, 2026-10-10 확인).
> 차트 values 의 키는 버전에 따라 달라질 수 있어 "비검증 초안"이다 — 첫 실행에서 고쳐야 할 부분이 나오는 것이 정상이다(§8).

## 0. 한눈에 보기

```
sero (env.mode=real)
 ├─ RealToolAdapter  ── Kubernetes API ·· Prometheus ·· Loki ·· Tempo ·· Argo CD   (읽기 전용 HTTP GET)
 ├─ PromSignalSource ── Prometheus (불변식 평가)
 └─ DryRunActionExecutor / DryRunGateway ── GitOps PR · Argo CD 요청안만 생성 (어디에도 쓰지 않음)

kind 클러스터 'sero'
 ├─ otel-demo      : OpenTelemetry Demo (Argo CD Application 'otel-demo' 또는 helm)
 ├─ observability  : kube-prometheus-stack(Prometheus·kube-state-metrics) · Loki · Tempo
 └─ argocd         : Argo CD
```

- 코드: `sero/realenv/` (`adapter.py` 도구 · `normalize.py` 정규화 · `http.py` 전송/오류 · `signals.py` 불변식 · `actions.py` 드라이런 · `factory.py` 선택 · `check.py` 연결 점검)
- 스크립트: `scripts/realenv/` (번호 순서대로 실행) · 시험: `tests/sero/test_realenv*.py`, 픽스처 `tests/sero/fixtures/real/`
- 기본값은 계속 **시뮬레이터**(`env.mode: sim`). 실환경은 명시적으로 켠다.

## 1. 사전 준비 (사용자 — sudo 필요)

Ubuntu 22.04 기준(2026-10-10 이 절차로 설치·실검증 — 버전은 §6).

```bash
# --- docker (공식 apt 저장소) ---
sudo apt-get update && sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker "$USER"      # 적용하려면 로그아웃 후 다시 로그인(또는 `newgrp docker`)
docker run --rm hello-world          # 확인
# (간단한 대안: sudo apt-get install -y docker.io)

# --- kind · kubectl · helm : sudo 없이 ~/.local/bin 에 설치 ---
mkdir -p ~/.local/bin && export PATH="$HOME/.local/bin:$PATH"     # PATH 는 ~/.bashrc 에도 추가
KIND_V="$(curl -fsSL https://api.github.com/repos/kubernetes-sigs/kind/releases/latest | grep -m1 '"tag_name"' | cut -d'"' -f4)"
curl -fsSL -o ~/.local/bin/kind "https://kind.sigs.k8s.io/dl/${KIND_V}/kind-linux-amd64" && chmod +x ~/.local/bin/kind
KUBECTL_V="$(curl -fsSL https://dl.k8s.io/release/stable.txt)"
curl -fsSL -o ~/.local/bin/kubectl "https://dl.k8s.io/release/${KUBECTL_V}/bin/linux/amd64/kubectl" && chmod +x ~/.local/bin/kubectl
curl -fsSL https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | HELM_INSTALL_DIR="$HOME/.local/bin" USE_SUDO=false bash
kind version && kubectl version --client && helm version
```

- 자원: 메모리 8 GB 이상(OTel Demo 약 4~5 GB + 관측 스택 약 2 GB), 디스크 15 GB. `scripts/realenv/00-preflight.sh` 가 도구·데몬을 점검한다.
- 설치 후 **첫 실행에서 확인한 버전을 §6 버전표에 적는다**(차트 버전은 처음엔 최신을 쓴다: `KPS_VERSION`·`LOKI_VERSION`·`TEMPO_VERSION`·`ARGOCD_VERSION`·`OTEL_DEMO_VERSION` 환경변수로 고정).

## 2. 실행 순서

```bash
cd ~/sero-agent
scripts/setup.sh                       # (이미 했다면 생략) sero venv
scripts/realenv/00-preflight.sh        # 도구·docker 데몬 점검 (아무것도 바꾸지 않음)
scripts/realenv/10-cluster.sh          # kind 클러스터 'sero' + 네임스페이스
scripts/realenv/20-observability.sh    # kube-prometheus-stack · Loki · Tempo (helm)
scripts/realenv/30-argocd.sh           # Argo CD
scripts/realenv/40-otel-demo.sh        # OTel Demo (Argo CD Application 'otel-demo'). Argo CD 없이: --helm
kubectl --context kind-sero -n otel-demo get pods -w      # 전부 Running 이 될 때까지 대기(5~15분)
scripts/realenv/50-access.sh           # 읽기 전용 SA 토큰 + Argo CD 토큰 → data/realenv/env.sh (권한 600)
scripts/realenv/60-portforward.sh start
source data/realenv/env.sh             # 이 셸에서 sero 가 real 모드
scripts/realenv/70-verify.sh           # 파드·백엔드·sero 연결 점검 (PASS/WARN/FAIL/SKIP)
```

- 멱등: 각 스크립트는 다시 실행해도 안전하다(helm upgrade --install, kubectl apply). 토큰은 기본 8시간 — 만료되면 `50-access.sh` 를 다시 실행.
- 정리: `scripts/realenv/90-teardown.sh --yes` (포트포워드 중지 + kind 클러스터 삭제 + `data/realenv/` 삭제).
- 장애를 주입하고 sero 로 진단하기: §7.

## 3. 설정 (`sero.yaml env:` / 환경변수)

토큰·비밀번호는 **설정 파일에 쓰지 않는다**. `token_env` 는 토큰이 든 *환경변수 이름*이고, 값은 호출 시점에 환경에서만 읽는다(로그·오류·`repr` 미노출).

| 설정 | 환경변수 | 기본 | 비고 |
|---|---|---|---|
| `env.mode` | `SERO_ENV_MODE` | `sim` | `sim` \| `real` |
| `env.namespace` | `SERO_ENV_NAMESPACE` | `otel-demo` | 어댑터가 허용하는 namespace (`catalog/tools.yaml scope` 와 둘 다 통과해야 함) |
| `env.kubernetes.url` | `SERO_ENV_KUBERNETES_URL` | (없음) | kind API 서버 주소 (`50-access.sh` 가 채움) |
| `env.kubernetes.ca_file` | `SERO_ENV_KUBERNETES_CA_FILE` | | https 사설 CA. `verify_tls: false` 는 시험용으로만 |
| `env.kubernetes.token_env` | — | `SERO_ENV_K8S_TOKEN` | **읽기 전용** SA 토큰 |
| `env.prometheus.url` / `loki` / `tempo` / `argocd` | `SERO_ENV_{PROMETHEUS,LOKI,TEMPO,ARGOCD}_URL` | | 포트포워드 주소 `http://127.0.0.1:포트` |
| `env.{prometheus,loki,tempo,argocd}.token_env` | — | `SERO_ENV_{PROM,LOKI,TEMPO,ARGOCD}_TOKEN` | 비우면 인증 헤더 없음 |
| `env.label_selector` | | `app.kubernetes.io/name={service}` | 서비스 파드·ReplicaSet 선택 |
| `env.deployment_name` | | `{service}` | Deployment 이름 템플릿 (차트 릴리스 접두사가 붙으면 바꾼다) |
| `env.baseline_window` | | `7d` | 장기 기준선 PromQL 서브쿼리 구간 (클러스터를 막 띄웠다면 데이터가 있는 만큼만 쓰임) |
| `env.flagd.{configmap,key}` | | `flagd-config`, `demo.flagd.json` | flag 상태는 ConfigMap 에서 읽는다 |
| `env.gitops.{repo,base_branch,values_path,flags_path,argocd_app}` | `SERO_ENV_ARGOCD_APP` | `apps/{service}/values.yaml` … | 드라이런 요청안의 대상·ArgoCD 앱 이름 (`{service}` 치환) |
| `env.gitops.live` | | `false` | `true` 는 **거부**(ConfigError) — 실제 쓰기 경로 미구현 |
| `env.tool_adapters` | | `{}` | 도구별 `sim`/`real` 덮어쓰기 |
| `env.timeout_s` | | `8.0` | HTTP 요청 한도 (도구별 `limits.timeout_s` 가 따로 있다) |

**어댑터 선택 규칙** (`sero.realenv.resolve_adapter`): `env.tool_adapters[도구]` > `tools.yaml adapter` 가 `sim`/`auto` 이면 `env.mode` 를 따름 > 그 밖의 값(`real` 등)은 그대로.
`tools.yaml` 은 바꾸지 않았다(전부 `adapter: sim` = "mode 를 따름"). sim↔real 섞어 쓰려면 `build_real_env(adapters={"sim": …})` 로 sim 어댑터를 주입해야 하며, 없으면 `어댑터 없음: sim` 오류(조용한 대체 없음).

사용 예 (코드):

```python
from sero.config import load_config
from sero.realenv import build_env            # env.mode 에 따라 SimEnv 또는 RealEnv
env = build_env(load_config())                # RealEnv: .runner .action_registry .invariants .gateway() 가 SimEnv 와 같은 자리
```

## 4. 도구 ↔ 백엔드 ↔ 가정

모든 도구는 sim 과 **같은 출력 키·같은 `error_kind`**(invalid|timeout|transient|error)를 돌려준다. 원시 응답 → 출력 키 변환은 `sero/realenv/normalize.py` 의 순수 함수이고 픽스처로 시험한다.

| 도구 | 백엔드 | 요청 | 주의·가정 |
|---|---|---|---|
| `k8s.get_pod_status` | K8s + (Prometheus) | `GET /api/v1/namespaces/{ns}/pods?labelSelector=…` | `restarts_10m` 은 Prometheus `increase(kube_pod_container_status_restarts_total[10m])`, 없거나 실패하면 파드 마지막 종료 시각으로 근사(`restarts_10m_source` 로 구분) |
| `k8s.get_events` | K8s | `/events` (네임스페이스 전체 후 필터) | 서비스 판별: 이름이 `svc`, `svc-<해시8~10>[-<5자>]` 인 객체와 Node. `recommendation-engine` 같은 접두사 충돌은 제외 |
| `k8s.get_deployment` / `get_probe_config` / `get_pod_spec_summary` | K8s | `/apis/apps/v1/…/deployments/{name}` + replicasets | 파드 템플릿의 컨테이너 이름이 서비스 이름과 같다고 가정(없으면 첫 컨테이너) |
| `k8s.get_resources` | K8s + Prometheus | | 기준선 = 7일 p50 서브쿼리. Prometheus 미설정이면 `usage_source: unavailable` 과 None |
| `k8s.get_hpa` / `get_quota` | K8s | `autoscaling/v2`, `resourcequotas` | `unclamped_desired` = ceil(현재 × 사용률/목표) |
| `prom.*` | Prometheus | `/api/v1/query(_range)` | 메트릭: `traces_span_metrics_*`(label `service_name`), `container_*`, `kube_*`. `prom.query` 키→PromQL 은 sim 과 같은 표(`sero/sim/adapters.py QUERIES`) |
| `deps.status` | Prometheus | `traces_service_graph_request_total{client,server}` | Tempo metrics-generator 가 켜져 있어야 의존 관계가 나온다. 시작 의존(startup)은 알 수 없음 → 항상 false |
| `loki.search` | Loki | `/loki/api/v1/query_range` `{service_name="<svc>"}` | OTLP 수집 시 서비스 라벨이 `service_name`. 다르면 `adapter.py LOKI_SELECTOR` 교체. 로그 본문은 비신뢰(`untrusted` 래퍼) |
| `tempo.error_traces` | Tempo | `/api/search?q={ resource.service.name="<svc>" && status=error }` + `/api/traces/{id}` | 오류 기원 = 자식 중 오류가 없는 오류 스팬의 서비스. 트레이스 상세 실패는 그 트레이스만 `detail_error` |
| `argocd.app_status` / `revision_diff` | Argo CD | `/api/v1/applications/{app}`, `/manifests?revision=` | 앱 이름 = `env.gitops.argocd_app`(기본 `{service}`; `40-otel-demo.sh` 는 umbrella 앱 `otel-demo`). diff 는 `env.deployment_name` 과 같은 Deployment 만 비교 |
| `deploy.history` | K8s ReplicaSet + Argo CD history | | 둘 중 하나만 있어도 동작, 둘 다 없으면 오류. GitOps 커밋 메시지·작성자는 아직 없음 |
| `flagd.get_flags` | K8s ConfigMap | `/api/v1/namespaces/{ns}/configmaps/flagd-config` | |
| **미구현(명시 오류)** | | | `k8s.get_node_conditions`, `k8s.get_config_refs`, `flagd.history` — 호출하면 "real 어댑터 … 미구현" `error`. D-1 교체 지점 |

입력 안전: `service`·`namespace`·리비전·trace id 는 PromQL/LogQL/TraceQL/URL 에 넣기 전에 형식을 검증한다(주입 방지). Argo CD·K8s 경로 조각은 URL 인코딩한다. 리다이렉트는 따르지 않는다(토큰이 다른 호스트로 새는 것 방지). URL 에 `user:pass@` 를 쓰면 거부.

### 불변식 (복구 검증)

`PromSignalSource` 가 `InvariantEvaluator` 의 신호 공급원(E-9 교체 지점). 값을 못 얻으면(빈 결과·오류) **UNKNOWN** 이지 OK 가 아니다. `min_traffic` 은 `increase(…span_kind=SERVER…)` 로 확인.

## 5. 조치(쓰기) 경로 — 드라이런만

`DryRunActionExecutor` 는 `pr.*`/`argocd.*`/`notify.*`/`alert.*` 조치를 **실행하지 않고** 요청안(`kind`: gitops-pr | argocd-request | notification | alert-rule-change)을 만든다.
- 승인 해시·정책 범위는 기존 계약 그대로: D-3 가 정책/등급을 판단하고, `DryRunGateway` 가 실행 직전 승인 해시와 조치안 해시를 대조(`APPROVAL_BINDING_MISMATCH`). 요청안에는 `approval_hash`·`target`·`tool_chain`·`request_id` 가 들어간다.
- 실환경이 실제로 바뀌지 않으므로 복구 검증(verify)은 **정직하게 실패**한다(에스컬레이션) — sim 과 다른 점이며 의도된 동작이다.
- **교체 지점**: 실제 PR 생성(T2 GitOps PR 템플릿 체계)·Argo CD 쓰기는 `ActionExecutor`(`execute(name, args) -> ActionResult`)를 구현한 클래스를 `DryRunGateway` 대신 `BaseGateway(executor)` 에 넣어 바꾼다. 요청안 생성 함수 `build_request` 가 입력 형식을 이미 정의한다. `env.gitops.live: true` 는 구현 전까지 거부한다.
- 읽기 전용 ServiceAccount(`rbac-sero-reader.yaml`)는 쓰기 권한이 없다(Secret 도 읽지 못함).

## 6. 버전표 (첫 실검증 2026-10-10)

| 구성요소 | 버전 | 확인 방법 |
|---|---|---|
| docker | 29.1.3 (Ubuntu `docker.io`) | `docker version` |
| kind / kubectl / helm | v0.33.0 / v1.37.1 / v3.22.0 | `kind version` · `kubectl version --client` · `helm version` |
| kind 노드 이미지(K8s) | v1.37.0 | `kubectl get nodes -o wide` |
| kube-prometheus-stack | 92.3.0 (operator v0.94.1) | `helm list -A` → `KPS_VERSION=92.3.0` |
| Loki | 7.3.0 (app 3.6.12) | `LOKI_VERSION=7.3.0` |
| Tempo | 1.24.4 (app 2.9.0) | `TEMPO_VERSION=1.24.4` |
| Argo CD | 10.10.2 (app v3.5.4) | `ARGOCD_VERSION=10.10.2` |
| opentelemetry-demo | 0.42.3 (이미지 demo 3.1.0, 컬렉터 v0.160) | Argo CD Application `status.sync.revision` → `OTEL_DEMO_VERSION=0.42.3` |

재현성이 필요하면 위 `*_VERSION` 을 환경변수로 고정해 실행한다(비우면 최신).

### 첫 실검증에서 고친 것 (2026-10-10)
| 증상 | 원인 | 수정 |
|---|---|---|
| Loki CrashLoopBackOff `mkdir /var/loki: read-only file system` | `singleBinary.persistence` 꺼짐 → 쓰기 위치 없음 | `values-loki.yaml` persistence 2Gi(local-path) |
| 컬렉터 CrashLoopBackOff `receiver "docker_stats" not configured` | docker-compose 판 파이프라인을 옮김 + 신버전 이름(`span_metrics`) | `values-otel-demo.yaml` 파이프라인을 차트 리시버로 |
| `agent` 파드 ContainerCreating 고착 | 차트가 만들지 않는 ConfigMap `agent-fixtures` 마운트 | `components.agent.enabled: false` |
| sero K8s 403 · ArgoCD 401 (curl 은 200) | url 만 환경변수로 준 절에서 `token_env` 기본값 소실 | `EnvConfig` 검증기에서 표준 이름 보장(`DEFAULT_TOKEN_ENVS`) |
| `prom.request_rate` 비어 있음 | span_metrics 가 약 60초 간격 → `rate(...[1m])` 샘플 1개 | rate 창 `[2m]` |
| 장애 주입이 반영 안 됨 | flagd 는 ConfigMap 을 init 으로 emptyDir 에 복사해 읽음. flagd 재시작은 서비스의 flag 스트림을 끊음 | `80-inject-fault.sh` 가 flagd-ui 사이드카로 파일을 직접 갱신(fsnotify, 재시작 없음) |
| 누수인데 `cause_unknown` | `rollout restart`·umbrella 앱 sync 를 "최근 배포"로 셈 | `deploy.history`: 템플릿 동일 RS = restart, umbrella sync 는 RS 기준 |

## 7. 검증 체크리스트 · 장애 주입

### 기본 검증 (장애 없음)
- [ ] `00-preflight.sh` 통과
- [ ] 세 네임스페이스의 파드가 모두 Running (`70-verify.sh` 1단계)
- [ ] Prometheus `traces_span_metrics_calls_total{service_name="recommendation"}` 가 조회됨 (UI: `kubectl -n observability port-forward svc/kps-kube-prometheus-stack-prometheus 9090`)
- [ ] `python -m sero.realenv.check` 의 FAIL 이 0 (WARN 은 데이터 수집 전이면 정상 — 몇 분 기다린 뒤 다시)
- [ ] Deployment 이름·라벨이 기본 설정과 다르면 `env.deployment_name` / `env.label_selector` 조정 (`kubectl -n otel-demo get deploy,pod --show-labels`)
- [ ] 서비스 그래프 메트릭 존재(`traces_service_graph_request_total`) → `deps.status` 가 의존 서비스를 돌려줌
- [ ] Argo CD Application `otel-demo` 가 Synced/Healthy, `argocd.app_status` PASS
- [ ] 토큰이 `sero.yaml`·git 이력·로그 어디에도 없음 (`git grep -n "eyJ"`; `data/realenv/env.sh` 권한 600)

### 장애 주입 (sc.oom-leak 대응)
```bash
scripts/realenv/80-inject-fault.sh --list
# Argo CD selfHeal 이 ConfigMap 수정을 되돌리므로 자동 sync 를 잠시 해제
kubectl --context kind-sero -n argocd patch application otel-demo --type merge -p '{"spec":{"syncPolicy":{"automated":null}}}'
scripts/realenv/80-inject-fault.sh recommendationCacheFailure on     # 메모리 누수 → 수 분 안에 OOMKilled 반복
kubectl --context kind-sero -n otel-demo get pods -w                 # RESTARTS 증가·OOMKilled 확인
scripts/realenv/70-verify.sh                                         # prom.memory_trend 가 rising 이어야 함
scripts/realenv/80-inject-fault.sh --reset recommendationCacheFailure
```
시나리오 대응: `sc.oom-leak` = `recommendationCacheFailure on` · `sc.flag-5xx` = `paymentFailure 100%`(variant 이름은 `--list` 로 확인) · `sc.oom-traffic-spike` = `loadGeneratorFloodHomepage on`.
sim 시나리오의 나머지(이미지 교체·쿼터 등)는 실환경 주입 스크립트가 없다(A-8 담당).

### sero 로 진단 (실환경)
- [ ] 위 장애 상태에서 `source data/realenv/env.sh && .venv/bin/python scripts/realenv/diagnose.py` (기대값과 일치하면 종료 코드 0, `--json` 은 평가한 조건식 포함)
- [ ] 기대: 분기 `rb.pod-restart#branch-oom-leak`, 원인 `memory_leak_suspected`, 조치안 `notify.developer`(드라이런 요청안), 복구 검증은 실패→에스컬레이션
- [ ] 장애 해제(`--reset`) 후 `70-verify.sh` 의 불변식 `inv.pod.no-restart-loop` 가 OK 로 돌아옴

## 8. 문제 해결

| 증상 | 원인 후보 | 조치 |
|---|---|---|
| `docker info` 권한 오류 | docker 그룹 미적용 | 재로그인 또는 `newgrp docker` |
| helm install 이 `unknown field` 로 실패 | 차트 버전별 values 키 차이(비검증 초안) | `helm show values <chart>` 로 대조해 `scripts/realenv/values-*.yaml` 수정 후 재실행 |
| 파드 `Pending`/`OOMKilled`(스택 자체) | 자원 부족 | Docker 메모리 증가, `values-*.yaml` 의 requests/limits 조정 |
| `check` 에서 `인증/권한 오류 HTTP 401/403` | 토큰 만료·RBAC | `50-access.sh` 재실행 후 `source data/realenv/env.sh` |
| `연결 실패(ConnectionRefusedError)` | 포트포워드 없음 | `60-portforward.sh status/start` (서비스 이름이 다르면 `SVC_*` 환경변수) |
| Prometheus 도구가 WARN(빈 결과) | OTLP 수신 미설정·라벨 이름 다름 | `traces_span_metrics_*` 메트릭 존재 확인, `values-kps.yaml enableOTLPReceiver`, 수집기 `values-otel-demo.yaml` exporter |
| `loki.search` count 0 | 서비스 라벨이 `service_name` 이 아님 | Loki `/loki/api/v1/labels` 로 확인 → `LOKI_SELECTOR` 교체 |
| `deploy.history`/`argocd.*` 오류 | 앱 이름 불일치 | `SERO_ENV_ARGOCD_APP` (기본 `otel-demo`) 또는 `env.gitops.argocd_app` |
| 장애 주입이 되돌려짐 | Argo CD selfHeal | §7 자동 sync 해제 |

## 9. 시험 방식과 한계

- `tests/sero/fixtures/real/` 31개 파일은 각 API 의 **공식 응답 스키마에 맞춰 작성한 대표 응답**이다(실클러스터 기록이 아님). 실검증 때 `curl` 로 받은 실제 응답으로 교체/추가해 정규화가 맞는지 확인하는 것이 남은 일이다.
- 기본 `pytest` 는 네트워크·클러스터 없이 통과한다(가짜 전송 `tests/sero/realenv_support.py`). 실환경 시험용 마커는 두지 않았다 — 실검증은 `python -m sero.realenv.check` 와 §7 체크리스트로 한다.
- 알려진 한계: 노드 조건·설정 참조(ConfigMap/Secret/PVC)·flag 변경 이력 도구 미구현, Loki 라벨/Prometheus 메트릭 이름은 OTel Demo 기본 구성 가정, 서비스 그래프는 Tempo metrics-generator 필요, 조치 실제 실행 없음.
