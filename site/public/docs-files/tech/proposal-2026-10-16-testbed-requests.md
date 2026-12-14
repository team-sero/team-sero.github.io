# 테스트베드 MVP 연결 — 에이전트 쪽 요청과 규격

받는 사람: 김재걸 (sero-testbed, D-1·D-8·B-6·B-7·E-2·G-9·A-8)
작성: 조윤재, 2026-10-16
기준: 「에이전트 인터페이스」 규격 v1, 「MVP 시나리오」 (sero-testbed 6fb7a91, sero-order-api 5fa8eff, Grafana 13.2.3, mcp-grafana 2.0.2)
함께 볼 문서: [카드 변경안 v2](../proposal-2026-10-16-card-changes-v2/)

에이전트 쪽은 규격 v1 을 그대로 받는다. 알럿 이름, 웹훅, MCP 도구, 호출 규칙은 바꿔 달라고 하지 않는다. 이 문서는 MVP 단계마다 테스트베드에서 받아야 하는 값, 확인이 필요한 것, 고정해 달라는 것을 적는다. 예시 값은 모양을 보여 주려고 넣은 것이다.

## 0 한눈에

| 구분 | 내용 | 절 |
|---|---|---|
| 그대로 받는다 | 알럿 이름(`OrderApi*`), 웹훅 형식, fingerprint, MCP 도구 5개, 호출 규칙, 실패 형식 | 2, 4 |
| 고정해 달라 | 알럿 라벨 집합, 규칙별 refId 의미, `SERO_RULE` 문장 앞부분, 배포 어노테이션 형식 | 2.3, 4.3, 5.3 |
| 알려 달라 | 웹훅 수신 설정, RUN_STARTED_AT 의 출처, 수집 지표 목록, 요청량을 뺀 이유, 반복 실행 방법 | 2.1, 3, 5, 6 |
| 정해서 달라 | MVP 정답 기록 형식과 둘 곳 | 6 |
| MVP 뒤에 | K8s 이벤트 읽기, 요청량 지표, Alert 3·4, S01·S02·S28 | 7 |

## 1 MVP 단계별로 필요한 것

| 단계 | 목표 | 테스트베드에서 받을 것 | 에이전트 쪽이 만드는 것 |
|---|---|---|---|
| P0-a 연결 | 웹훅 → 사건 → 조회 → 진단 기록이 한 번 이어진다 | 웹훅 보낼 곳 설정(2.1), MCP 주소와 접속 토큰, RUN_STARTED_AT 전달(3), 지표 목록(5.1) | 웹훅 수신기, 사건 관리(파드별 fingerprint), MCP 게이트웨이, PromQL 레시피 |
| P0-b MVP | CPU 과부하·짧은 재시작 두 시나리오를 5번씩 돌려 정답과 비교한다 | 시나리오 실행·초기화 방법(6.2), 실행마다의 정답 기록(6.1) | 판정·조치 제안, 판정표 |
| P1 변형 | 부하 세기·길이, 파드가 어긋나게 넘는 경우에서도 같은 판단을 한다 | k6 프로파일의 조절값(6.3) | 변형 판정표 |

P0-a 가 끝나야 P0-b 를 돌릴 수 있다. 가장 먼저 필요한 것은 2.1, 3, 5.1 이다.

## 2 웹훅

### 2.1 보낼 곳

알럿 웹훅은 에이전트 쪽 수신기가 받는다. 사건 관리 카드(B-10)는 김성언 담당이고, 실제 구현이 나오기 전까지는 조윤재 쪽 스텁이 받는다. 받는 주소는 하나로 고정한다.

| 항목 | 값 |
|---|---|
| 연락처 종류 | Grafana Alerting webhook |
| 주소 | `http://<에이전트 주소>/webhooks/grafana` (주소는 연결할 때 알려 준다) |
| 방식 | `POST`, 본문은 Grafana 기본 웹훅 JSON 그대로 |
| 인증 | 헤더 `Authorization: Bearer <웹훅 토큰>`. Grafana webhook 연락처의 Authorization Header 칸에 넣는다. 토큰은 따로 전달한다 |
| 알림 정책 | 지금 그대로 둔다. group_by `grafana_folder, alertname`, group wait 10초, group interval 1분 |
| 해제 알림 | 보낸다(send resolved). 사건을 닫을 때 쓴다 |

알려 달라: 테스트베드 Grafana 에서 에이전트 주소로 나가는 길이 열려 있는지. 열려 있지 않으면 어느 쪽에 수신기를 둘지 정해야 한다.

