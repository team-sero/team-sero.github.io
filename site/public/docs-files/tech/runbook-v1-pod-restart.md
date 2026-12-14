
# OrderApiPodRestarting 대응 런북

**대상 환경:** OrbStack의 `k3d-sero`, namespace `baemin`, Deployment·컨테이너 `order-api`. 기본 설정은 파드 2개, 파드당 CPU limit 1코어·메모리 limit 512Mi다.

**접속:** [주문 API](http://127.0.0.1:8081/docs), [Grafana 대시보드](http://127.0.0.1:3000/d/sero-order-api). 메트릭은 Grafana → Explore → **Mimir**에서 조회한다. Grafana 시간 범위를 알럿 발생 30분 전부터 현재까지로 맞춘다.

**절차:** `1 → 2-A / 2-B / 2-C → 3-A / 3-B / 3-C → 4`.

## 1. 재시작·종료 사유 확인

**실행 위치: 터미널**

```bash
kubectl --context k3d-sero -n baemin get pods -l app=order-api
kubectl --context k3d-sero -n baemin describe pods -l app=order-api
kubectl --context k3d-sero -n baemin get events \
  --field-selector involvedObject.kind=Pod --sort-by=.lastTimestamp
curl --silent --show-error --max-time 5 -i http://127.0.0.1:8081/readyz
```

`order-api` 파드의 `Last State`, Reason, Exit Code, Finished 시각, Restart Count와 `Unhealthy`, `Killing`, `BackOff` 이벤트를 기록한다. 다른 파드의 이벤트를 주문 API 이벤트로 해석하지 않는다.

**실행 위치: Grafana → Explore → Mimir**

최근 10분 재시작 증가량:

```promql
max by (pod) (
  increase(kube_pod_container_status_restarts_total{
    namespace="baemin", container="order-api"
  }[10m])
)
```

| 확인 결과 | 이동 |
|---|---|
| 마지막 종료 Reason이 `OOMKilled` | **2-A** |
| liveness/startup 프로브 실패 후 `Killing` 이벤트 발생 | **2-B** |
| `Error` 종료·시작 예외·DB/결제 연결 오류 | **2-C** |
| 종료 이유가 없거나 이벤트·로그가 보존되지 않음 | **3-C** |
| 재시작 증가가 없고 현재 정상 | 알럿 발생 시각의 종료 기록을 확인. 이전 장애 근거를 찾지 못하면 **3-C** |

가용 파드가 없거나 주문이 전부 실패하면 담당 운영자에게 즉시 알리고 해당 분기 조사를 병행한다. `CrashLoopBackOff`는 원인이 아니라 재시도 대기 상태다. Exit Code 137만으로 OOM을 확정하지 않는다.

## 2. 종료 원인별 조사

### 2-A. OOMKilled 조사

**실행 위치: Grafana → Explore → Mimir**

메모리 limit 대비 사용률(%):

```promql
100 *
max by (pod) (
  container_memory_working_set_bytes{namespace="baemin", container="order-api"}
)
/
max by (pod) (
  kube_pod_container_resource_limits{
    namespace="baemin", container="order-api", resource="memory", unit="byte"
  } > 0
)
```

마지막 OOM 종료 기록:

```promql
max by (pod) (
  kube_pod_container_status_last_terminated_reason{
    namespace="baemin", container="order-api", reason="OOMKilled"
  }
) == 1
```

종료 직전 메모리 추세를 확대해 본다. 마지막 종료 사유는 과거 값일 수 있으므로 1단계의 실제 종료 시각과 대조한다. 15초 수집 사이의 최고점이 빠질 수 있어 사용률 100% 미만이라는 이유로 OOM을 배제하지 않는다.

**실행 위치: 터미널**

```bash
kubectl --context k3d-sero -n baemin rollout history deployment/order-api
kubectl --context k3d-sero -n baemin get replicasets -l app=order-api \
  -o custom-columns='NAME:.metadata.name,CREATED:.metadata.creationTimestamp,REVISION:.metadata.annotations.deployment\.kubernetes\.io/revision,IMAGE:.spec.template.spec.containers[*].image'
kubectl --context k3d-sero -n baemin logs -l app=order-api \
  -c order-api --prefix --timestamps --since=30m --tail=200
kubectl --context k3d-sero -n baemin logs -l app=order-api \
  -c order-api --previous --prefix --timestamps --tail=200
```

| 확인 결과 | 이동 |
|---|---|
| OOM이 확인되고, 정상·장애 부하 비교 기록에서 요청 증가가 먼저 발생했으며 최근 배포·의존성 오류로 설명되지 않음 | **3-A** |
| 최근 배포 이후 메모리 증가가 시작됐고, 정상 부하에서도 증가하며 이전 revision 정상 운영 근거가 있음 | **3-B** |
| 메모리가 증가했지만 요청 증가·배포 결함 중 무엇 때문인지 구분할 근거가 부족함 | **3-C** |

현재 배포에는 요청량 카운터·요청별 access log가 없다. `order_created` 로그는 성공 주문 기록이므로 전체 유입 요청량으로 사용하지 않는다. 부하 비교 기록이 없다면 **3-A로 가지 않고 3-C로 이동한다.**

### 2-B. CPU·프로브 실패 조사

**실행 위치: Grafana → Explore → Mimir**

CPU limit 대비 사용률(%):

```promql
100 *
max by (pod) (
  rate(container_cpu_usage_seconds_total{
    namespace="baemin", container="order-api"
  }[2m])
)
/
max by (pod) (
  kube_pod_container_resource_limits{
    namespace="baemin", container="order-api", resource="cpu", unit="core"
  } > 0
)
```

**실행 위치: 터미널**

```bash
kubectl --context k3d-sero -n baemin describe deployment order-api
kubectl --context k3d-sero -n baemin logs -l app=order-api \
  -c order-api --prefix --timestamps --since=30m --tail=200
```

현재 liveness는 `/healthz`, 10초 주기·timeout 5초·3회 실패 기준이다. readiness는 `/readyz`이며 DB 연결을 확인한다.

| 확인 결과 | 이동 |
|---|---|
| 요청 증가 근거와 CPU 포화가 확인되고, 이후 liveness 실패→Killing→재시작이 이어짐. 의존성 병목은 배제됨 | **3-A** |
| 최근 배포로 프로브 경로·포트·설정이 바뀌었고 실제 실패와 일치. 이전 정상 revision 확인 가능 | **3-B** |
| DB/결제 오류가 먼저 발생하거나 readiness 실패만 확인됨 | **2-C** |
| CPU는 높지만 종료와 연결할 근거가 없거나, 요청 증가를 확인할 수 없음 | **3-C** |

CPU 고사용 자체는 종료 원인이 아니다. readiness 실패는 파드를 트래픽에서 제외하지만 컨테이너를 재시작시키지 않는다.

### 2-C. 앱 오류·DB·결제 의존성 조사

**실행 위치: 터미널**

```bash
kubectl --context k3d-sero -n baemin logs -l app=order-api \
  -c order-api --prefix --timestamps --since=30m --tail=200
kubectl --context k3d-sero -n baemin logs -l app=order-api \
  -c order-api --previous --prefix --timestamps --tail=200
kubectl --context k3d-sero -n baemin get pods -l app=postgres
kubectl --context k3d-sero -n baemin rollout history deployment/order-api
```

JSON 로그의 `event`, `error_type`, `message`, `version`과 발생 순서를 확인한다. `payment_failed`, `payment_timeout`, `db_unavailable`, `order_save_failed`를 구분한다. 직전 컨테이너가 없는 파드의 `--previous` 조회 실패는 정상 로그가 있다는 뜻이 아니다.

| 확인 결과 | 이동 |
|---|---|
| 새 주문 API 버전 직후 예외 발생, 이전 정상 revision과 호환성 확인 가능 | **3-B** |
| 결제 오류·시간 초과 또는 DB 장애가 먼저 발생 | **3-C**, 결제/DB 담당자에게 해당 로그와 시각 전달 |
| 예외·시각·배포의 관계가 불명확하거나 직전 로그가 유실됨 | **3-C** |

## 3. 대응

### 3-A. 용량 조정 검토

1. `kubectl --context k3d-sero top nodes`와 배포 설정으로 노드 여유를 확인한다. 조회 권한이 없으면 인프라 담당자에게 확인한다.
2. 현재 파드 2개, CPU limit 1코어·메모리 limit 512Mi를 기준으로 증설 또는 메모리 조정안을 작성한다. DB 연결 풀은 파드당 최대 10이므로 파드 증설 시 DB·결제 처리 여유도 확인한다.
3. 대상·현재값→제안값·근거·되돌리기 방법을 담당 운영자에게 검토받고 정해진 배포 절차로 적용한다.
4. 적용 완료 → **4**. 사전 조건 미충족·실행 실패 → **3-C**.

### 3-B. 이전 정상 버전 롤백 검토

1. 배포 이력과 당시 서비스 정상 기록으로 복원할 revision을 정한다. 직전 revision이라는 이유만으로 정상 버전으로 간주하지 않는다.
2. DB·설정 호환성, 복원 범위, 되돌리기 방법을 검토받고 정해진 배포 절차로 적용한다.
3. 적용 완료 → **4**. 정상 revision을 특정하지 못하거나 실행 실패 → **3-C**.

### 3-C. 판단 보류·담당자 인계

추가 설정 조정·롤백을 중단하고 아래 내용을 사건 기록에 남긴다.

- 확인한 종료 사유·시각·로그·메트릭과 서비스 영향.
- 지지 근거가 있는 원인 후보와 아직 구분하지 못한 원인.
- 필요한 추가 확인: 유입 요청량, 정상 부하 비교, 이전 버전 정상 이력 또는 결제/DB 상태.
- 다음 담당자와 후속 확인 사항.

요청량 근거가 없으면 원인을 “요청 급증”으로 확정하지 않는다. 인계 후 새로운 근거를 받으면 **2-A / 2-B / 2-C 중 해당 분기**부터 다시 조사한다.

## 4. 복구 확인

**실행 위치: 터미널**

```bash
kubectl --context k3d-sero -n baemin rollout status deployment/order-api --timeout=180s
kubectl --context k3d-sero -n baemin get pods -l app=order-api
curl --silent --show-error --max-time 5 -i http://127.0.0.1:8081/readyz
```

[주문 API 테스트 화면](http://127.0.0.1:8081/docs)에서 로컬 결제 mock을 사용하는 테스트 주문을 생성하고, 반환된 주문 ID로 조회한다. 생성 201·조회 200·`status=PAID`와 주문 ID를 기록한다.

같은 부하에서 10분 동안 **1단계의 재시작 증가량**, **2-A의 메모리**, **2-B의 CPU**를 확인한다. 조치로 목표 파드 수를 바꿨다면 바꾼 목표와 Ready 수를 비교한다. 파드 교체로 재시작 카운터가 초기화된 것을 복구로 해석하지 않는다.

| 결과 | 다음 행동 |
|---|---|
| 목표 파드 Ready, 준비 상태 200, 주문 생성·조회 성공, 추가 재시작 없음, 자원 추세 안정 | 복구 결과·근거·조치 기록 후 사건 종료 |
| 재시작 또는 주문 실패 지속 | **1**로 돌아가 종료 사유 재확인. 추가 조치는 별도 검토 |
| 동일 부하·관찰 구간·메트릭을 확인하지 못함 | **3-C**, 복구 확인 불가로 인계 |

## 참고

- [KubePodCrashLooping 런북](https://runbooks.prometheus-operator.dev/runbooks/kubernetes/kubepodcrashlooping/)
