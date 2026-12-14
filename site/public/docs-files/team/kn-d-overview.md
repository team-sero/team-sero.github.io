
## 본문 <!-- body -->

## 무엇을 하나

알럿이 오면 사람이 로그를 뒤지기 전에 에이전트가 먼저 조사한다. 이 영역은 사건을 묶고, 맞는 스킬을 고르고, 읽기 전용 도구로 근거를 모은다. 조치는 실행하지 않고 승인 대기 제안으로만 남긴다. 현재 raw 는 D-1(MCP 서버), D-2(스킬 선택), D-3(조사 실행)을 주로 다룬다. D-4~D-9 는 raw 에 별도 상세가 없다.

| 구성 요소 | 역할 | 저장소·식별자 |
|---|---|---|
| 공용 MCP 서버 | 읽기 전용 조회 도구 제공(D-1) | `k8s/server`, `grafana/mcp-grafana:2.0.2`, 경로 `/mcp` |
| 사건 장부 | 웹훅 알럿을 사건·구성원으로 묶는 B-10 전 스텁 | `IncidentBook`, `parse_webhook`, 테이블 `testbed_incidents` |
| 스킬 선택 | 활성 스킬 중 조건이 맞는 1개를 고름(D-2) | `select_skill`, `POST /select`, CLI `sero select` (⚠확인 필요) |
| context 어휘 | 스킬이 요구하는 조회 항목과 읽기 도구 연결 | `catalog/context.yaml`, `catalog/tools.yaml` |
| 조사 실행 | 실행기·오케스트레이터·조사 에이전트·MCP 게이트웨이(D-3) | `sero/executor`, `sero/agent`, `sero/testbed/gateway.py` (⚠확인 필요) |

## 흐름

사건이 만들어지면 곧바로 스킬 선택으로 이어진다. 선택 결과가 조사 경로를 정하고, 조사는 MCP 게이트웨이를 거쳐 읽기 도구만 부른다. 이렇게 나눈 이유는 임의 판단을 줄이고 조회 범위를 좁게 유지하려는 것이다.

1. Grafana 가 `POST /webhooks/grafana` 로 알럿 묶음을 보낸다. 앞 PR 이 B-10 수신 API 를 기다리지 않고 진행하기 위해서다.
2. `alerts[]` 를 하나씩 처리해 `IncidentBook` 이 사건·구성원(`fingerprint`)을 갱신한다. 묶음 최상위 `status` 는 사건 상태를 대표하지 못하기 때문이다.
3. `Incident.signal_input()` 이 알럿 이름·service·namespace 를 `select_skill` 에 넘긴다. D-2·D-3 이 사건 내부 구조에 묶이지 않게 하려는 것이다.
4. 활성 스킬을 단계별로 평가하고 구체성 점수가 가장 높은 1개를 고른다. 임의 선택을 피하기 위해서다.
5. `route` 로 경로를 정한다. `cache` 는 `skill.yaml` 빠른 경로, `agent` 는 `SKILL.md` 참고 조사다.
6. 실행기·에이전트가 MCP 서버의 조회 도구로 근거를 모으고 조치를 승인 대기 제안으로 남긴다. 쓰기 권한이 없어야 안전하기 때문이다. (⚠확인 필요)
7. 조사 중 `skill.selected` / `skill.no_match` 이벤트가 남는다. 나중에 선택 이유를 추적하기 위해서다.

| 경우 | 결과 | 이유 |
|---|---|---|
| 최고 점수 1개 | 선택, `skill.selected` | 결정론적 조건 매칭 |
| 최고 점수 동률 | `AMBIGUOUS`, `human_choice`(D-7) | 임의 선택 회피. 서비스가 `*` 인 동률 처리 근거는 약하다. (⚠확인 필요) |
| `context.required` 조회 불가 | `CONTEXT_UNAVAILABLE`, `provide_context` | 조회 못 하는 스킬은 조사에 실패한다 |
| 알럿·프로파일 불일치 | `NO_ALERT_MATCH`·`PROFILE_MISMATCH`, explore(D-4)+generate(C-8) | 맞는 스킬이 없으면 탐색·생성으로 넘긴다 |
| 활성은 불일치, draft·reviewed 만 일치 | `ONLY_DRAFT`, review(C-9) | 활성 아님 |
| 지식 오염(`stale_check`) | `STALE_KNOWLEDGE`, knowledge_review(F-4) | F-4 연결 자리, 기본은 없음 |
| `route=cache` 인데 스킬 없음 | `agent` 로 전환 | 스킬 없이 빠른 경로 불가 |