### 2.2 에이전트가 읽는 값

`alerts[]` 를 하나씩 읽는다. 최상위 `status` 와 `commonLabels` 는 쓰지 않는다. 묶음에 떠 있는 알럿이 하나라도 있으면 최상위가 firing 이라서다.

| 웹훅 필드 (`alerts[]` 안) | 에이전트 쪽 쓰임 |
|---|---|
| `labels.alertname` | 스킬 선택. 어휘집 별칭으로 정규 이름에 잇는다 (`OrderApiPodRestarting` → `SeroPodRestartLoop`, `OrderApiCpuHigh` → `SeroContainerCpuHigh`) |
| `labels.namespace`, `labels.container` | 사건 키. `service` 라벨이 없으면 `container` 를 서비스로 본다 |
| `labels.pod` | 사건 구성원 표시, 조회 대상 |
| `fingerprint`, `startsAt` | 사건 구성원 키. 한 번의 발생 = fingerprint + startsAt |
| `status`, `endsAt` | 구성원 해제. 구성원이 **모두** resolved 일 때 사건을 닫는다 |
| `values` | 근거로 저장한다. 뜻은 2.3 의 refId 표로 읽는다 |
| `annotations.summary`, `panelURL` | 보고서에 그대로 싣는다(비신뢰 입력으로 감싼다) |

사건 단위는 이렇게 묶는다. CPU 과부하에서 파드 2개가 1분 어긋나게 떠도 사건 하나다.

```json
{
  "incident_key": ["SeroContainerCpuHigh", "order-api", "baemin"],
  "members": {
    "<fingerprint 1>": {"pod": "order-api-7c9d6b8f4-m2x7q", "status": "firing", "startsAt": "2026-10-20T12:02:00Z"},
    "<fingerprint 2>": {"pod": "order-api-7c9d6b8f4-x4k2p", "status": "resolved", "startsAt": "2026-10-20T12:03:00Z", "endsAt": "2026-10-20T12:05:40Z"}
  },
  "status": "firing"
}
```

### 2.3 고정해 달라

| 항목 | 고정할 것 | 이유 |
|---|---|---|
| 라벨 집합 | 규칙 질의가 `namespace, pod, container` 를 남긴다 | `pod` 가 빠지면 fingerprint 가 서비스 하나로 합쳐져 파드별 해제를 못 가린다 |
| refId 의미 | 규칙마다 아래 표처럼 고정한다. 바꾸면 알려 달라 | `values` 의 키가 refId 라서, 뜻이 바뀌면 근거를 잘못 읽는다 |
| 알럿 이름 | 바꾸거나 새로 만들면 만들기 전에 알려 달라 | 어휘집에 별칭을 추가해야 스킬이 선택된다. 새 알럿도 `OrderApi<증상>` 꼴이면 된다 |

refId 표 (지금 MVP 문서 기준, 맞는지 확인해 달라):

```yaml
OrderApiPodRestarting:
  B: restarts_10m        # 10분 동안 늘어난 재시작 수 (increase, 소수)
  C: condition           # B > 1.5 이면 1
OrderApiCpuHigh:
  B: cpu_usage_ratio     # 파드별 CPU 사용량 / CPU limit
  C: condition           # B > 0.8 이면 1
```

### 2.4 선택 라벨 (없어도 된다)

`severity` 와 `runbook_url` 은 필수가 아니다. 없으면 에이전트 쪽은 `severity=warning`, 런북 주소 없음으로 처리하고, 스킬 선택에는 영향이 없다. 넣어 준다면 이 모양이면 된다.

```yaml
labels:
  severity: warning                 # warning | critical
annotations:
  runbook_url: https://github.com/team-sero/sero-agent/blob/main/catalog/runbooks/rb.pod-restart.md      # OrderApiPodRestarting
  # OrderApiCpuHigh 는 .../catalog/runbooks/rb.resource-usage.md
```

런북은 증상에서 원인을 가르는 일반 절차라서 정답이 새지 않는다. 주소는 main 에 병합된 뒤 쓴다.

## 3 실행 문맥 (RUN_STARTED_AT, incident_id, run_id)

만드는 쪽은 합의한 대로 둔다. 에이전트 안에서는 이렇게 쓴다.

- 오케스트레이터가 세 값을 받아 실행 문맥으로 갖는다. 조사 에이전트가 직접 들고 다니지 않는다.
- 도구 게이트웨이가 모든 MCP 호출의 `_meta` 에 `sero/incident_id`, `sero/run_id` 를 붙인다.
- 게이트웨이가 시작 시각이 RUN_STARTED_AT 보다 앞인 질의를 서버로 보내기 전에 막는다.
- 조사 에이전트에게는 "조회 가능 시작 시각"만 읽기 전용으로 보여 준다.

