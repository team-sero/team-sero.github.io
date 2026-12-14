
# OrderApiPodRestarting 대응 런북 v2

대상: `k3d-sero` / `baemin` / `order-api`. 기본 파드 수: **2개**.

- `bash`: 같은 터미널에서 실행한다.
- `promql`: [Grafana Explore](http://localhost:3000/explore) → **Mimir → Code**에 붙여넣고 **Run query**를 누른다. 시간 범위는 알럿 발생 15분 전부터 현재까지다.
- 변경 명령은 **4번**에서 승인 후 실행한다.

## 1. 주문 서비스 상태와 재시작 대상 확인

### 1-A. 주문 서비스 준비 상태 조회

```bash
kubectl --context k3d-sero -n baemin get deployment order-api
kubectl --context k3d-sero -n baemin get pods -l app=order-api -o wide
curl --silent --show-error --max-time 5 -i http://127.0.0.1:8081/readyz
```

| 확인할 값 | 다음 단계 |
|---|---|
| Deployment `READY 2/2`와 HTTP `200` | **1-B** |
| Deployment `READY 1/2` | 요청을 받을 수 있는 파드가 1개 부족함을 운영 담당자에게 즉시 알리고 **1-B** |
| Deployment `READY 0/2` | 요청을 받을 준비가 된 파드가 없음을 운영 담당자에게 즉시 알리고 **1-B** |
| HTTP `503`, 본문 `reason: database` | DB 준비 확인 실패를 운영 담당자에게 즉시 알리고 **1-B**에서 파드 이름 입력 → **2-A** 로그 확인 → **3-C** |
| HTTP 연결 실패·시간 초과 | 접속 실패를 운영 담당자에게 즉시 알리고 **1-B**. 파드 조회도 실패하면 **3-C** |

### 1-B. 알럿에 표시된 파드 조회

알럿의 `labels.pod` 값을 입력하고 Enter를 누른다.

```bash
printf '알럿의 labels.pod 값을 입력하세요: '
read -r SERO_POD
kubectl --context k3d-sero -n baemin get pod "$SERO_POD" -o wide
```

| 확인할 값 | 다음 단계 |
|---|---|
| 입력한 파드가 출력됨 | **2-A** |
| `NotFound`, 해당 파드 교체에 대한 승인·실행 기록 있음 | **5-A**에서 현재 파드 기준으로 복구 확인 |
| `NotFound`, 교체 기록 없음 | **3-C** |
| 빈 파드 이름·잘못된 이름 | 알럿의 `labels.pod`를 확인하고 **1-B** 재실행 |
| `Forbidden`·API 연결 실패 | **3-C** |

## 2. 컨테이너가 종료된 원인 조사

### 2-A. 종료 사유·이벤트·로그 조회

```bash
kubectl --context k3d-sero -n baemin describe pod "$SERO_POD"
kubectl --context k3d-sero -n baemin get events --field-selector "involvedObject.kind=Pod,involvedObject.name=$SERO_POD" --sort-by=.lastTimestamp
kubectl --context k3d-sero -n baemin logs "$SERO_POD" -c order-api --timestamps --since=15m --tail=100
kubectl --context k3d-sero -n baemin logs "$SERO_POD" -c order-api --previous --timestamps --tail=80
```

**Range**로 재시작 증가량을 조회하고 `pod`가 `SERO_POD`와 같은 행을 확인한다.

```promql
sum by (pod) (
  increase(kube_pod_container_status_restarts_total{
    namespace="baemin", container="order-api"
  }[10m])
)
```

**Instant**로 마지막 종료 사유를 조회한다.

```promql
kube_pod_container_status_last_terminated_reason{
  namespace="baemin", container="order-api"
} == 1
```

| 확인할 값 | 다음 단계 |
|---|---|
| `Last State: Terminated`, `Reason: OOMKilled`, `Exit Code: 137` | `Finished` 시각을 기록하고 **2-B** |
| 이벤트 `Liveness probe failed` 뒤 `Killing` | **2-C**에서 최근 프로브 설정 변경 확인 |
| 로그 `Traceback`·시작 예외와 종료 `Reason: Error` | **2-C**에서 최근 배포 변경 확인 |
| DB 연결 오류와 `/readyz` `503` | **3-C** |
| PromQL 빈 결과·오류이지만 kubectl에 종료 기록 있음 | 종료 기록에 따라 **2-B** 또는 **2-C** |
| 종료 기록·로그·메트릭 모두 확인 불가 | **3-C** |
| 이전 컨테이너 로그 없음 | 현재 로그·이벤트로 조사 계속. 원인을 확인할 수 없으면 **3-C** |
| `CrashLoopBackOff`만 확인되고 종료 원인 불명 | **2-B**, 이어서 **2-C** |
| 현재 재시작 증가량 `0`, 과거 종료 기록 있음 | 종료 시각을 기준으로 **2-B**. 복구 판정은 **5**에서 수행 |

### 2-B. 메모리·CPU 사용 추이 조회

**Range**로 조회한다. `pod`가 알럿 대상과 같은 행의 종료 직전 추세를 확인한다.

메모리 제한 대비 사용률(%):

```promql
100 * max by (pod) (
  container_memory_working_set_bytes{namespace="baemin", container="order-api"}
) / max by (pod) (
  kube_pod_container_resource_limits{namespace="baemin", container="order-api", resource="memory"}
)
```

CPU 제한 대비 사용률(%):

```promql
100 * sum by (pod) (
  rate(container_cpu_usage_seconds_total{namespace="baemin", container="order-api"}[2m] offset 30s)
) / sum by (pod) (
  kube_pod_container_resource_limits{namespace="baemin", container="order-api", resource="cpu"}
)
```

| 확인할 값 | 다음 단계 |
|---|---|
| 메모리 사용률이 종료 전에 상승, 종료 사유 `OOMKilled` | **2-C**에서 요청 증가·최근 배포 비교 |
| 메모리 사용률이 계속 증가하고 재시작 후 다시 증가 | **2-C**에서 최근 배포 비교 |
| CPU 사용률만 높고 종료 원인 불명 | **2-C**. CPU만으로 조치 선택하지 않음 |
| 메모리 최고점이 없지만 `OOMKilled` 기록 있음 | **2-C**. 최고점 미수집만으로 OOM을 배제하지 않음 |
| 자원 질의가 비어 있거나 실패함 | **2-C**에서 종료 로그·배포 이력으로 확인. 근거 부족 시 **3-C** |

### 2-C. 요청량·최근 배포·프로브 설정 조회

```bash
kubectl --context k3d-sero -n baemin rollout history deployment/order-api
kubectl --context k3d-sero -n baemin describe deployment order-api
kubectl --context k3d-sero -n baemin logs -l app=order-api -c order-api --since=1m --tail=-1 |
python3 -c 'import sys,json,collections; c=collections.Counter();
for line in sys.stdin:
 try:
  x=json.loads(line)
  if x.get("event")=="request": c[(x.get("pod"),x.get("version"))]+=1
 except ValueError: pass
print(dict(c) if c else "request logs unavailable")'
```

요청 집계는 같은 명령을 1분 뒤 다시 실행해 파드·버전별 처리 건수를 비교한다.

| 확인할 값 | 다음 단계 |
|---|---|
| 같은 정상 버전에서 처리 요청 증가와 메모리 상승·OOM 시점이 일치하고, 배포 결함 근거 없음 | **3-A** |
| 새 배포 이후 메모리 누적·OOM 또는 시작 오류 발생, 이전 버전 정상 기록 있음 | **3-B** |
| 최근 프로브 설정 변경과 `Liveness probe failed`·`Killing` 시점이 일치 | **3-B** |
| 요청 증가와 새 배포가 겹쳐 원인 구분 불가 | **3-C** |
| `request logs unavailable`, 배포 시각·정상 이력 없음 등 조치 선택에 필요한 근거 부족 | **3-C** |

## 3. 조사 결과에 따른 조치 선택

### 3-A. 파드 수 증가 전 자원·DB 상태 조회

```bash
kubectl --context k3d-sero top nodes
kubectl --context k3d-sero describe nodes
kubectl --context k3d-sero -n baemin get resourcequota -o yaml
kubectl --context k3d-sero -n baemin get pods -l app=postgres
kubectl --context k3d-sero -n baemin describe deployment order-api
```

| 확인할 값 | 다음 단계 |
|---|---|
| 노드 `Allocatable`에서 `Allocated resources`의 requests를 뺀 여유가 추가 2파드의 requests 이상이고, quota·DB 연결 여유 확인 | 파드 수 **2→4** 조치안으로 **4** |
| quota `used`가 `hard`에 도달하거나 노드·DB 여유 부족 | **3-C** |
| 노드·quota·DB 연결 여유를 확인할 수 없음 | **3-C** |

### 3-B. 이전 정상 배포 버전 조회

배포 이력의 `REVISION`에서 정상 동작 기록이 있는 번호를 선택해 입력한다.

```bash
kubectl --context k3d-sero -n baemin rollout history deployment/order-api
printf '이전에 정상 동작한 배포 이력 번호를 입력하세요: '
read -r SERO_REVISION
case "$SERO_REVISION" in
  ''|*[!0-9]*) echo '배포 이력 번호 오류'; unset SERO_REVISION ;;
  *) if ! kubectl --context k3d-sero -n baemin rollout history deployment/order-api --revision="$SERO_REVISION"; then
       unset SERO_REVISION
     fi ;;
esac
```

| 확인할 값 | 다음 단계 |
|---|---|
| 선택한 번호의 `Image`·설정이 정상 배포 기록과 일치하고 현재 DB·설정과 호환됨 | 해당 번호로 롤백하는 조치안으로 **4** |
| 번호 입력 오류·조회 실패 | 번호 확인 후 **3-B** 재실행. 확인 불가 시 **3-C** |
| 이전 정상 이력 없음·호환성 미확인 | **3-C** |

### 3-C. 담당자에게 인계

```bash
kubectl --context k3d-sero -n baemin get pods -l app=postgres
kubectl --context k3d-sero -n baemin get resourcequota -o yaml
```

| 확인할 값 | 조치·다음 단계 |
|---|---|
| DB 파드 NotReady·없음 또는 DB 연결 오류 | DB 담당자에게 대상·시각·주문 영향·오류 로그 전달 |
| quota·노드·권한 제한 | 인프라 담당자에게 제한 값·오류·필요한 자원 전달 |
| 원인 불명·파드 없음·관측 데이터 부족·정상 복원 버전 없음 | 운영 담당자에게 확인한 사실·미확인 항목·조회 결과·조치를 보류한 이유 전달 |
| 추가 근거나 조치 가능한 조건 확보 | **2**부터 재조사 |

## 4. 승인 후 조치 실행

| 확인할 값 | 다음 단계 |
|---|---|
| 대상·변경 내용·근거·영향·되돌리기 방법을 운영자가 승인 | 승인된 조치 하나만 **4-A** 또는 **4-B**에서 실행 |
| 승인 답변 없음 | 변경 명령 실행 없이 대기. **1-A** 상태 조회와 상황 공유 계속 |
| 거절·승인 내용과 현재 계획 불일치 | 변경 명령 실행 금지. 수정 조치안 재검토·재승인 요청 |
| 실행 오류·사전 조건 변경 | 자동 재실행하지 않고 **3-C** |

### 4-A. 승인된 파드 수 증가: 2개 → 4개

```bash
kubectl --context k3d-sero -n baemin scale deployment/order-api --replicas=4
```

| 확인할 값 | 다음 단계 |
|---|---|
| 명령 성공 | **5-A**, 정상 파드 수 기준 **4개** |
| 명령 오류 | **3-C** |

### 4-B. 승인된 이전 정상 배포로 롤백

`SERO_REVISION`이 승인받은 번호와 일치하는지 확인하고 같은 터미널에서 실행한다.

```bash
if [ -n "${SERO_REVISION:-}" ]; then
  kubectl --context k3d-sero -n baemin rollout undo deployment/order-api --to-revision="$SERO_REVISION"
else
  echo '배포 이력 번호 없음: 3-B에서 다시 조회'
fi
```

| 확인할 값 | 다음 단계 |
|---|---|
| 명령 성공 | **5-A**. 파드 수 기준은 현재 설정 유지(기본 2개, 이미 늘렸으면 4개) |
| 번호 없음 | **3-B** |
| 명령 오류 | **3-C** |

### 4-C. 추가 조치: 새 파드가 준비되지 않을 때만 별도 승인

| 확인할 값 | 별도 승인 후 실행할 조치 |
|---|---|
| 파드 수 증가 후 정상 이미지 유지, 기존 파드 재시작 대기·새 파드로 요청 집중으로 전환 지연 | 순차 재시작. 일시적인 처리 용량 감소 영향 포함해 승인 요청 |
| 정상 버전 롤백 지정 후 가용 파드 `0`, 재시작 대기로 복원 지연 | 전체 주문 파드 재생성. 새 파드 준비 전 서비스 중단 영향 포함해 승인 요청 |
| 원인 불명·이미지 결함 미해결·추가 승인 없음 | 아래 명령 실행 없이 **3-C** |

순차 재시작 승인 시에만:

```bash
kubectl --context k3d-sero -n baemin rollout restart deployment/order-api
```

전체 주문 파드 재생성 승인 시에만:

```bash
kubectl --context k3d-sero -n baemin delete pods -l app=order-api --wait=true
```

실행 후 **5-A**에서 다시 확인한다.

## 5. 조치 후 주문 기능과 재시작 여부 확인

### 5-A. 파드 준비·주문 기능 조회

```bash
kubectl --context k3d-sero -n baemin rollout status deployment/order-api --timeout=180s
kubectl --context k3d-sero -n baemin get deployment order-api
kubectl --context k3d-sero -n baemin get pods -l app=order-api -o 'custom-columns=NAME:.metadata.name,UID:.metadata.uid,READY:.status.containerStatuses[0].ready,RESTARTS:.status.containerStatuses[0].restartCount'
curl --silent --show-error --max-time 5 -i http://127.0.0.1:8081/readyz
```

[주문 API 화면](http://localhost:8081/docs)에서 `POST /orders`에 다음 내용을 입력한다. 반환된 `order_id`로 `GET /orders/{order_id}`를 호출한다.

```json
{"user_id":"u-101","store_id":"s-001","items":[{"menu_id":"m-1","qty":1,"price":6000}]}
```

| 확인할 값 | 다음 단계 |
|---|---|
| Deployment `READY 2/2`(파드 수 증가 후 `4/4`), `/readyz` `200`, 주문 생성 `201`·조회 `200/PAID` | 현재 파드 UID·재시작 횟수·시각을 기록하고 **5-B** |
| 새 파드 준비 지연·재시작 대기, **4-C** 조건 충족 | **4-C** 추가 조치 검토 |
| rollout 시간 초과·HTTP `503`·주문 실패·재시작 지속 | 복구 실패로 기록하고 **2** 재조사. 추가 조치는 별도 승인 |
| 조회 실패 | 복구 확인 불가로 기록하고 **3-C** |

### 5-B. 같은 부하에서 11분 관찰

장애 당시 요청 부하를 유지한다. 10분 재시작 알럿 조회 구간을 넘겨 확인하도록 11분간 **5-A** 조회·주문 요청과 **2-B** 메모리 조회를 반복하고 [알럿 상태](http://localhost:3000/alerting/list)를 확인한다.

| 확인할 값 | 조치·다음 단계 |
|---|---|
| 11분간 파드 UID·재시작 횟수 유지, 설정한 수만큼 Ready, 주문 정상, 메모리 지속 상승 없음, 알럿 해제 | 복구 시각·조치·조회 결과 기록 후 종료 |
| 재시작 증가·NotReady·주문 실패·메모리 지속 상승 | 복구 실패로 기록하고 **2** |
| 관찰 도중 파드 교체·부하 중단·조회 실패, 또는 알럿 해제만 확인 | 복구 확인 불가로 기록하고 **3-C** |
