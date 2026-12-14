
## 본문 <!-- body -->

## 무엇을 하나

조사 에이전트가 장애 원인을 찾으려면 지표·로그·이벤트·트레이스와 알럿이 한곳에서 읽혀야 한다. 이 영역은 Mimir·Loki·Tempo·Grafana 를 `observability` 네임스페이스에 올리고 `k8s-monitoring` 차트(4.5.3)로 데이터를 모은다. 공용 서버에서는 `mcp-grafana` 가 읽기 전용 조회 창구가 되고, `alert-inbox` 가 알럿 웹훅을 받아 쌓는다. 에이전트는 이 두 입구로만 데이터를 본다.

| 구성 요소 | 역할 | 저장소·식별자 |
|---|---|---|
| Mimir | 지표 저장(모놀리식 StatefulSet) | `k8s/observability/mimir.yaml`, uid `mimir` |
| Loki | baemin 파드 로그·K8s 이벤트 저장 | `k8s/observability/loki.yaml`, uid `loki` |
| Tempo | OTLP 트레이스 수신·저장 | `k8s/observability/tempo.yaml`, uid `tempo` |
| Grafana | 데이터 소스·대시보드·알럿 규칙 | `grafana.yaml`, 대시보드 `sero-order-api` |
| k8s-monitoring 차트 | 지표·로그·이벤트 수집(Alloy `alloy-metrics`) | `k8s-monitoring-values.yaml` |
| `mcp-grafana` | 에이전트용 MCP 조회 서버(읽기 전용) | `k8s/server/mcp-grafana.yaml`, `/mcp` |
| `alert-inbox` | 웹훅 수신·SQLite 보관·`/alerts` 제공 | `k8s/server/alert-inbox/`, 테이블 `webhooks` |
| `alert-receiver` | 로컬용 임시 웹훅 수신기 | `k8s/tools/alert-receiver` |
| 알럿 규칙 | `OrderApiCpuHigh`, `OrderApiPodRestarting` | `k8s/tools/alert-rules/order-api.json`, `k8s/server/files/grafana-alerting.yaml` |

## 흐름

수집은 파드에서 저장소로, 알럿은 Grafana 에서 보관함으로 흐른다. 에이전트는 저장소 쪽은 MCP 로, 알럿 쪽은 HTTPS 로 가져간다. 두 경로를 나눈 이유는 Grafana 를 밖으로 열지 않고도 어디서든 알럿을 받게 하려는 것이다.

1. Alloy(`alloy-metrics`)가 15초 주기로 지표, baemin 로그, 이벤트를 모은다. 주기가 짧아야 OOM 직전 상승이 점으로 남는다.
2. 지표는 Mimir, 로그·이벤트는 Loki 로만 보낸다. 저장소를 역할별로 고정해 조회 위치를 단순하게 한다.
3. Tempo 는 OTLP 4317(gRPC), 4318(HTTP)로 트레이스를 받는다. 보내는 서비스는 아직 없다.
4. Grafana 규칙이 20초 간격으로 조건을 평가하고 연락처 `sero-webhook` 으로 웹훅을 보낸다. 증상 이름만 내보내려는 것이다.
5. `alert-inbox` 가 `POST /webhooks/grafana` 를 받아 번호를 붙여 SQLite 에 저장한다. 에이전트가 늦게 와도 놓치지 않게 한다.
6. 에이전트가 `GET /alerts?after=<번호>&wait=<초>` 로 가져가 `last` 를 다음 `after` 로 쓴다. 중복은 가져가는 쪽이 `fingerprint`·`startsAt` 으로 거른다.
7. 에이전트가 `https://<공용 서버 주소>/mcp` 로 Mimir·Loki·Tempo 를 조회한다. 알럿 이후 근거 수집용이다.

| 경우 | 결과 | 이유 |
|---|---|---|
| `/alerts` 토큰 없음·틀림 | 401 | Bearer 필수 |
| `ALERTS_TOKEN` 비어 있음 | `alert-inbox` 기동 안 함 | 인증 없는 공개 방지 |
| 웹훅 본문 1MiB 초과 | 413 | 크기 제한 |
| 웹훅 본문이 JSON 객체 아님·길이 이상 | 400 | 입력 검증 |
| `check-alerts.py --follow` 중 401 | 종료 | 토큰 문제는 재시도로 안 풀림 |
| `--follow` 중 그 외 비200·연결 끊김 | 5초 뒤 같은 `after` 로 재시도 | 보관함 재기동 중 404·502 가능 |

## 규칙·한도

수치는 대부분 한 대의 작은 서버와 PC 에서 돌리는 전제에서 정해졌다. 보관 기간은 세 저장소가 7일로 같다. 아래 표에서 근거가 약한 값은 표시했다.

### 저장소