## 규칙·한도

선택은 조건 매칭이고 LLM 이 고르지 않는다. 조회는 읽기 전용이며 로그는 `baemin` 네임스페이스로 한정한다. 수치는 raw 값 그대로다.

### 스킬 선택

| 항목 | 값 | 이유·근거 |
|---|---|---|
| 후보 | `lifecycle.list_active()` 활성 스킬만 | 활성 포인터 기준 |
| 평가 순서 | alerts → services → profile → signals → context.required → stale_check | 처음 실패한 단계가 거절 사유 |
| 구체성 점수 | 알럿 1 + 서비스(정확 2/`*` 1) + 프로파일(명시 1) + signals 조건 수 | context 가중치 0 |
| 사유 우선순위 | `AMBIGUOUS` > `STALE_KNOWLEDGE` > `CONTEXT_UNAVAILABLE` > `ONLY_DRAFT` > `PROFILE_MISMATCH` > `NO_ALERT_MATCH` | 가장 멀리 간 단계 기준 |
| `needs_review` | 선택을 막지 않고 warnings 만 | 경고용 |
| `route` | `auto`(기본)·`cache`·`agent`, 그 외 `ValueError` | `auto` 는 스킬을 골랐으면 cache |
| CLI 종료 코드 | 선택 0 / 사유 코드 2 / 저장소·DB 오류 1 | `sero select` (⚠확인 필요) |

### 사건 장부

| 항목 | 값 | 이유·근거 |
|---|---|---|
| 사건 키 | (정규 alertname, service, namespace) | service 는 `service`→`container`→`app` 라벨 순 |
| 구성원 | `fingerprint`, 발생은 `fingerprint + startsAt` | 재발생은 `recurred` |
| 종결 | 구성원이 모두 resolved 일 때만 `closed` | 일부만 해제된 묶음 방지 |
| 앞선 발생의 resolved | 사건 `starts_at` 보다 이른 `startsAt` 이면 `ignored` | 알럿 순서와 무관하게 구성원을 같게 한다 |
| 알럿 본문 | `wrap_untrusted` 로 감싸 이벤트에 기록 | 외부 입력 |
| 웹훅 인증 | `SERO_WEBHOOK_TOKEN` 설정 시에만 Bearer 확인, 틀리면 401 | 미설정이면 인증 없이 받는다. 의도는 근거가 없다. (⚠확인 필요) |

### MCP 서버

| 항목 | 값 | 이유·근거 |
|---|---|---|
| 이미지 | `grafana/mcp-grafana:2.0.2`, replicas 1 | 공용 서버 `sero-k3s` |
| 쓰기 차단 | `--disable-write`, `--disable-api` | 에이전트가 쓰지 못하게 한다 |
| 도구 묶음 | `--enabled-tools=prometheus,loki,tempo,dashboard,annotations` | 범위 제한 |
| 로그 범위 | `--loki-enforced-matchers=namespace="baemin"` | baemin 로그만 허용 |
| 호스트 | `--allowed-hosts=<공용 서버 주소>` | DNS 리바인딩 방어 |
| 접근 | 443, IP 제한 없음, `Authorization: Bearer`(Secret `sero-mcp-access`), 없거나 틀리면 401 | 에이전트가 어디서든 붙게 한다. 팀 공용 토큰 하나다. (⚠확인 필요) |
| Grafana 토큰 | Secret `sero-mcp-grafana-token`, Viewer 서비스 계정 `sero-mcp` | MCP 서버만 보유 |
| 상태 확인 | `--healthz-address=:8081` 별도 포트 | 본 포트는 Host 검사로 kubelet 확인이 막힌다 |
| 인증서 | Traefik TLS-ALPN-01(443), `/data/acme.json` 볼륨 유지 | 80 은 IP 로 막혀 HTTP-01 불가, 같은 이름 주 5회 한도 |
| 리소스 | requests cpu 20m / memory 64Mi, limits memory 256Mi, probe readiness 10초·liveness 20초 | 산정 이유 없음. (⚠확인 필요) |
| `GRAFANA_ORG_ID` | `"1"` 명시 | 안 적으면 도구 호출마다 경고 로그 |

## 다른 영역과의 관계