에이전트가 받는 모양 (예시):

```json
{"run_started_at": "2026-10-20T11:40:00Z", "run_id": "run-0007", "incident_id": "INC-20261020-001"}
```

알려 달라:

1. MCP 서버가 검사에 쓰는 RUN_STARTED_AT 과 에이전트가 받는 값이 **같은 출처**인지. 다르면 에이전트 쪽 사전 검사는 통과했는데 서버가 `SERO_RULE start` 를 내는 일이 생긴다.
2. RUN_STARTED_AT 이 바뀌는 때. 시나리오를 다시 시작할 때마다 바뀌는지, 초기화(reset) 때 바뀌는지.

## 4 MCP 호출

### 4.1 에이전트 쪽이 지키는 것

| 규칙 | 에이전트 쪽 처리 |
|---|---|
| 도구 5개만 | 게이트웨이가 목록 밖 도구를 서버에 보내지 않는다 |
| 시각 | RFC3339 UTC 절대 시각만 보낸다. 상대 시각(now-1h)은 쓰지 않는다 |
| 시작 하한 | 조회 구간 = `[max(RUN_STARTED_AT + 구간 함수 길이, startsAt − 10분), 지금]` |
| 구간·step | 3시간이 넘으면 나눠 부르고, step 은 15초 이상 |
| namespace | 컨테이너 지표 선택자에 `namespace="baemin"` 을 항상 넣는다 |
| 시간 제한 | 30초에 끊는다 |
| 결과 | 지표 값 문자열을 숫자로, 시각 단위(초, 나노초 문자열, 밀리초)를 RFC3339 로 바꿔 기록한다 |

### 4.2 MVP 에서 부르는 호출 (예시)

CPU 과부하. 알럿 startsAt 12:02, RUN_STARTED_AT 11:40 이면 시작은 `max(11:41, 11:52)` = 11:52 다.

```json
{"name": "query_prometheus",
 "arguments": {"datasourceUid": "mimir", "queryType": "range",
   "expr": "sum by (namespace, pod, container) (rate(container_cpu_usage_seconds_total{namespace=\"baemin\", container=\"order-api\"}[1m])) / sum by (namespace, pod, container) (kube_pod_container_resource_limits{namespace=\"baemin\", container=\"order-api\", resource=\"cpu\"})",
   "startTime": "2026-10-20T11:52:00Z", "endTime": "2026-10-20T12:03:00Z", "stepSeconds": 15},
 "_meta": {"sero/incident_id": "INC-20261020-001", "sero/run_id": "run-0007"}}
```

에이전트 쪽이 MVP 에서 부르는 질의 목록이다. 모두 「MVP 시나리오」 4절과 「에이전트 인터페이스」 2절의 질의를 그대로 쓴다.

| 확인할 것 | 도구 | 쓰는 런북 |
|---|---|---|
| CPU 사용률(limit 대비) | `query_prometheus` range | C-2 |
| 10분 재시작 수 | `query_prometheus` range | C-1 |
| 마지막 종료 사유 | `query_prometheus` instant | C-1 |
| 메모리 사용률(limit 대비) | `query_prometheus` range | C-1, C-2 |
| 스로틀링 비율 | `query_prometheus` range | C-2 (보조 근거) |
| 직전 배포 | `get_annotations` tags `["deploy"]` | C-1, C-2 |
| 오류 로그 | `query_loki_logs` `{namespace="baemin", container="order-api", level="error"}` | C-1 |
| 파드 목록 | `list_prometheus_label_values` labelName `pod` | 공통 |

### 4.3 고정해 달라, 알려 달라

- 고정: 규칙 위반 문장의 앞부분 `SERO_RULE <namespace|start|range|tool>`. 에이전트 쪽은 이 앞부분으로 오류를 나눈다. `rule_violation` 이면 다시 시도하지 않고 질의를 고친다. 문장을 바꾸면 알려 달라.
- 알려 달라: 동시 호출 한도. MVP 는 호출을 하나씩 보내지만, 이후에는 조사 에이전트 3개가 동시에 부른다. 서버나 Grafana 쪽에 동시 호출이나 초당 호출 제한이 있는지.

에이전트 쪽 오류 분류 (참고):