| 항목 | 값 | 이유·근거 |
|---|---|---|
| Mimir 보관 | `compactor_blocks_retention_period: 7d` | 카드 B-0 |
| Loki 보관 | `retention_period: 168h`, `compactor.retention_enabled: true` | 켜지 않으면 지우지 않음 |
| Loki 스키마 | `tsdb`/`v13`, from `2026-10-01` | 변경 시 새 날짜 줄 추가 |
| Loki 테넌트 | `auth_enabled: false` | 단독 테스트 환경. 켜면 `X-Scope-OrgID` 필요 |
| Tempo 보관 | `block_retention: 168h` | Mimir·Loki 와 동일 |
| Tempo 수신 | `0.0.0.0:4317`, `0.0.0.0:4318` | 주소를 안 적으면 localhost 만 받음(⚠확인 필요) |
| Tempo 종료 대기 | `terminationGracePeriodSeconds: 60` | 압축·삭제 작업 마무리용이라는 주석 설명(⚠확인 필요) |
| Tempo 검색 | `/api/search` 는 최근 30초 트레이스 제외 | README 문장만 근거(⚠확인 필요) |
| 볼륨 | Mimir·Loki·Tempo 각 2Gi | 용량 산정 근거 없음(⚠확인 필요) |
| 수집 주기 | `global.scrapeInterval: 15s` | 기본 60초면 OOM 직전 점이 부족 |
| Alloy 메모리 | limit 1Gi | 512Mi 한도에서 490Mi 사용(10/27 측정) |
| 지표 제외 | `pg-external`, `chaos-mesh` | 조회 권한이 네임스페이스로 안 막혀 수집에서 뺌 |
| 로그·이벤트 | `namespaces: [baemin]` 만 | 같은 이유 |
| 종료 코드 지표 | `kube_pod_container_status_last_terminated_exitcode` | 137·143·1 로 재시작 원인 구분 |

### 알럿 규칙

| 항목 | 값 | 이유·근거 |
|---|---|---|
| 평가 간격 | 그룹 `order-api`, 20초 | 규칙 파일 |
| `OrderApiCpuHigh` | CPU/limit 0.8 초과, `for: 1m`, 패널 6 | 로컬 JSON 과 같다는 주석뿐(⚠확인 필요) |
| `OrderApiPodRestarting` | 10분 증가량 1.5 초과, `for: 1m`, 패널 4 | 같음(⚠확인 필요) |
| 알림 묶음 | `group_wait 10s`, `group_interval 1m` | 연락처 설정 |
| 규칙 잠금 | 서버는 파일 provisioning, 화면·API 수정 불가 | 재현 가능한 배포 |
| 동기화 | `order-api.json` 과 `grafana-alerting.yaml` 은 수동으로 맞춤 | 자동 확인 수단 없음(⚠확인 필요) |

### `alert-inbox`

| 항목 | 값 | 이유·근거 |
|---|---|---|
| 보관 | `KEEP_DAYS` 기본 7일 | 근거 설명 없음(⚠확인 필요) |
| `limit` | 기본 50, 1~200 | 코드 상수(⚠확인 필요) |
| `wait` | 기본 0, 최대 30초 | 코드 상수(⚠확인 필요) |
| 본문 크기 | 1바이트~1MiB | 입력 검증 |
| 번호 | 지운 뒤에도 재사용 안 함 | `after` 가 안정적 |
| 중복 | 거르지 않음 | 소비자가 걸러냄 |
| 배포 | replicas 1, `Recreate` | SQLite 를 두 파드가 같이 열지 않게 |
| 저장·이미지 | PVC `alert-inbox-data` 1Gi, `python:3.13-slim` | 선택 이유 없음(⚠확인 필요) |
| 토큰 | Secret `sero-mcp-access` 공용 | 팀 토큰 하나로 유지 |
| 외부 노출 | 443 `/alerts` Prefix 만, `/webhooks/grafana` 는 닫음 | 수신은 클러스터 내부 Grafana 만 사용 |

### `mcp-grafana`

| 항목 | 값 | 이유·근거 |
|---|---|---|
| 이미지 | `grafana/mcp-grafana:2.0.2`, 전송 `streamable-http` | 서버 구성 |
| 도구 | `--enabled-tools=prometheus,loki,tempo,dashboard,annotations`, `--disable-write` | 읽기 전용, 범위 제한 |
| 로그 제한 | `--loki-enforced-matchers=namespace="baemin"` | pg-external 로그 차단 |
| 접근 | `/mcp` Exact, Bearer, 없거나 틀리면 401 | IP 제한 없이 토큰으로 보호 |
| 호스트 검사 | `--allowed-hosts=<공용 서버 주소>` | DNS 리바인딩 방어 |

## 다른 영역과의 관계

이 영역은 시나리오를 만드는 테스트 대상 서비스와 조사 에이전트 사이에 있다. 서비스는 신호를 만들고 이 영역은 그것을 저장·전달한다. 에이전트는 읽기만 한다.