| 영역 | 이어지는 계약(API·이벤트·설정·알럿) | 영향 |
|---|---|---|
| B-10 알럿 수신 | `POST /webhooks/grafana`, `IncidentBook.receive` 어댑터 교체 | 합의 전 스텁이라 사건 ID 형식 등이 바뀔 수 있다 |
| B-12 이벤트 저장 | `skill.selected`, `skill.no_match`, `incident.created` 등 | `testbed_incidents` 가 EventStore 와 같은 DB 를 쓸 수 있다 |
| C-8·C-9 런북·스킬 수명 | `lifecycle.list_active()`, next_steps `generate`(`POST /generate/runbook`)·review | 활성 스킬만 후보. 못 찾으면 생성으로 보낸다 |
| F-3·F-4 지식 그래프·오염 | `stale_check`, `stale_queue`, `alternative_to` | 연결 자리만 있고 기본은 없다 |
| 공용 서버·관측 스택 | Traefik `websecure`, Grafana `grafana.observability.svc.cluster.local:3000`, order-api Ingress `router.entrypoints: web` | MCP 입구는 443, order-api 입구는 80 으로 나뉜다. (⚠확인 필요) |
| 조치 승인 | 조치는 승인 대기 제안만 | 실행 모드 정책은 합의 대기 |

## 미합의·확인 필요

- 미합의: 사건 ID `INC-YYYYMMDD-NNN`, 사건 키, 구성원 규칙(P-1)은 B-10 담당과 합의 전 제안값이다. `catalog/context.yaml` 어휘도 v0 제안값이다.
- 미합의: 조치 실행 모드 3종(`suggest`·`approve`·`policy-auto`)과 노드 이벤트 저장 형식(B-12)은 합의 대기다. (⚠확인 필요)
- 어긋남: PR #44 본문은 `route: cache|agent` 라 하나 코드 기본값은 `auto` 다. 최근 spec(2026-10-28)을 따라 3값으로 썼다.
- 어긋남: PR #45(2026-10-27)는 MCP 조회 도구 5개라 하고, README(2026-11-03)는 26개를 기대값으로 적는다. 5는 `--enabled-tools` 묶음 수로 보이나 확인되지 않았다. (⚠확인 필요)
- `labels`·`annotations` 가 객체가 아닌 웹훅 본문은 500 을 낸다. 리뷰 지적은 미반영이다.
- `select_skill` 의 `profile` 인자와 사건 profile 이 다를 때 우선순위가 의도한 것인지 확인 필요.
- `k8s/server` 를 D 로 분류한 근거는 약하다(A-2 성격도 있음). `sero/testbed` 도 B-10 스텁 성격이라 분류가 애매하다. (⚠확인 필요)
- D-4~D-9(추가 조사, 원인 후보 제시, 조치안, 담당자 전달, 도구 등록 범위, LLM 연결 설정)는 raw 에 상세가 없다. PR #45 는 LLM 추출이 안 돼 메타데이터만 있다. (⚠확인 필요)
- `docs/decisions.md` 는 `catalog/context.yaml` 주석이 가리키나 어디 있는지 모른다.
- 접속 토큰 개인별 분리 계획, `mcp-grafana` cpu limit 이 없는 이유, 최종 도구 목록 관리처를 확인해야 한다.

## 확인 필요 <!-- questions -->

- PR #45(2026-10-27)의 'MCP 조회 도구 5개'와 README(2026-11-03)의 '도구 26개'가 어긋난다. 어느 쪽이 맞나?
- 최종 도구 목록은 어디서 관리하나? README 의 26개 기대값을 코드로 검증할 계획이 있나?
- 접속 토큰을 팀 공용 하나에서 개인별로 나눌 계획이 있나?
- `mcp-grafana` 컨테이너에 cpu limit 을 두지 않은 이유는 무엇인가?
- 사건 ID `INC-YYYYMMDD-NNN`, 사건 키, 구성원 규칙(P-1)을 B-10 담당과 합의했나? 합의하면 어디에 기록하나?
- labels·annotations 가 객체가 아닌 웹훅 본문의 500 오류를 후속 PR 에서 고칠 계획이 있나?
- `SERO_WEBHOOK_TOKEN` 미설정 시 인증 없이 받는 것이 의도인가?
- `route` 의 `auto` 를 포함한 3값이 정식 계약인가?
- D-4~D-9 의 구현·정책 raw 는 어디에 있나?