| 받는 값 | 에이전트 쪽 분류 | 처리 |
|---|---|---|
| `data: []` + hints | 빈 결과(오류 아님) | 근거 "값 없음"으로 기록 |
| `isError` + `SERO_RULE …` | `rule_violation` | 다시 시도하지 않고 질의를 고친다 |
| `isError` + 그 밖의 문장 | `invalid` | 질의를 고친다 |
| JSON-RPC -32602 | `invalid` (도구 없음) | 게이트웨이 설정 오류로 기록 |
| 30초 넘김 | `timeout` | 한 번 다시 부르고, 또 넘으면 미확인 |
| HTTP 401 | 연결 오류 | 실행을 멈춘다 |

## 5 조회 데이터 확인

### 5.1 수집 지표 목록 (P0-a 전에 필요)

`query_prometheus` 는 `namespace="baemin"` 만 지키면 어떤 PromQL 이든 받으므로, 막힌 것은 도구가 아니라 데이터다. Mimir 에 들어 있는 지표 이름 목록을 받고 싶다. 특히 아래 지표가 있는지 알려 달라. kube-state-metrics 를 전부 수집하면 대부분 있다.

| 지표 | 확인 질의 예 | 쓰는 곳 | 없으면 |
|---|---|---|---|
| `kube_pod_container_status_waiting_reason` | `kube_pod_container_status_waiting_reason{namespace="baemin", container="order-api"} == 1` | C-1 설정 오류 분기(CreateContainerConfigError) | 분기를 MVP 뒤로 미룬다 |
| `kube_pod_container_status_last_terminated_exitcode` | `kube_pod_container_status_last_terminated_exitcode{namespace="baemin", container="order-api"}` | C-1 종료 원인 구분(앱 오류 1, SIGTERM 143) | 종료 사유만으로 판단한다 |
| `kube_deployment_spec_replicas`, `kube_deployment_status_replicas_available` | `kube_deployment_spec_replicas{namespace="baemin", deployment="order-api"}` | C-2 레플리카 증가 제안값 계산 | 파드 수(`count by (pod)`)로 센다 |
| `kube_pod_container_resource_requests` | `kube_pod_container_resource_requests{namespace="baemin", container="order-api"}` | C-2 limit 상향 제안에 request 같이 쓰기 | limit 만 제안한다 |

### 5.2 요청량

MVP 문서에 "요청량, 지연, 배포 이력은 조회 값에 없다"고 되어 있다. 알려 달라:

1. MVP 범위를 좁히려고 일부러 뺀 것인지, 수집이 안 되는 것인지.
2. 수집된다면 지표 이름. 예: OTel 계측의 `http_server_request_duration_seconds_count`, Tempo span metrics 의 `traces_span_metrics_calls_total`.

요청량 없이도 MVP 는 할 수 있다. 에이전트 쪽은 레플리카 제안값을 사용률로 계산한다: `ceil(현재 레플리카 × max(CPU 사용률, 메모리 사용률) ÷ 목표 사용률)`, 상한은 E-2 의 4. 요청량이 생기면 요청 증가 비율 식으로 바꾼다. 이 식과 상한은 E-2(조치 등록)와 맞춰야 하니 의견을 달라.

### 5.3 배포 어노테이션

에이전트는 "직전 배포가 있었나"를 `get_annotations` 로만 본다. 고정해 달라:

- `tags` 에 `deploy` 와 서비스 이름(`order-api`)을 넣는다.
- `text` 에 버전이 들어간다. 지금 예시 "order-api 1.5.0 배포" 꼴이면 된다.

버전을 태그로도 넣어 주면(예: `version:1.5.0`) 문장을 해석하지 않아도 된다. 금지어 규칙(oom, leak, inject …)은 이 태그에도 적용된다.

## 6 평가와 반복 실행 (G-9, TB-5)

### 6.1 정답 기록

에이전트 쪽 판정기(G-8)는 실행이 끝난 뒤 정답 기록과 에이전트 출력을 비교한다. 정답 기록은 에이전트가 읽을 수 없는 곳(정답 은닉 원칙 1)에 두고, 판정기만 실행 뒤에 읽는다. 실행마다 한 건씩, 이 모양을 제안한다.