| 영역 | 이어지는 계약(API·이벤트·설정·알럿) | 영향 |
|---|---|---|
| 조사 에이전트(`sero-agent`) | MCP `/mcp`, `GET /alerts`, `GET /alerts/latest` | 알럿 수신과 근거 조회의 유일한 입구. PR 45 가 조회 도구를 호출함(⚠확인 필요) |
| order-api(`k8s/base`) | 지표, `level` 로그 라벨, 알럿 규칙 | 규칙 이름·요약은 웹훅으로 그대로 나가 증상만 적음 |
| 부하·시나리오(`k6/orders.js`) | 규칙이 늘 켜져 있음 | 공용 서버는 시나리오를 한 번에 하나만 실행 |
| 서버 Traefik(`traefik-config.yaml`) | 443, `letsencrypt` 인증서 | `/mcp`·`/alerts` 외부 노출. `acme.json` 볼륨은 지우지 않음 |
| 저장 형식(B-12) | 이벤트·OTel 스팬(`sero/executor/tracing.py`) | 사건별 저장 형식 합의 대기(⚠확인 필요) |
| 데이터 소스 uid | `mimir`, `loki`, `tempo` | uid 를 바꾸면 에이전트 조회가 모두 실패 |

## 미합의·확인 필요

- Grafana 알럿 파일과 로컬 `order-api.json` 이 같은지 자동으로 확인하는 방법이 없다. 지금은 수동 동기화다.
- 보관함 7일 보관, `limit`/`wait` 최대값, PVC 1Gi 의 근거가 없다.
- 「60 에이전트 인터페이스」 2절 응답 모양과 `inbox.py` 구현이 일치하는지 확인되지 않았다.
- `OrderApiPodRestarting` 임계값 1.5 와 대시보드 패널 4 임계 색상(1, 2)이 의도된 차이인지 모른다.
- 임시 `alert-receiver` 는 B-10 이 생기면 지운다고 했는데, `alert-inbox` 가 생긴 지금도 `k8s/tools` 에 남아 있다. 제거 시점이 불명확하다.
- Tempo 3.1.1 에서 `backend_worker`·`backend_scheduler_addr` 키가 맞는지 기동으로 확인되지 않았다. order-api 계측이 '5단계'라고만 적혀 어느 카드인지 모른다. Tempo 의 B-5 해당 여부도 추정이다.
- 에이전트 쪽 접속 값(uid `tempo`, `http://tempo.observability.svc.cluster.local:3200`)과 uid `loki` 설정이 맞는지 확인되지 않았다.
- Alloy 1Gi 가 장시간 부하에서 충분한지, order-api `level` 값이 info·warning·error 외에 있는지 모른다.
- 주석의 `V2-T13` 이 어느 카드인지 설명이 없다(⚠확인 필요).
- 도구 개수: `mcp-grafana` 활성 묶음은 5개(`prometheus,loki,tempo,dashboard,annotations`)이고 PR 45 는 '조회 도구 5개'라 적었다. `check-mcp.py` 기대값은 도구 26개라 서로 어긋난다(⚠확인 필요).
- Grafana 플러그인은 최신 spec 에 prometheus·loki·tempo 만 남기는데, 이전 질문은 `grafana-postgresql-datasource` 를 다뤘다. 최신 spec 기준으로 쓰며 이전 질문은 해소 여부가 불명확하다.
- 미합의(proposed): 저장소 변경은 PR 경유 권장. 지금 `sero-testbed` 는 직접 커밋이라 결정 배경이 커밋 메시지뿐이다.
- 알럿 규칙·웹훅을 수동 절차로 넣는 로컬 구성을 자동화할 계획이 있는지, `k8s/local` 에 `alert-receiver` 가 빠진 것이 의도인지 확인되지 않았다.

## 확인 필요 <!-- questions -->

- Grafana 알럿 파일과 로컬 order-api.json 이 같은지 자동으로 확인하는 방법이 있는가?
- 보관함의 7일 보관과 limit/wait 최대값, PVC 1Gi 를 정한 근거는 무엇인가?
- 「60 에이전트 인터페이스」 2절의 응답 모양과 inbox.py 구현이 일치하는가?
- OrderApiPodRestarting 임계값 1.5 와 패널 4 임계 색상 1, 2 의 차이는 의도된 것인가?
- alert-inbox 가 생겼는데 임시 alert-receiver 는 언제 지우는가?
- mcp-grafana 활성 도구 묶음 5개, PR 45 의 '조회 도구 5개', check-mcp.py 기대 도구 26개는 어떻게 대응되는가?
- Tempo 3.1.1 에서 backend_worker 와 backend_scheduler_addr 키가 맞는가? order-api 계측 '5단계'는 어느 카드인가?
- 에이전트 쪽 설정이 uid loki, uid tempo 와 URL 에 맞게 확정됐는가?
- 주석의 V2-T13 은 어느 카드인가?
- 저장소 변경은 PR 경유 권장(proposed) 은 합의되는가?