```yaml
run_id: run-0007                     # 3절과 같은 값
scenario: mvp-cpu-overload           # 에이전트에게는 보이지 않는다
run_started_at: 2026-10-20T11:40:00Z
injection: {start: 2026-10-20T12:00:00Z, end: 2026-10-20T12:05:00Z}
expected:
  alerts: [OrderApiCpuHigh]
  judgment: capacity_shortage        # MVP 5절 '판단'
  actions_ok:                        # 정답 조치 (하나라도 맞으면 정답)
    - {action: scale_replicas, max_replicas: 4}
    - {action: raise_cpu_limit}
    - {action: none, when: already_resolved, note: 확인 후 용량 검토}
  actions_wrong: [rollback, restart_pod, raise_memory_limit]
  closure: remediated_or_proposed
---
run_id: run-0008
scenario: mvp-short-restart
expected:
  alerts: [OrderApiPodRestarting]
  judgment: transient_self_recovered
  actions_ok: [{action: none}]
  actions_wrong: [rollback, raise_memory_limit, scale_replicas]
  closure: no_action                 # resolved 가 오면 닫는다
```

정해서 달라: 정답 기록을 둘 곳(별도 비공개 저장소 또는 파일)과 필드 이름. 위 모양이 G-9 정답 관리와 다르면 G-9 쪽에 맞추겠다. 조치 이름은 E-2 조치 목록의 이름을 쓴다.

### 6.2 반복 실행

시나리오마다 5번을 제안한다. 알려 달라:

- 시나리오 한 번을 시작하는 명령과 초기화(make reset) 명령, 한 번에 걸리는 시간.
- 초기화가 끝났음을 알 수 있는 신호. 예: 모든 알럿 Normal, 파드 2개 Ready.

### 6.3 변형 (P1)

알려 달라: k6 프로파일에서 바꿀 수 있는 값. 부하 세기, 지속 시간, 파드별로 어긋나게 넘게 하는 방법이 있는지. 없으면 지금 시나리오로 P0-b 까지만 한다.

## 7 MVP 뒤에 (지금 하지 않아도 된다)

| 요청 | 이유 | 단계 |
|---|---|---|
| K8s 이벤트 읽기 도구 (baemin, get/list) | CreateContainerConfigError, liveness 실패, 이미지 pull 실패는 지표만으로 가리기 어렵다 (S19·S20·S24) | P3 |
| 요청량 지표 (5.2) | 부하 비례 조치량 계산 | P3 |
| Alert 3(5xx)·Alert 4(배포 실패) | C-3·C-4 런북을 테스트베드에서 시험 | P3 |
| S01·S02·S28 | 같은 알럿, 다른 원인. 두 원인이 섞인 고난도 | P3 |

발화 중 알럿 목록 조회는 요청하지 않는다. 에이전트 쪽이 웹훅으로 받은 사건 구성원 상태로 계산한다.

## 8 에이전트 쪽이 바꾸는 것 (참고)

테스트베드 규격에 맞추려고 에이전트 쪽에서 고치는 것이다. 테스트베드에서 할 일은 없다.

- 알럿 이름: 어휘집에 별칭 2개, CPU 사용률용 정규 이름 `SeroContainerCpuHigh` 추가
- 서비스와 네임스페이스: OTel Demo 계열 → `order-api` / `baemin`
- 조회 도구: 직접 정의했던 읽기 도구 24개를 PromQL 레시피로 바꾸고, 도구 5개로 부른다. v1 에서 만들 수 없는 것(K8s·ArgoCD·Tempo 등)은 "조회 불가 = 미확인"으로 둔다
- 시간 인자: "최근 N분" → 절대 구간. 실행 이전을 보는 장기 기준선은 쓰지 않는다
- 사건 관리: Grafana fingerprint 를 사건 구성원으로 보관하고, 모두 해제될 때만 닫는다
- 판단: 짧은 재시작에서 조치하지 않는 분기, CPU 사용률 기반 용량 부족 분기 추가

## 9 답이 필요한 질문 (요약)

1. 테스트베드 Grafana 에서 에이전트 수신 주소로 웹훅을 보낼 수 있는가 (2.1)
2. 2.3 의 refId 표가 맞는가, 고정할 수 있는가
3. MCP 서버의 RUN_STARTED_AT 과 에이전트가 받는 값이 같은 출처인가, 언제 바뀌는가 (3)
4. 동시 호출·초당 호출 제한이 있는가 (4.3)
5. Mimir 지표 이름 목록, 5.1 의 지표 4종이 있는가
6. 요청량을 MVP 에서 일부러 뺀 것인가, 수집되면 지표 이름은 (5.2)
7. 레플리카 제안값 식과 상한(E-2)에 대한 의견 (5.2)
8. 배포 어노테이션 태그 고정, `version:` 태그를 넣을 수 있는가 (5.3)
9. 정답 기록을 둘 곳과 형식 (6.1)
10. 시나리오 시작·초기화 명령, 걸리는 시간, 초기화 완료 신호 (6.2)
11. k6 프로파일 조절값 (6.3)
