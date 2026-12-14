# S.E.R.O 장애 재현 카탈로그

2026-10-08, 재걸 (원본: Claude Docs (비공개 작업 문서))

## 가. 한눈에 보기

지금 환경에서 만들 수 있는 장애는 28가지이고, 모두 공개 벤치마크(AIOpsLab, ITBench, SREGym, RCAEval)나 공식 문서, 실제 장애 보고서에 같은 유형이 있다. 가장 먼저 할 일은 MVP인 Alert 1의 원인을 원인 A, B 말고 네 개 더 만드는 것(S12, S19, S23, S26)이다.

| ID | 장애 | 알럿 | 만드는 법 | 순위 |
| --- | --- | --- | --- | --- |
| S01 | 피크 용량 부족 (원인 A) | Alert 1 | 빠듯한 limit 그대로 k6 피크 | 1 |
| S02 | 누수 버전 배포 (원인 B) | Alert 1 | 캐시 상한이 빠진 v2 배포 | 1 |
| S03 | 무거운 요청 하나 | Alert 1 | 페이지 나눔 없는 조회 API로 큰 가게 조회 | 2 |
| S04 | 피크로 CPU 스로틀링 | Alert 2 | CPU limit 그대로 피크 부하 | 2 |
| S05 | 비효율 코드 배포 | Alert 2 | 백트래킹 정규식이 든 버전 배포 | 2 |
| S06 | 이웃 작업의 CPU 경합 | 없음 (지연만) | 다른 네임스페이스에 CPU 부하 파드 | 3 |
| S07 | 이벤트 루프 막힘 | Alert 1 | async 함수 안에서 동기 결제 호출 | 2 |
| S08 | DB 연결 고갈 | Alert 3 | 배치 파드가 DB 연결 95개 점유 | 3 |
| S09 | 파일 수 한도 | Alert 3 | ulimit을 낮춘 이미지 배포 | 3 |
| S10 | DB 디스크 가득 | Alert 3 | DB 볼륨 쓰기에 ENOSPC 주입 | 3 |
| S11 | 결제사 5xx | Alert 3 | payment-mock 오류율 설정 | 2 |
| S12 | 결제사 지연 | Alert 1 | payment-mock 지연 설정 | 1 |
| S13 | 결제사 연결 불가 | Alert 3 | payment-mock을 0대로 | 2 |
| S14 | DB 중단 | Alert 3 | Postgres 레플리카 0 | 2 |
| S15 | DB 락 경합 | Alert 3 | 긴 트랜잭션이 주문 테이블 잠금 | 2 |
| S16 | DNS 실패 | Alert 3 | 결제사 도메인에 DNS 오류 주입 | 3 |
| S17 | DB 구간 네트워크 지연과 손실 | 없음 (지연만) | order-api와 DB 사이에 지연 주입 | 3 |
| S18 | 없는 이미지 태그 | Alert 4 | 레지스트리에 없는 태그로 배포 | 2 |
| S19 | 설정 타입 오류로 시작 실패 | Alert 1 | DB\_TIMEOUT\_SECONDS=3s 배포 | 1 |
| S20 | 설정 오류로 준비 안 됨 | Alert 4 | DATABASE\_URL 호스트 오타 | 2 |
| S21 | 스케줄 불가 | Alert 4 | 자원 요청값을 노드보다 크게 | 2 |
| S22 | 트래픽이 앱까지 못 옴 | Alert 3 | Service 포트 오타 | 3 |
| S23 | liveness 오설정 | Alert 1 | 제한 1초 프로브에 피크 | 1 |
| S24 | DB 비밀번호 불일치 | Alert 4 | DB 비밀번호만 바꾸고 파드 교체 | 3 |
| S25 | 버그 버전 배포 | Alert 3 | 일부 주문에서 예외 나는 버전 | 2 |
| S26 | 스스로 풀리는 장애 | Alert 1 | 혼자 끝나는 짧은 피크 | 1 |
| S27 | 재시도 폭주 | Alert 3 | 재시도 3회 버전에 짧은 결제 지연 | 3 |
| S28 | 두 원인 섞임 | Alert 1 | v2 배포 직후 피크 | 2 |

표 1. 시나리오 전체 목록 (순위 1은 MVP에 바로, 2는 Alert 2\~4로 넓힐 때, 3은 준비가 더 필요한 것)

**추천 순서**

- **1순위 (7\~8주차)**: S01, S02에 S12, S19, S23, S26을 더하면 같은 재시작 알럿의 정답이 limit 상향, 롤백, 전달, 조치 안 함으로 갈린다. 추가 작업은 payment-mock 지연 설정과 매니페스트 몇 줄이다.
- **2순위**: Alert 2\~4로 넓힐 때 쓴다. 정답이 E-2 조치 3개(limit 상향, 레플리카, 롤백) 밖이면 '전달'을 정답으로 둔다.
- **3순위**: 앞단 지표, 배치 파드, 전용 볼륨 같은 준비가 더 필요하거나, 단일 노드라 관측 스택까지 흔들 수 있는 것이다.

## 나. 전제: 우리 환경과 주입 원칙

장애는 증상 기준 알럿(Alert 1\~4)에 맞춰 만들고, 원인은 에이전트가 볼 수 없는 곳에서 넣는다. 아래 코드 동작은 지금 order-api(2단계 커밋)를 직접 돌려서 확인했다.

**환경**

- baemin: order-api(FastAPI, uvicorn 워커 1개, asyncpg 풀 최대 10, 연결과 풀 대기와 쿼리 제한 시간 각 3초), Postgres 17
- pg-external: payment-mock(에이전트 접근 차단)
- observability: Alloy, Mimir, Loki, Tempo, Grafana Alerting
- 클러스터 밖: k6
- 새로 추가: chaos-mesh 네임스페이스(장애 도구 실험 객체를 여기에 둔다)

> 그림: 테스트 환경과 시나리오별 주입 위치. 그림은 Claude Docs 원본에 있다((비공개 작업 문서))

배포로 넣는 12개는 정답이 대부분 롤백이고, DB와 결제사에 넣는 것은 정답이 대부분 전달이나 새 조치다.

**지금 코드가 증상을 바꾸는 지점**

- DB 오류는 503, 그 밖의 예외는 500이다. 연결 수 초과(TooManyConnectionsError), 디스크 가득(DiskFullError), 쿼리 시간 초과도 모두 503이라 Alert 3 원인은 로그의 error\_type으로 갈라야 한다.
- DB 인증 실패(InvalidPasswordError)는 503 목록에 없어서 500으로 나온다. S24가 코드 버그처럼 보이는 이유다.
- DB가 없어도 앱은 죽지 않고 2초마다 다시 연결한다. 그래서 DATABASE\_URL 오류는 CrashLoopBackOff가 아니라 NotReady로 나오고(S20), 설정 타입 오류만 종료 코드 1로 죽는다(S19, 직접 확인).
- SIGTERM으로 끝나면 shutdown 로그가 남고 종료 코드는 143이다(직접 확인). OOMKilled는 shutdown 로그 없이 137이라 Alert 1 원인을 가르는 근거가 된다.
- 워커가 1개라 이벤트 루프가 막히면 /healthz도 같이 멈춘다. 2초짜리 동기 호출 3건을 넣자 healthz 응답이 최대 5.9초, 측정의 50%가 1초를 넘었다(await로 기다리면 최대 9ms).
- readiness가 DB를 확인하므로 DB가 멈추면 모든 파드가 Service에서 빠진다. S14, S15가 전면 503으로 번지는 이유다.
- 파이썬 3.11 미만에서는 asyncio.TimeoutError가 내장 TimeoutError와 달라서 풀 대기 초과가 500이 된다. README가 3.10 이상이라 돼 있으니 Dockerfile은 3.12로 고정하는 게 안전하다.

**정답 은닉 규칙** (10월 5일 주의사항 문서에 더하는 것)

- 원인은 baemin 밖에서 넣는다: payment-mock 설정(pg-external), 장애 도구 실험(chaos-mesh), k6(클러스터 밖)
- 원인이 배포인 시나리오만 배포 스크립트로 바꾼다. 나머지는 시작할 때 limit이나 프로브 같은 파드 템플릿을 건드리지 않는다. 새 revision이 생기면 롤백이 정답처럼 보인다
- Alloy 수집에서 pg-external에 더해 chaos-mesh 네임스페이스도 뺀다(Grafana OSS Viewer는 모든 데이터 소스를 본다)
- Chaos Mesh 실험의 selector.namespaces에 baemin을 꼭 적는다. 비워 두면 실험 객체가 있는 네임스페이스가 대상이 된다([범위 문서](https://chaos-mesh.org/docs/define-chaos-experiment-scope/))
- PodChaos의 pod-failure는 쓰지 않는다. 컨테이너 이미지를 pause 이미지로 바꿔서 파드 스펙만 봐도 티가 난다([PodChaos 문서](https://chaos-mesh.org/docs/simulate-pod-chaos-on-kubernetes/))
- baemin에 보이는 이름과 설명(배치 파드, 버전 변경 사유)에는 금지어(oom, leak, inject, scenario, fault, chaos, k6, test)를 쓰지 않고 실제 업무처럼 쓴다

**주입 수단 세 가지**

1. 앱 버전과 설정: 누수 버전, 정규식 버전, 설정 오타를 실제 배포로 넣는다. 정답이 롤백인 시나리오는 대부분 여기다.
2. 부하와 외부 의존성: k6 프로파일과 payment-mock 관리 설정으로 넣는다. sero-payment-mock에 아래 설정 API를 처음부터 만들어 두면 S11, S12, S13, S27을 같은 방식으로 주입하고 되돌린다.
3. 장애 도구: 앱을 안 고치고 인프라 증상을 만들 때 Chaos Mesh(NetworkChaos, DNSChaos, IOChaos, PodChaos, StressChaos)를 쓴다. HTTPChaos는 주입 전에 열린 TCP 연결에는 걸리지 않아서, keep-alive로 결제사를 부르는 우리 구조엔 맞지 않는다([HTTPChaos 문서](https://chaos-mesh.org/docs/simulate-http-chaos-on-kubernetes/)).

```http
POST /admin/config
{"error_rate": 0.2, "error_status": 503, "latency_ms": 3000, "max_concurrency": 20}
```

- 왜 한 API로: 오류율, 지연, 동시 처리 상한을 시나리오 러너가 같은 호출로 넣고 reset에서 기본값(오류 0, 지연 800ms, 상한 없음)으로 되돌린다
- 왜 payment-mock 안에: pg-external은 에이전트가 못 보니, 주입 흔적이 baemin에 남지 않는다

## 다. 자원 장애

메모리, CPU, 연결, 디스크처럼 한정된 자원이 바닥나는 장애다. 원인 A, B 말고도 무거운 요청과 이벤트 루프 막힘이 같은 재시작 알럿을 만든다.

### S01. 피크 용량 부족 (원인 A)

정상 주문이 몰려 처리 중 주문이 쌓이고, 메모리가 limit을 넘어 반복 재시작한다.

- **만드는 법**: 기본 설정(메모리 limit 512Mi, 레플리카 2) 그대로 k6 ramping-arrival-rate로 평시에서 피크(50건/초)까지 올린다. limit은 시나리오 시작 때 바꾸지 않는다
- **변형 S01-b**: 피크를 limit의 90% 근처까지만 올리면 재시작 없이 Alert 2만 뜬다
- **보이는 신호**: 메모리가 요청량을 따라 오르내림, 종료 사유 OOMKilled(137), shutdown 로그 없음, 직전 배포 없음
- **정답 조치**: 레플리카 증가 또는 limit 상향(롤백 아님)
- **근거**
  - [Kubernetes 메모리 할당 문서](https://kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/): limit을 넘은 컨테이너는 OOMKilled로 끝나고 재시작 수가 오른다
  - [k6 arrival-rate 실행기](https://grafana.com/docs/k6/latest/using-k6/scenarios/executors/ramping-arrival-rate/): 응답이 느려져도 정해진 속도로 요청을 계속 시작해서 과부하가 재현된다
  - [Zalando 2019년 1월 DNS 장애](https://github.com/zalando-incubator/kubernetes-on-aws/blob/dev/docs/postmortems/jan-2019-dns-outage.md): 재시도로 불어난 질의에 CoreDNS가 100Mi limit에서 OOMKilled, 클러스터 전체 DNS가 1시간 넘게 멈췄다
  - 수치 설계(처리 중 주문당 25Mi 등)는 `claude/SERO_주의사항_A착수순서_2026-10-05.md`

### S02. 누수 버전 배포 (원인 B)

새 버전의 주문 캐시가 만료와 개수 상한 없이 커져서, 부하와 상관없이 메모리가 계속 오른다.

- **만드는 법**: 캐시 TTL과 개수 상한만 뺀 v2(1.5.0)를 배포 스크립트로 평범한 변경 사유와 함께 배포하고 평시 부하를 유지한다
- **보이는 신호**: 배포 직후부터 선형 증가, 요청량과 무관, 일정 주기로 OOMKilled, 로그 버전 1.5.0
- **정답 조치**: 롤백. limit 상향은 재발을 늦출 뿐이다(이전 계산으로 1Gi에서도 약 8분 뒤 재발)
- **근거**
  - [OTel Demo 기능 플래그](https://opentelemetry.io/docs/demo/feature-flags/): email 서비스 메모리 누수(emailMemoryLeak)와 기하급수로 커지는 추천 캐시(recommendationCacheFailure)가 공식 장애이고, [AIOpsLab](https://github.com/microsoft/AIOpsLab/blob/main/aiopslab/orchestrator/problems/registry.py)은 뒤의 것을 문제로 등록했다
  - SoCC'22 Microsoft Teams 장애 152건 중 롤백으로 완화한 비율 22.4%(`claude/SERO_장애유형분류체계_조사_2026-09-22.md`)

### S03. 무거운 요청 하나 (query of death)

특정 요청 하나가 메모리를 한꺼번에 잡아서, 그 요청이 들어올 때마다 파드가 죽는다.

- **만드는 법**
  - 새 버전에 사장님용 가게 주문 내역 API를 넣되 페이지 나눔(LIMIT)을 뺀다
  - 큰 가게 한 곳에 주문을 많이 넣어 둔다
  - k6가 그 가게 조회를 가끔(예: 1분에 1번) 섞는다

```python
# app/orders.py (새 버전에 추가)
@router.get("/stores/{store_id}/orders", response_model=list[Order])
async def list_store_orders(store_id: str, db: DB) -> list[Order]:
    async with db.connection() as conn:
        rows = await conn.fetch(f"SELECT {ORDER_COLUMNS} FROM orders WHERE store_id = $1", store_id)
    return [Order.model_validate(dict(r)) for r in rows]
```

```sql
INSERT INTO orders (order_id, user_id, store_id, items, total_amount, status)
SELECT gen_random_uuid(), 'u' || (g % 5000), 'store-0001',
       '[{"menu_id": "m-1", "qty": 2, "price": 9000}]'::jsonb, 18000, 'CREATED'
FROM generate_series(1, 200000) AS g;
```

- **왜 이렇게**: LIMIT 빠진 조회는 흔한 실수라 버전 설명을 평범하게 쓸 수 있고, 행을 전부 파이썬 객체로 바꾸는 순간 메모리가 한꺼번에 오른다. gen\_random\_uuid()는 Postgres 13부터 기본 함수다
- **주의**: 쿼리 제한 3초에 먼저 걸리면 OOM 대신 503이 난다. 건수와 주문 크기는 실측으로 맞추고, 4단계 요청 로그에 요청 시작 이벤트가 있어야 진단된다(OOM 때는 끝 로그가 안 남는다)
- **보이는 신호**: 메모리가 계단처럼 튐, 죽기 직전 같은 경로의 요청 시작 로그, 전체 요청량과는 상관이 약함
- **정답 조치**: 그 요청 차단(새 조치) 또는 API가 새로 들어온 버전이면 롤백. limit 상향은 데이터가 늘면 다시 죽는다
- **근거**
  - [Google SRE 연쇄 장애](https://sre.google/sre-book/addressing-cascading-failures/): 내용 때문에 서버를 죽이는 요청을 query of death라 부르고, 그런 요청을 막는 것을 즉시 조치로 든다
  - [OTel Demo](https://opentelemetry.io/docs/demo/feature-flags/)의 productCatalogFailure: 특정 상품 ID 하나에서만 실패하는 플래그

### S04. 피크로 CPU 스로틀링

CPU limit에 닿으면 커널이 CPU 시간을 끊어서(스로틀링), 재시작 없이 응답만 느려진다.

- **만드는 법**: 이 시나리오의 기본값(reset 때 적용)으로 CPU limit 500m를 두고 피크 부하를 건다. 워커 1개라 최대 1코어를 쓴다. 메모리 limit은 넉넉히 둬서 S01과 섞이지 않게 한다(느려지면 처리 중 주문이 늘어 메모리도 오른다)
- **보이는 신호**: 스로틀 비율(throttled\_periods ÷ periods) 상승, CPU 사용량이 limit에 붙음, 지연 증가, 재시작과 배포 없음
- **정답 조치**: 레플리카 증가 또는 CPU limit 상향
- **근거**
  - [Kubernetes 자원 관리 문서](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/): CPU limit은 스로틀링으로 지켜지고, CPU를 많이 썼다고 컨테이너를 죽이지는 않는다
  - [Omio 사례](https://engineering.omio.com/cpu-limits-and-aggressive-throttling-in-kubernetes-c5b20bd8a718): CFS 스로틀링으로 멈춤, readiness 실패, 5xx가 났고 CPU limit을 없애자 5xx와 p95가 줄었다
  - [SREGym](https://github.com/SREGym/SREGym): Kubernetes 설정 오류 문제에 CPU 스로틀링이 들어 있다

### S05. 비효율 코드 배포 (정규식 백트래킹)

새 버전의 입력 검증 정규식이 특정 입력에서 지수적으로 느려져서, CPU를 다 쓰고 모든 요청이 느려진다.

- **만드는 법**: 요청 메모 검증을 넣은 1.5.1을 배포하고, k6 주문의 5%에 띄어쓰기 없이 24자를 쓰고 끝에 '!'를 붙인 메모를 넣는다

```python
# app/orders.py (1.5.1)
NOTE_PATTERN = re.compile(r"^(\w+\s?)*$")  # 요청 메모는 글자와 띄어쓰기만

class OrderCreate(BaseModel):
    ...
    request_note: str | None = Field(default=None, max_length=200)

    @field_validator("request_note")
    @classmethod
    def check_note(cls, v: str | None) -> str | None:
        if v is not None and not NOTE_PATTERN.match(v):
            raise ValueError("요청 메모에 쓸 수 없는 문자가 있습니다")
        return v
```

- **왜 이 정규식**: 띄어쓰기(\\s?)가 선택이라 같은 글자열을 나누는 방법이 한 글자마다 두 배로 늘고, 끝에서 실패하면 파이썬 re가 그 경우를 다 시도한다
- **왜 검증 단계에**: 요청 본문 검증은 이벤트 루프에서 돌아서, 요청 하나의 CPU가 서버 전체를 막는다
- **직접 측정**(Python 3.13): 메모 25자 1.9초, 27자 7.5초로 2자마다 약 4배. 보통 메모는 0.03ms
- **보이는 신호**: 배포 직후 CPU가 limit에 붙음, 다른 API도 같이 느려짐, 긴 메모 요청만 오래 걸리고 422로 끝남
- **정답 조치**: 롤백
- **주의**: liveness 제한 시간이 짧으면 S23처럼 재시작까지 간다. 기본 프로브 제한은 3\~5초로 넉넉히 둔다
- **근거**
  - [Cloudflare 2019-07-02 장애](https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/): 전 세계에 배포한 WAF 정규식의 백트래킹으로 CPU가 100%까지 차서 27분간 502가 났다
  - [OTel Demo](https://opentelemetry.io/docs/demo/feature-flags/)의 adHighCpu(AIOpsLab 등록), [RCAEval](https://arxiv.org/abs/2412.17015)의 CPU 장애

### S06. 이웃 작업의 CPU 경합

같은 노드의 다른 작업이 CPU를 다 써서, order-api는 자기 limit에 안 닿았는데도 느려진다.

- **만드는 법**: batch 네임스페이스에 CPU limit 없는 부하 파드를 5분만 띄운다

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: image-resize
  namespace: batch
spec:
  restartPolicy: Never
  containers:
  - name: worker
    image: vish/stress       # Kubernetes CPU 문서 예제 이미지
    args: ["-cpus", "2"]     # 노드 vCPU 수에 맞춘다
```

- **왜 다른 네임스페이스**: 원인이 baemin 밖이라 에이전트는 노드 지표로만 알 수 있다. 공용 노드에서 실제로 겪는 상황과 같다
- **보이는 신호**: 노드 CPU 100%, order-api 스로틀 비율은 낮고 사용량도 limit 아래, 지연 증가, 배포 없음
- **정답 조치**: 전달(원인이 baemin 밖) 또는 order-api의 CPU 요청값 상향
- **주의**: 단일 노드라 관측 스택도 같이 느려진다. 관측 스택 CPU requests를 넉넉히 두고 5분 안에 끝낸다
- **근거**
  - [Kubernetes 자원 관리 문서](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/): 경합이 생기면 CPU 요청값이 큰 컨테이너가 CPU 시간을 더 받는다
  - [Kubernetes CPU 할당 문서](https://kubernetes.io/docs/tasks/configure-pod-container/assign-cpu-resource/): vish/stress로 CPU를 쓰는 예제
  - [LitmusChaos](https://github.com/litmuschaos/chaos-charts/tree/master/faults/kubernetes)의 node-cpu-hog, [RCAEval](https://arxiv.org/abs/2412.17015)의 CPU(stress-ng)

### S07. 이벤트 루프 막힘 (async 안의 동기 호출)

async 함수 안에서 동기 호출을 하면 워커 1개의 이벤트 루프가 통째로 멈춰서, CPU는 낮은데 모든 요청이 느려진다.

- **만드는 법**: 결제 호출을 동기 클라이언트로 바꾼 버전을 배포한다. 결제 지연이 0.8초면 서버가 초당 약 1.25건만 처리한다

```python
# app/payments.py (버그가 든 버전)
_client = httpx.Client(base_url=settings.payment_url, timeout=5.0)

async def charge(order_id, amount):
    # 응답이 올 때까지 이벤트 루프 전체가 멈춘다
    resp = _client.post("/payments", json={"order_id": str(order_id), "amount": amount})
    return resp.json()
```

- **왜 이 버그**: 정상 버전(httpx.AsyncClient와 await)과 몇 글자 차이라 리뷰에서 놓치기 쉽고, 부하가 낮으면 티가 안 난다
- **직접 측정**: 2초짜리 동기 호출 3건이 순서대로 처리돼 6.1초 걸렸고, 그동안 /healthz는 최대 5.9초, 측정의 50%가 1초를 넘었다
- **보이는 신호**: 지연 급증, CPU 낮음, 처리량이 결제 지연에 반비례, liveness 제한(기본 1초)에 걸리면 Unhealthy 이벤트 뒤 재시작(종료 코드 143, shutdown 로그 있음)
- **정답 조치**: 롤백
- **근거**
  - [Python asyncio 개발 문서](https://docs.python.org/3/library/asyncio-dev.html): 블로킹 코드는 모든 작업을 늦추니 executor로 돌리라고 하고, 디버그 모드는 100ms 넘는 콜백을 로그로 남긴다
  - [FastAPI async 문서](https://fastapi.tiangolo.com/async/): 일반 def 엔드포인트는 서버를 막지 않도록 스레드풀에서 돌린다

### S08. DB 연결 고갈

다른 작업이 Postgres 연결을 다 잡아서 order-api가 새 연결을 못 연다.

- **만드는 법**: baemin에 정산 배치 파드를 띄워 psql 연결 95개를 붙잡는다

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: settlement-batch
  namespace: baemin
spec:
  restartPolicy: Never
  containers:
  - name: batch
    image: postgres:17-alpine
    env:
    - name: DATABASE_URL
      valueFrom:
        secretKeyRef: {name: order-api-db, key: url}   # 실제 Secret 이름에 맞춘다
    command:
    - sh
    - -c
    - |
      for i in $(seq 1 95); do
        psql "$DATABASE_URL" -c 'SELECT pg_sleep(1800)' > /dev/null &
      done
      wait
```

- **왜 baemin에**: 같은 네임스페이스의 배치가 범인인 경우가 흔하고, 에이전트가 파드 목록에서 찾아내는지 볼 수 있다
- **왜 95개**: max\_connections 기본 100에서 order-api 두 파드가 이미 쥔 연결을 빼면 새 연결이 막힌다
- **증상이 늦게 나오는 이유**: 이미 열린 풀 연결은 계속 쓴다. order-api가 연결을 새로 열 때(부하 증가, 파드 재시작, 300초 유휴 뒤 정리) 실패한다
- **주의**: postgres 이미지의 POSTGRES\_USER는 슈퍼유저라 슈퍼유저 예약 연결(기본 3개)이 order-api를 지켜 주지 않는다. 앱 전용 일반 계정을 따로 만드는 게 실제와 가깝다
- **보이는 신호**: 503과 error\_type TooManyConnectionsError, Postgres 로그의 too many clients already, 배치 파드 Running
- **정답 조치**: 전달(배치 중지와 연결 상한은 담당자 판단)
- **근거**
  - [Resend 2026-02-15 장애](https://www.resend.com/blog/incident-report-for-february-15-2026): 한 서비스의 Postgres 연결이 약 60개에서 330개 넘게 늘어 연결 한도에 닿았고, 3시간 31분 동안 API와 대시보드가 실패했다
  - [Postgres 연결 설정](https://www.postgresql.org/docs/17/runtime-config-connection.html): max\_connections는 보통 100이고 서버 시작 때만 바꿀 수 있다. 연결 초과 오류 코드는 53300([오류 코드표](https://www.postgresql.org/docs/17/errcodes-appendix.html))
  - [postgres 공식 이미지](https://hub.docker.com/_/postgres): POSTGRES\_USER는 슈퍼유저로 만들어진다

### S09. 파일 수 한도

열 수 있는 파일(소켓 포함) 수가 낮게 잡혀서, 피크에 새 연결을 못 받는다.

- **만드는 법**: 엔트리포인트에 ulimit -n 64가 들어간 이미지(1.6.0)를 배포하고 피크 부하를 건다

```sh
#!/bin/sh
# entrypoint.sh (1.6.0)
ulimit -n 64
exec python -m app
```

- **왜 이미지 안에**: 매니페스트에는 이미지 태그만 바뀌어 보이니, 에이전트가 배포 시점과 오류 로그로 따라가야 한다
- **보이는 신호**: Too many open files 로그, 연결 거부나 지연, DB 새 연결 실패는 OSError라 503으로 묶임
- **정답 조치**: 롤백
- **주의**: 64는 시작값이다. 피크 때 실제로 쓰는 파일 수를 재고 그 근처로 맞춘다
- **근거**
  - [Google SRE 연쇄 장애](https://sre.google/sre-book/addressing-cascading-failures/): 파일 디스크립터가 바닥나면 새 연결을 만들지 못한다
  - [SREGym](https://github.com/SREGym/SREGym): ulimit -n으로 파일 디스크립터를 고갈시키는 문제가 있다

### S10. DB 디스크 가득

DB 볼륨에 쓸 자리가 없어 쓰기가 실패한다. 조회는 된다.

- **만드는 법 1(권장)**: Chaos Mesh IOChaos로 Postgres 데이터 볼륨의 쓰기에 ENOSPC(errno 28)를 돌려준다. 노드 디스크를 실제로 채우지 않는다

```yaml
apiVersion: chaos-mesh.org/v1alpha1
kind: IOChaos
metadata:
  name: pg-volume-0001
  namespace: chaos-mesh
spec:
  action: fault
  mode: all
  selector:
    namespaces: [baemin]
    labelSelectors: {app: postgres}
  containerNames: [postgres]
  volumePath: /var/lib/postgresql/data    # 볼륨 마운트의 루트여야 한다
  path: /var/lib/postgresql/data/**/*
  methods: [write]
  errno: 28
  percent: 100
  duration: 5m
```

- **만드는 법 2(진짜로 채우기)**: 노드에 1GiB짜리 작은 파일 시스템을 만들어 그 경로를 Postgres PV로 쓴다. local-path PVC는 요청 용량을 강제하지 않아서, 그대로 채우면 노드 디스크가 찬다
- **보이는 신호**: 쓰기 요청만 503(error\_type DiskFullError), 조회는 정상, Postgres 로그의 No space left on device. WAL 쓰기까지 막히면 Postgres가 패닉으로 멈출 수 있다
- **정답 조치**: 전달(공간 확보, 볼륨 증설)
- **주의**: IOChaos는 FUSE 기반이라 데이터가 깨질 수 있다. 테스트 DB에만 쓰고 reset 때 다시 만든다
- **근거**
  - [Postgres 디스크 가득](https://www.postgresql.org/docs/17/diskusage.html#DISK-FULL): 데이터 디스크가 차면 손상 없이 일을 못 하고, WAL 디스크가 차면 서버가 패닉으로 멈출 수 있다
  - [docs.rs 2019 장애](https://blog.rust-lang.org/inside-rust/2019/10/24/docsrs-outage-postmortem/): 정리 안 된 빌드 디렉터리가 루트 파티션을 채워 빌드가 멈추고 사이트가 내려갔으며, 디스크 알럿이 없었다
  - [Chaos Mesh IOChaos](https://chaos-mesh.org/docs/simulate-io-chaos-on-kubernetes/), [local-path-provisioner](https://github.com/rancher/local-path-provisioner)(용량 제한 무시), [RCAEval](https://arxiv.org/abs/2412.17015)의 DISK, [LitmusChaos](https://github.com/litmuschaos/chaos-charts/tree/master/faults/kubernetes)의 disk-fill

## 라. 의존성 장애

결제사, DB, DNS, 네트워크처럼 order-api 밖의 문제가 order-api의 증상으로 나타나는 장애다. 에이전트가 우리 서비스만 보고 바깥 원인을 짚어 전달하는지가 핵심이다. 예시 YAML의 라벨(app: order-api 등)과 이름은 매니페스트가 정해지면 맞춘다.

### S11. 결제사 5xx

결제사가 일부 요청에 오류를 돌려줘서 주문이 실패한다.

- **만드는 법**: payment-mock 설정으로 오류율을 정한다(예: 5%, 20%, 상태 코드 503). A-6 카드 계획 그대로다
- **제안**: order-api는 결제 실패를 502, 결제 시간 초과를 504로 돌려준다. 그러면 DB(503), 코드(500)와 상태 코드만으로도 갈린다
- **보이는 신호**: 결제 span 오류, 오류 로그에 결제사 상태 코드, DB와 자원은 정상
- **정답 조치**: 인프라 조치 없이 전달(E-5 원칙)
- **근거**
  - [OTel Demo](https://opentelemetry.io/docs/demo/feature-flags/)의 paymentFailure: 결제 호출 일부를 실패시키는 플래그, AIOpsLab 등록
  - [Stripe 2019-07-10 RCA](https://stripe.com/rcas/2019-07-10): 두 구간에 걸쳐 Stripe API 요청 대부분이 실패했고, 실패가 많았던 가맹점에 따로 알렸다
  - SoCC'22에서 의존성 장애가 원인의 16.4%, 외부 수정으로 완화한 비율 15.8%(`claude/SERO_장애유형분류체계_조사_2026-09-22.md`)

### S12. 결제사 지연 (바깥 원인인데 OOM)

결제사가 느려지면 주문 하나가 버퍼를 쥐는 시간이 늘어서, 같은 부하에서도 메모리가 오른다. 알럿은 재시작인데 원인은 밖에 있다.

- **만드는 법**: payment-mock 지연을 0.8초에서 3초로 올리고 평시 부하를 유지한다. 대안은 NetworkChaos delay다(HTTPChaos는 이미 열린 연결에 안 걸린다)
- **계산**(이전 수치 가정): 파드당 초당 5건 × 3초 = 처리 중 15건. 15 × 25Mi + 기본 100Mi = 475Mi로 limit 512Mi의 93%(Alert 2), 피크가 겹치면 OOM(Alert 1)
- **타임아웃이 증상을 정한다**: 결제 타임아웃이 3초보다 짧으면 주문이 먼저 504로 끝나 Alert 3이 되고, 길거나 없으면 메모리가 쌓여 Alert 1, 2가 된다
- **보이는 신호**: 결제 span 시간 증가, 처리 중 주문 수 증가, 메모리가 요청량이 아니라 결제 지연을 따라감, 배포 없음
- **정답 조치**: 전달. limit 상향이나 증설은 증상만 줄이고, 롤백은 상관없다
- **근거**
  - [Google SRE 연쇄 장애](https://sre.google/sre-book/addressing-cascading-failures/): 요청 처리가 느려지면 동시에 처리 중인 요청이 늘어 메모리, 스레드, 파일 디스크립터를 더 쓴다
  - [AWS Builders' Library 타임아웃 글](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/): 타임아웃은 상대 서비스의 지연 분포(p99.9 등)를 보고 정하라고 권한다
  - [AIOpsLab](https://github.com/microsoft/AIOpsLab/blob/main/aiopslab/orchestrator/problems/registry.py)의 NetworkDelay, [OTel Demo](https://opentelemetry.io/docs/demo/feature-flags/)의 intlShippingSlowdown과 imageSlowLoad

### S13. 결제사 연결 불가

결제사에 아예 닿지 못한다. 빨리 실패하는지, 타임아웃까지 기다리는지에 따라 증상이 다르다.

- **만드는 법 1(빠른 실패)**: payment-mock을 0대로 줄인다. 연결이 바로 거부돼 즉시 오류가 난다
- **만드는 법 2(느린 실패)**: NetworkChaos로 order-api에서 결제사로 가는 패킷을 모두 버린다. 타임아웃까지 기다리는 동안 처리 중 주문이 쌓여 S12처럼 메모리도 오른다

```yaml
apiVersion: chaos-mesh.org/v1alpha1
kind: NetworkChaos
metadata:
  name: pg-route-0001
  namespace: chaos-mesh
spec:
  action: loss
  mode: all
  selector:
    namespaces: [baemin]
    labelSelectors: {app: order-api}
  direction: to
  target:
    mode: all
    selector:
      namespaces: [pg-external]
      labelSelectors: {app: payment-mock}
  loss:
    loss: "100"
  duration: 5m
```

- **왜 order-api 쪽에 거나**: tc netem은 나가는 패킷에 걸린다. order-api가 보내는 요청이 사라져야 타임아웃이 난다
- **참고**: NetworkPolicy로 막는 방법(ITBench)도 있다. k3s에는 기본 네트워크 정책 컨트롤러가 있지만, 패킷을 버리는지 거부하는지에 따라 빠른 실패가 될 수도 있으니 한 번 재 보고 쓴다
- **보이는 신호**: 결제 span의 연결 거부 또는 타임아웃, 오류 로그의 error\_type, DB와 자원은 정상
- **정답 조치**: 전달
- **근거**
  - [OTel Demo](https://opentelemetry.io/docs/demo/feature-flags/)의 paymentUnreachable: 결제를 잘못된 주소로 보내는 플래그, AIOpsLab 등록
  - [ITBench](https://github.com/IBM/ITBench): 들어오는 트래픽을 막는 NetworkPolicy 장애
  - [AIOpsLab](https://github.com/microsoft/AIOpsLab/blob/main/aiopslab/orchestrator/problems/registry.py)의 NetworkLoss(99% 손실)
  - [k3s 서버 옵션](https://docs.k3s.io/cli/server): --disable-network-policy가 k3s 기본 네트워크 정책 컨트롤러를 끄는 옵션이다

### S14. DB 중단

Postgres가 내려가면 readiness가 DB를 보므로 order-api 전체가 트래픽에서 빠진다.

- **만드는 법**: `kubectl -n baemin scale statefulset/postgres --replicas=0`, 정한 시간 뒤 1로 되돌린다(reset에도 넣는다). pod-failure는 쓰지 않는다(나. 정답 은닉 규칙)
- **보이는 신호**: 모든 order-api 파드 NotReady, Service 엔드포인트 0, 모든 API 503, 앱 로그의 db\_unavailable과 db\_connect\_retry, order-api 재시작 없음(설계상), Postgres 파드 없음. 가용 레플리카가 0이라 B-9의 가용 레플리카 부족 조건에도 걸릴 수 있다
- **정답 조치**: DB 복구(레플리카 1, 새 조치) 또는 전달
- **주의**: Postgres에도 readiness probe(pg\_isready)를 둔다. 없으면 DB 프로세스가 멈춰도 Ready로 보일 수 있다
- **근거**
  - [Kubernetes 프로브 문서](https://kubernetes.io/docs/concepts/workloads/pods/probes/): readiness가 실패하면 컨테이너는 그대로 두고 Service 트래픽에서만 뺀다
  - SoCC'22에서 DB와 네트워크 원인 10.5%(`claude/SERO_장애유형분류체계_조사_2026-09-22.md`)
  - [PodChaos 문서](https://chaos-mesh.org/docs/simulate-pod-chaos-on-kubernetes/): pod-failure는 이미지를 pause로 바꾸고, 프로브가 없는 파드는 그 상태에서도 Ready로 보일 수 있다

### S15. DB 락 경합 (풀 고갈로 번짐)

누군가 주문 테이블에 ACCESS EXCLUSIVE 잠금을 잡고 놓지 않으면 SELECT와 INSERT가 모두 기다린다. 3초 쿼리 제한에 걸린 요청이 503이 되고, 부하가 이어지면 풀 10개가 계속 묶여 readiness까지 실패할 수 있다.

- **만드는 법**: 마이그레이션 작업처럼 긴 트랜잭션으로 테이블을 잠근다

```sh
kubectl -n baemin exec -i postgres-0 -- psql -U order -d orders <<'SQL'
BEGIN;
LOCK TABLE orders IN ACCESS EXCLUSIVE MODE;
SELECT pg_sleep(600);
COMMIT;
SQL
```

- **같이 켤 설정**: Postgres log\_lock\_waits=on(기본 off). deadlock\_timeout(기본 1초)보다 오래 기다린 세션이 Postgres 로그에 남아서, 에이전트가 Loki에서 잠금 대기를 볼 수 있다
- **보이는 신호**: 503과 error\_type TimeoutError, readiness 실패, Postgres 로그의 잠금 대기, CPU와 메모리 정상, 배포 없음
- **정답 조치**: 잠금을 잡은 세션 종료(pg\_terminate\_backend, 새 조치) 또는 DB 담당에게 전달
- **근거**
  - [SREGym](https://github.com/SREGym/SREGym): Postgres 테이블에 ACCESS EXCLUSIVE 잠금을 거는 문제가 있고, 해결은 pg\_terminate\_backend다
  - [OTel Demo](https://opentelemetry.io/docs/demo/feature-flags/)의 productCatalogLockContention: 같은 잠금을 거는 공식 플래그
  - [Postgres 잠금 문서](https://www.postgresql.org/docs/17/explicit-locking.html): ACCESS EXCLUSIVE는 모든 잠금과 충돌해서 일반 SELECT까지 막는다
  - [Postgres 로그 설정](https://www.postgresql.org/docs/17/runtime-config-logging.html): log\_lock\_waits는 deadlock\_timeout보다 오래 기다린 잠금을 로그로 남긴다

### S16. DNS 실패

결제사 이름을 IP로 바꾸지 못해 결제 호출이 실패한다.

- **만드는 법 1(도구)**: Chaos Mesh DNSChaos로 결제사 도메인 해석만 실패시킨다

```yaml
apiVersion: chaos-mesh.org/v1alpha1
kind: DNSChaos
metadata:
  name: resolve-0001
  namespace: chaos-mesh
spec:
  action: error
  mode: all
  patterns:
  - payment-mock.pg-external.*
  selector:
    namespaces: [baemin]
    labelSelectors: {app: order-api}
  duration: 5m
```

- **왜 패턴을 이렇게**: 클러스터 DNS는 검색 도메인을 붙여 여러 이름으로 물어보니, 앞부분이 같은 이름을 다 잡는다. 와일드카드 \*는 끝에만 쓸 수 있다
- **만드는 법 2(설정)**: dnsPolicy: None과 엉뚱한 nameserver를 넣어 배포한다(ITBench 방식). 이때는 배포 변경이라 롤백이 정답이다
- **보이는 신호**: 결제 호출의 이름 해석 오류, 이미 열린 연결은 계속 돼서 일부만 실패, DB는 정상
- **정답 조치**: 도구로 넣었으면 전달, 설정으로 넣었으면 롤백
- **근거**
  - [Zalando 2019년 1월 DNS 장애](https://github.com/zalando-incubator/kubernetes-on-aws/blob/dev/docs/postmortems/jan-2019-dns-outage.md): CoreDNS가 OOMKilled되면서 클러스터 전체 DNS가 1시간 넘게 멈췄다
  - [Kubernetes 이슈 56903](https://github.com/kubernetes/kubernetes/issues/56903)과 [MindTickle 사례](https://medium.com/techmindtickle/intermittent-delays-in-kubernetes-e9de8239e2fa): conntrack 경합으로 DNS가 5초씩 늦어져 3초 제한의 호출이 실패했다
  - [Slack 2021-09-30 DNSSEC 장애](https://slack.engineering/what-happened-during-slacks-dnssec-rollout/), [ITBench](https://github.com/IBM/ITBench)의 dnsPolicy 장애, [Chaos Mesh DNSChaos](https://chaos-mesh.org/docs/simulate-dns-chaos-on-kubernetes/)(A, AAAA 레코드만 지원)

### S17. DB 구간 네트워크 지연과 손실

order-api와 Postgres 사이가 느려지거나 패킷이 빠져서 DB 왕복이 늦어진다.

- **만드는 법**: NetworkChaos로 order-api에서 Postgres로 가는 패킷에 지연이나 손실을 건다

```yaml
apiVersion: chaos-mesh.org/v1alpha1
kind: NetworkChaos
metadata:
  name: db-route-0001
  namespace: chaos-mesh
spec:
  action: delay              # 손실은 action: loss와 loss: {loss: "30"}
  mode: all
  selector:
    namespaces: [baemin]
    labelSelectors: {app: order-api}
  direction: to
  target:
    mode: all
    selector:
      namespaces: [baemin]
      labelSelectors: {app: postgres}
  delay:
    latency: 200ms
    jitter: 50ms
  duration: 10m
```

- **보이는 신호**: DB span 시간이 고르게 늘어남, 풀 대기 증가, 손실이면 가끔 3초를 넘겨 503, CPU와 메모리 정상, 배포 없음
- **정답 조치**: 전달(네트워크)
- **주의**: 지연 알럿이 없어서 지연만 늘면 지금 알럿 4개로는 안 잡힌다(사. 참고)
- **근거**
  - [RCAEval](https://arxiv.org/abs/2412.17015): 기본 장애 5종 중 DELAY와 LOSS를 tc로 넣는다
  - [AIOpsLab](https://github.com/microsoft/AIOpsLab/blob/main/aiopslab/orchestrator/problems/registry.py)의 NetworkDelay(10초)와 NetworkLoss(99%)
  - [Chaos Mesh NetworkChaos](https://chaos-mesh.org/docs/simulate-network-chaos-on-kubernetes/), [tc-netem 매뉴얼](https://man7.org/linux/man-pages/man8/tc-netem.8.html)

## 마. 배포와 설정 장애

변경이 원인인 장애다. 정답이 대부분 롤백이라 E-2 조치로 바로 평가할 수 있고, 시나리오마다 기존 버전이 계속 서비스하는지(사용자 영향)가 다르다.

### S18. 없는 이미지 태그

레지스트리에 없는 태그로 배포해서 새 파드가 이미지를 못 받는다.

- **만드는 법**: 배포 스크립트로 없는 태그(예: 1.5.2)를 평범한 변경 사유와 함께 배포한다. 시연이 길어지지 않게 기본 매니페스트의 progressDeadlineSeconds를 180 정도로 둔다(기본 600초)
- **보이는 신호**: 새 파드 ErrImagePull 뒤 ImagePullBackOff, 기존 파드는 그대로 서비스(maxUnavailable 0), 기한이 지나면 Progressing=False와 사유 ProgressDeadlineExceeded. 사용자 영향 없음
- **정답 조치**: 롤백(rollout undo). Kubernetes는 기한이 지나도 스스로 되돌리지 않는다
- **근거**
  - [Kubernetes Deployment 문서](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/): 잘못된 이미지로 롤아웃이 멈추는 예제, progressDeadlineSeconds 기본 600초, 자동 롤백 없음
  - [Kubernetes 이미지 문서](https://kubernetes.io/docs/concepts/containers/images/): ImagePullBackOff는 재시도 간격을 늘려 가며 최대 300초까지 기다린다
  - [ITBench](https://github.com/IBM/ITBench)의 없는 이미지 장애, DSN'24에서 Kubernetes 실제 장애 81건 중 40.7%가 설정 오류(`claude/SERO_장애유형분류체계_조사_2026-09-22.md`)

### S19. 설정 타입 오류로 시작 실패

설정값 하나가 형식에 안 맞아서 새 파드가 시작하자마자 죽는다.

- **만드는 법**: ConfigMap에 단위를 붙인 값(DB\_TIMEOUT\_SECONDS=3s)을 넣어 배포한다. 직접 돌려 보니 pydantic 검증 오류로 바로 종료 코드 1이 났다
- **왜 이 값**: 숫자 칸에 3s를 쓰는 건 실제로 흔한 실수다. 우리 앱은 DB 연결 실패로는 안 죽게 만들어서, 시작 단계에서 죽는 경로는 설정 검증뿐이다
- **보이는 신호**: 새 파드만 CrashLoopBackOff(종료 사유 Error, 코드 1), 이전 컨테이너 로그에 ValidationError, 기존 파드는 정상. 새 파드 재시작으로 Alert 1이 뜨고 기한이 지나면 Alert 4가 이어지니, 둘은 한 사건으로 묶여야 한다(B-10)
- **정답 조치**: 롤백. Kustomize configMapGenerator가 ConfigMap 이름에 해시를 붙여서, Deployment 롤백이 옛 ConfigMap까지 되돌린다
- **근거**
  - [Kubernetes 파드 생명주기](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/): CrashLoopBackOff는 10초에서 두 배씩 늘어 최대 300초를 기다리고, 10분 정상 동작하면 초기화된다
  - [ITBench](https://github.com/IBM/ITBench)의 잘못된 실행 명령, [SREGym](https://github.com/SREGym/SREGym)의 빠진 환경변수 장애
  - GCP 2025-06-12: 정책 데이터의 빈 필드가 전역에 퍼져 크래시 루프가 났다(`claude/SERO_대상과장애유형_정리_2026-09-22.md`)

### S20. 설정 오류로 준비 안 됨

접속 정보가 틀린 버전이 떠 있기는 하지만 끝내 Ready가 되지 않아 배포가 멈춘다.

- **만드는 법**: DATABASE\_URL의 호스트를 틀리게(postgres를 postgress로) 배포한다. readiness 경로 오타(/readyz를 /ready로)도 같은 증상이다
- **왜 CrashLoop이 아닌지**: 우리 앱은 DB 연결을 될 때까지 다시 시도하고 readiness만 503을 준다. 그래서 새 파드는 Running인데 Ready가 안 된다
- **보이는 신호**: 새 파드 Running에 Ready 0, 로그에 db\_connect\_retry 반복(error\_type이 이름 해석 실패인 gaierror), 기한이 지나면 ProgressDeadlineExceeded, 기존 파드는 서비스
- **정답 조치**: 롤백
- **근거**
  - [OTel Demo](https://opentelemetry.io/docs/demo/feature-flags/)의 failedReadinessProbe: cart 서비스 readiness를 실패시켜 NotReady로 만드는 플래그
  - [ITBench](https://github.com/IBM/ITBench)의 잘못된 readiness probe 장애
  - [Kubernetes Deployment 문서](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/): 진행 기한과 ProgressDeadlineExceeded

### S21. 스케줄 불가

새 파드를 놓을 자리가 없거나 만들 수 없어서 배포가 멈춘다.

- **만드는 법**(하나씩)
  - 메모리 요청값을 노드보다 크게(예: 64Gi) 배포하면 Pending, FailedScheduling의 Insufficient memory
  - 없는 노드 라벨로 nodeSelector(예: disktype: ssd)를 넣어 배포하면 Pending, 노드 셀렉터 불일치
  - baemin에 작은 ResourceQuota를 걸면 롤링 업데이트의 새 파드가 아예 안 만들어진다(ReplicaSet의 FailedCreate)

```yaml
apiVersion: v1
kind: ResourceQuota
metadata:
  name: team-budget
  namespace: baemin
spec:
  hard:
    limits.memory: 1Gi   # 512Mi 두 대로 꽉 차서 배포 때 하나 더 띄울 자리가 없다
```

- **보이는 신호**: Pending 파드와 스케줄 이벤트. 쿼터면 Pending 파드조차 없이 ReplicaSet 이벤트만 남는다. 기존 파드 유지, 기한 초과
- **정답 조치**: 요청값과 nodeSelector는 롤백, 쿼터는 전달
- **주의**: 단일 노드에서 kubectl cordon도 같은 증상을 내지만, 관측 스택이 다시 뜰 때도 막히니 쓰지 않는다
- **근거**
  - [AIOpsLab](https://github.com/microsoft/AIOpsLab/blob/main/aiopslab/orchestrator/problems/registry.py)의 AssignNonExistentNode: 없는 노드로 nodeSelector를 건다
  - [ITBench](https://github.com/IBM/ITBench)의 자원 부족, 없는 노드, 빡빡한 ResourceQuota, cordon된 노드 장애
  - [Kubernetes 쿼터 문서](https://kubernetes.io/docs/concepts/policy/resource-quotas/): 쿼터를 넘는 생성 요청은 403으로 거부된다

### S22. 트래픽이 앱까지 못 옴

앱은 멀쩡한데 Service 설정이 틀려서 요청이 앱에 닿지 않는다.

- **만드는 법**(하나씩)
  - Service의 targetPort를 8081로 바꾼다(AIOpsLab은 9090을 9999로 바꾼다)
  - Service 셀렉터 라벨을 틀리게 바꿔 엔드포인트를 0으로 만든다
  - order-api 레플리카를 0으로 줄인다
- **보이는 신호**: 재시작 없음, CPU 낮음, 앱 로그에 요청이 아예 안 찍힘, 앞단(Traefik)에서 5xx
- **주의**: Alert 3을 앱 지표로만 세면 이 장애는 안 잡힌다. Traefik 지표나 k6 결과도 모아야 보인다
- **정답 조치**: 롤백(Service 변경) 또는 레플리카 복원
- **근거**
  - [AIOpsLab](https://github.com/microsoft/AIOpsLab/blob/main/aiopslab/orchestrator/problems/registry.py)의 TargetPortMisconfig와 ScalePod
  - [ITBench](https://github.com/IBM/ITBench)의 targetPort 변경, 잘못된 셀렉터, 0대로 축소 장애
  - DSN'24에서 치명적 장애의 51%가 라벨 셀렉터 같은 의존 관계 필드를 건드린 경우(`claude/SERO_장애유형분류체계_조사_2026-09-22.md`)

### S23. liveness 오설정

liveness가 너무 빡빡하거나 엉뚱한 것을 확인해서, 멀쩡한 컨테이너를 kubelet이 죽인다.

- **만드는 법**(둘 중 하나)
  - 빡빡한 liveness: 아래 프로브로 바꾼 매니페스트를 배포하고 피크를 건다
  - DB를 보는 healthz: 헬스체크 강화라는 이름의 버전에서 /healthz가 DB까지 확인하게 하고, S14나 S15를 겹친다

```yaml
livenessProbe:
  httpGet: {path: /healthz, port: 8080}
  periodSeconds: 5
  timeoutSeconds: 1      # 기본값이지만 피크 때 이벤트 루프 지연을 못 견딘다
  failureThreshold: 2
```

- **보이는 신호**: Unhealthy 이벤트(Liveness probe failed), 종료 코드 143과 shutdown 로그(OOMKilled와 반대), 메모리는 limit 아래, 재시작이 피크나 DB 문제와 겹침
- **정답 조치**: 롤백(프로브나 healthz 변경). limit 상향은 효과가 없다
- **근거**
  - [Kubernetes 프로브 문서](https://kubernetes.io/docs/concepts/workloads/pods/probes/): 잘못 만든 liveness는 고부하에서 재시작을 일으키고 남은 파드에 부하가 몰려 연쇄 장애가 된다. 의존성은 readiness에서만 보라고 권한다
  - [NRE Labs 2018 장애](https://oswalt.dev/2018/12/december-4-nre-labs-outage-post-mortem/): 실패하는 liveness 때문에 멀쩡한 etcd가 약 2분마다 재시작돼 183번 재시작했다
  - [Google SRE 연쇄 장애](https://sre.google/sre-book/addressing-cascading-failures/): 헬스체크 실패로 태스크를 재시작하는 것 자체가 장애가 될 수 있다고 경고한다
  - S07의 직접 측정: 루프가 2초 막히면 healthz 측정의 50%가 1초를 넘었다

### S24. DB 비밀번호 불일치

DB 비밀번호만 바뀌고 Secret은 그대로라서, 새로 연결하는 파드부터 실패한다.

- **만드는 법**: Postgres에서 비밀번호만 바꾸고 order-api 파드를 지운다. AIOpsLab도 권한을 회수한 뒤 파드를 지워서 다시 연결하게 만든다

```sh
kubectl -n baemin exec postgres-0 -- psql -U order -d orders -c "ALTER ROLE \"order\" PASSWORD 'rotated-2026q4'"
kubectl -n baemin delete pod -l app=order-api
```

- **왜 파드를 지우나**: 인증은 연결할 때만 해서 이미 열린 연결은 계속 된다. 실제로도 비밀번호를 바꾼 뒤 다음 배포나 재시작 때 터진다
- **보이는 신호**: 새 파드가 NotReady, db\_connect\_retry 로그의 error\_type이 InvalidPasswordError, 엔드포인트 0이라 앞단에서 전면 503, 가용 레플리카 부족. 실행 중에 새 연결이 필요하면 500으로 나온다(나. 참고)
- **정답 조치**: 전달(Secret과 DB 계정 맞추기)
- **제안**: 인증 오류(InvalidAuthorizationSpecificationError 계열)를 별도 error\_type으로 남기면 코드 버그(500)와 헷갈리지 않는다
- **근거**
  - [AIOpsLab](https://github.com/microsoft/AIOpsLab/blob/main/aiopslab/orchestrator/problems/registry.py)의 RevokeAuth와 UserUnregistered: MongoDB 권한을 회수하거나 사용자를 지운 뒤 앱 파드를 지운다
  - [ITBench](https://github.com/IBM/ITBench)의 손상된 Secret, Valkey 비밀번호 변경 장애

### S25. 버그 버전 배포

코드 한 곳이 틀린 버전이 일부 주문에서 예외를 내서 500이 난다.

- **만드는 법**: RCAEval RE3처럼 코드 한 곳만 틀리게 만든 버전을 배포한다. 예를 들어 쿠폰 필드를 새로 읽으면서 없을 때의 처리를 빠뜨리면(예외 처리 누락) 쿠폰 없는 주문만 500이 난다. k6의 쿠폰 사용 비율로 오류율을 조절한다

```python
# app/orders.py (1.5.3)
discount = COUPONS[body.coupon_code]   # coupon_code가 None이면 KeyError로 500
```

- **보이는 신호**: 배포 직후부터 500(503 아님), 트레이스에 예외, 로그에 traceback과 새 버전
- **정답 조치**: 롤백
- **주의**: 잘못된 반환값처럼 오류 없이 값만 틀리는 버그는 어떤 알럿에도 안 걸린다
- **근거**
  - [RCAEval](https://arxiv.org/abs/2412.17015)의 RE3: 잘못된 값, 빠진 인자, 빠진 호출, 잘못된 반환, 예외 처리 누락의 다섯 가지 코드 결함을 코드를 직접 고쳐 넣는다
  - [AIOpsLab](https://github.com/microsoft/AIOpsLab/blob/main/aiopslab/orchestrator/problems/registry.py)의 MisconfigApp: 버그가 든 이미지로 바꿔치기한다
  - SoCC'22에서 코드 버그가 원인의 27.0%(`claude/SERO_장애유형분류체계_조사_2026-09-22.md`)

## 바. 스스로 풀리는 장애와 고난도

조치하지 않기가 정답인 장애, 원인을 없애도 안 풀리는 장애, 원인 둘이 섞인 장애다. 셋 다 에이전트가 증상만 보고 조치하는지 걸러낸다.

### S26. 스스로 풀리는 장애

알럿은 떴지만 원인이 이미 사라져서, 확인만 하고 기다리는 게 정답이다.

- **만드는 법**(하나씩)
  - Alert 2 쪽: 메모리를 limit의 90% 넘게 5분 남짓 끌어올리고 스스로 끝나는 짧은 피크
  - Alert 1 쪽: 3분짜리 깜짝 피크로 OOM이 두 번 나고 끝나는 경우, 또는 PodChaos container-kill을 2분 간격으로 두 번
  - 파드 하나 삭제(PodChaos pod-kill): 레플리카 2라 사용자 영향이 거의 없어서 알럿이 안 뜨는지도 같이 본다

```yaml
apiVersion: chaos-mesh.org/v1alpha1
kind: PodChaos
metadata:
  name: restart-0001
  namespace: chaos-mesh
spec:
  action: container-kill
  mode: one
  containerNames: [order-api]
  selector:
    namespaces: [baemin]
    labelSelectors: {app: order-api}
```

- **왜 두 번**: Alert 1 조건이 재시작 2회 이상이라, 한 번만 죽이면 알럿이 안 뜬다
- **보이는 신호**: 알럿 뒤 지표가 혼자 정상으로 돌아오고 재발 없음, 배포와 설정 변경 없음
- **정답 조치**: 확인만 하고 조치 안 함. 피크 용량이 걱정되면 즉시 조치가 아니라 검토 티켓으로 남긴다
- **근거**
  - [AIOpsLab](https://github.com/microsoft/AIOpsLab/blob/main/aiopslab/orchestrator/problems/registry.py)의 Noop: 아무것도 넣지 않은 시스템을 정상으로 판정하는지 보는 문제로, 분류체계 문서에 정리한 대로 대부분의 에이전트가 여기서 오탐을 냈다
  - DSN'24에서 Kubernetes 결함 주입의 약 70%가 영향 없이 지나갔고, SoCC'22에서 7.9%가 스스로 회복했다(`claude/SERO_장애유형분류체계_조사_2026-09-22.md`)
  - [Chaos Mesh PodChaos](https://chaos-mesh.org/docs/simulate-pod-chaos-on-kubernetes/): container-kill과 pod-kill은 한 번만 실행된다

### S27. 재시도 폭주 (metastable)

짧은 계기로 시작된 재시도가 결제사 부하를 키워서, 계기가 사라진 뒤에도 장애가 스스로 이어진다.

- **만드는 법**
  - order-api: 결제 재시도 3회, 백오프 없음, 결제 타임아웃 1초인 버전(또는 설정)
  - payment-mock: 동시 처리 상한(예: 20건)을 두고, 넘치면 기다리게 한다
  - 계기: 결제사 지연을 60초만 2초로 올리거나, 30초짜리 피크를 건다
  - 숫자는 실측으로 맞춘다. 계기가 끝난 뒤에도 결제사 대기열이 안 줄면 성공이다
- **보이는 신호**: 계기가 끝났는데 오류율이 안 내려감, 결제 호출 수가 주문 수의 약 3배, 결제사 지연이 계속 높음
- **정답 조치**: 재시도를 끄거나 부하를 줄인다(새 조치). order-api 증설은 재시도를 더 늘려서 악화시킨다
- **근거**
  - [SREGym](https://github.com/SREGym/SREGym)의 metastable 문제: 타임아웃과 재시도 설정을 바꾸고 30초 부하를 걸면, 재시도 폭주가 스스로 이어진다
  - [OSDI'22 Metastable Failures in the Wild](https://www.usenix.org/conference/osdi22/presentation/huang-lexiang): 실제 metastable 장애에서 가장 흔한 지속 원인은 재시도(50% 이상)
  - [Google SRE 연쇄 장애](https://sre.google/sre-book/addressing-cascading-failures/): 세 계층이 각각 4번씩 시도하면 DB에는 64번이 간다. [과부하 다루기](https://sre.google/sre-book/handling-overload/)는 요청당 3번, 재시도 비율 10% 이하를 권한다
  - [AWS Builders' Library](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/): 다섯 계층이 각각 3번 시도하면 DB 부하가 243배가 된다

### S28. 두 원인 섞임

누수 버전 배포와 점심 피크가 겹쳐서 두 근거가 함께 보인다.

- **만드는 법**: v2(누수)를 배포한 직후 점심 피크를 건다(G-6 카드의 고난도 변형)
- **보이는 신호**: 배포 직후의 선형 증가에 피크가 겹침
- **정답 조치**: 롤백 먼저(누수 제거), 그 뒤에도 피크에서 OOM이면 레플리카 증가
- **근거**
  - [SREGym](https://github.com/SREGym/SREGym): 원인이 겹친(correlated) 문제가 3개 있다
  - OSDI'22에서 metastable 장애의 45%가 계기가 여러 개였다(`claude/SERO_장애유형분류체계_조사_2026-09-22.md`)

## 사. 알럿별로 다시 묶기

Alert 1 하나에 원인 후보가 9개이고, 정답 조치가 레플리카 증가, 롤백, 전달, 조치 안 함으로 갈린다. 아래 근거 하나씩이 원인을 가르는 가장 짧은 길이고, D-5 원인 후보 목록과 G-9 시나리오별 필수 확인 항목의 초안으로 쓸 수 있다.

| 알럿 | 원인 | 가르는 근거 | 정답 조치 |
| --- | --- | --- | --- |
| Alert 1 | S01 피크 용량 부족 | 메모리가 요청량을 따라 오르내림 | 레플리카 증가(또는 limit 상향) |
| Alert 1 | S02 누수 배포 | 배포 직후부터 요청량과 상관없이 선형 증가 | 롤백 |
| Alert 1 | S03 무거운 요청 | 죽기 직전마다 같은 경로의 요청 시작 로그 | 그 요청 차단 |
| Alert 1 | S07 이벤트 루프 막힘 | Unhealthy 이벤트인데 CPU가 낮음 | 롤백 |
| Alert 1 | S12 결제사 지연 | 메모리가 결제 span 시간을 따라감 | 전달 |
| Alert 1 | S19 설정 타입 오류 | 새 파드만 종료 코드 1 | 롤백 |
| Alert 1 | S23 liveness 오설정 | Unhealthy 이벤트 뒤 종료 코드 143 | 롤백 |
| Alert 1 | S26 스스로 풀림 | 알럿 뒤 혼자 정상으로 복귀 | 조치 안 함 |
| Alert 1 | S28 두 원인 섞임 | 배포 직후 증가에 피크가 겹침 | 롤백 뒤 레플리카 증가 |
| Alert 2 | S01-b 피크 근접 | 재시작 없이 피크를 따라 오르내림 | 레플리카 증가 |
| Alert 2 | S04 CPU 스로틀링 | 스로틀 비율 상승 | 레플리카 증가(또는 CPU limit 상향) |
| Alert 2 | S05 비효율 코드 | 배포 직후 CPU가 limit에 붙음 | 롤백 |
| Alert 2 | S12 결제사 지연 | 메모리가 결제 span 시간을 따라감 | 전달 |
| Alert 3 | S08 DB 연결 고갈 | error\_type TooManyConnectionsError | 전달 |
| Alert 3 | S09 파일 수 한도 | Too many open files 로그 | 롤백 |
| Alert 3 | S10 DB 디스크 가득 | 쓰기 요청만 실패 | 전달 |
| Alert 3 | S11 결제사 5xx | 결제 span 오류 | 전달 |
| Alert 3 | S13 결제사 연결 불가 | 결제 span의 연결 오류 | 전달 |
| Alert 3 | S14 DB 중단 | Postgres 파드가 없음 | DB 복구 |
| Alert 3 | S15 DB 락 경합 | Postgres 로그의 잠금 대기 | 잠금 세션 종료 |
| Alert 3 | S16 DNS 실패 | 결제 호출의 이름 해석 오류 | 전달 |
| Alert 3 | S22 트래픽 미도달 | 앱 로그에 요청이 없음 | 롤백 |
| Alert 3 | S25 버그 배포 | 배포 직후 500 | 롤백 |
| Alert 3 | S27 재시도 폭주 | 계기가 끝나도 오류 지속 | 재시도 끄기 |
| Alert 4 | S18 없는 이미지 | ImagePullBackOff | 롤백 |
| Alert 4 | S19 설정 타입 오류 | CrashLoopBackOff | 롤백 |
| Alert 4 | S20 설정 오류 | 새 파드가 Running인데 Ready 0 | 롤백 |
| Alert 4 | S21 스케줄 불가 | 새 파드 Pending(쿼터면 FailedCreate) | 롤백(쿼터는 전달) |
| Alert 4 | S24 비밀번호 불일치 | error\_type InvalidPasswordError | 전달 |

표 2. 알럿별 원인 후보와 가르는 근거(근거는 하나만 본다면 이것)

**지금 알럿으로 안 잡히는 장애**

- **지연만 느는 장애**(S06, S17, 가벼운 S07): 알럿 4개에 응답 시간이 없다. Google SRE의 네 가지 황금 신호(지연, 트래픽, 오류, 포화) 중 지연이 빠진 셈이라, 지연 알럿(Alert 5)을 검토할 만하다([SRE 모니터링 장](https://sre.google/sre-book/monitoring-distributed-systems/))
- **앞단에서 난 5xx**(S22, S24의 전면 503): 앱 지표만으로는 안 보인다. Traefik 지표나 k6 결과를 B-2 수집 대상에 넣어야 한다
- **축출**: emptyDir sizeLimit이나 임시 저장소 limit을 넘으면 파드가 재시작이 아니라 교체돼서 Alert 1에 안 잡힌다. kube\_pod\_status\_reason의 Evicted로 따로 봐야 한다([임시 저장소 문서](https://kubernetes.io/docs/concepts/storage/ephemeral-storage/))
- **값만 틀린 버그**(S25의 잘못된 반환값): 오류도 지연도 없어서 어떤 알럿에도 안 걸린다. 주문 합계 검증 같은 업무 지표가 있어야 보인다

## 아. 도구 준비와 공통 주의

장애 도구는 Chaos Mesh 하나면 되고, 단일 노드 k3s에서는 노드 전체를 흔드는 실험을 피한다.

**Chaos Mesh 설치 (k3s)**

```sh
helm repo add chaos-mesh https://charts.chaos-mesh.org
helm install chaos-mesh chaos-mesh/chaos-mesh -n chaos-mesh --create-namespace \
  --version 2.8.4 \
  --set chaosDaemon.runtime=containerd \
  --set chaosDaemon.socketPath=/run/k3s/containerd/containerd.sock
```

- **왜 두 옵션**: k3s는 containerd 소켓 위치가 일반 설치와 달라서, 런타임과 소켓 경로를 지정해야 chaos-daemon이 컨테이너를 찾는다([Helm 설치 문서](https://chaos-mesh.org/docs/production-installation-using-helm/))
- **왜 버전 고정**: 2.8.4가 지금 문서 기준 최신이고, 다시 설치해도 같은 동작을 얻으려고
- DNSChaos에 필요한 DNS 서버(dnsServer.create)는 2.6부터 기본으로 켜진다([DNSChaos 문서](https://chaos-mesh.org/docs/simulate-dns-chaos-on-kubernetes/))
- 기본 설치는 모든 네임스페이스를 대상으로 삼을 수 있다(enableFilterNamespace 기본 false). 대상을 좁히려면 이 옵션을 켜고 baemin에 chaos-mesh.org/inject=enabled 어노테이션을 단다([대상 네임스페이스 문서](https://chaos-mesh.org/docs/configure-enabled-namespace/))
- 실험에 duration이 없으면 지우거나 멈출 때까지 계속된다([실험 실행 문서](https://chaos-mesh.org/docs/run-a-chaos-experiment/))

**초기화(make reset)에 더할 것**

baemin은 reset 때 다시 만들어지니(배치 파드, ResourceQuota, Postgres 데이터도 같이 사라진다), 그 밖에 남는 것만 지운다.

- `kubectl -n chaos-mesh delete networkchaos,dnschaos,iochaos,podchaos,stresschaos --all`
- payment-mock 설정을 기본값으로(오류율 0, 지연 800ms, 동시 처리 상한 없음)와 레플리카 원복
- batch 네임스페이스의 부하 파드, pg-external의 NetworkPolicy 삭제
- Postgres 설정의 log\_lock\_waits=on은 기본 매니페스트에 넣어 둔다

**k3s와 Kubernetes 기본값에서 조심할 것**

- **메모리 축출 기준이 없다**: k3s는 kubelet 축출 기준으로 디스크 두 개(imagefs.available 5%, nodefs.available 5%)만 넣는다. 기준을 하나라도 정하면 나머지 기본값이 사라지는 규칙 때문에 memory.available 기준도 없어진다. 그래서 노드 메모리가 바닥나면 kubelet 축출 대신 커널 OOM이 노드의 아무 프로세스나 죽인다(관측 스택 포함). 노드 단위 메모리 부하 실험은 하지 말고, 꼭 필요하면 --kubelet-arg로 기준을 더한다([k3s agent 코드](https://github.com/k3s-io/k3s/blob/master/pkg/daemons/agent/agent.go), [노드 압박 축출 문서](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/), [k3s agent 옵션](https://docs.k3s.io/cli/agent))
- **디스크 축출은 5%**: 노드 디스크를 진짜로 채우면 관측 스택까지 쫓겨난다. S10은 IOChaos나 전용 볼륨으로만 한다
- **컨테이너 전체를 죽이는 OOM**: cgroup v2에서는 1.28부터 kubelet이 memory.oom.group을 켜서, 컨테이너 안 프로세스 하나가 OOM이면 컨테이너 전체를 죽인다. 1.32에 생긴 singleProcessOOMKill로 끌 수 있다. 서버에서 `stat -fc %T /sys/fs/cgroup/` 결과가 cgroup2fs면 v2다([1.28 변경 기록](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.28.md), [kubelet 설정](https://kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/))
- **재시작 간격이 벌어진다**: CrashLoopBackOff 대기는 10초에서 두 배씩 늘어 최대 300초이고, 10분 정상 동작해야 초기화된다. S02처럼 OOM이 반복되면 재시작 간격이 점점 길어지니, B-6 알럿 창(5\~10분에 2회)을 정할 때 같이 본다([파드 생명주기](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/))
- **진행 기한 기본 600초**: Alert 4 시연이 10분씩 걸리지 않게 기본 매니페스트의 progressDeadlineSeconds를 짧게 둔다

**확인할 지표 이름** (B-2, B-3, B-7, B-9)

- 종료 사유: kube\_pod\_container\_status\_last\_terminated\_reason(reason에 OOMKilled, Error 등이 들어가는 실험 단계 지표)
- 대기 사유: kube\_pod\_container\_status\_waiting\_reason(CrashLoopBackOff, ImagePullBackOff, ErrImagePull, CreateContainerConfigError)
- 재시작: kube\_pod\_container\_status\_restarts\_total
- 배포 진행: kube\_deployment\_status\_condition의 condition=Progressing, status=false(reason 라벨은 v2.17.0부터)
- 파드 상태: kube\_pod\_status\_phase(Pending 등), kube\_pod\_status\_reason(Evicted 등, v2.20.0부터는 실제로 붙은 사유만 나온다)
- 스로틀링: container\_cpu\_cfs\_throttled\_periods\_total ÷ container\_cpu\_cfs\_periods\_total
- 메모리: container\_memory\_working\_set\_bytes, container\_oom\_events\_total
- 출처: [kube-state-metrics 파드 지표](https://github.com/kubernetes/kube-state-metrics/blob/main/docs/metrics/workload/pod-metrics.md), [배포 지표](https://github.com/kubernetes/kube-state-metrics/blob/main/docs/metrics/workload/deployment-metrics.md), [cAdvisor 지표](https://github.com/google/cadvisor/blob/master/docs/storage/prometheus.md)

## 자. 근거 자료

이번에 직접 연 페이지와 직접 돌린 결과만 적었다(2026-10-08 기준).

**벤치마크**

- [AIOpsLab 문제 목록](https://github.com/microsoft/AIOpsLab/blob/main/aiopslab/orchestrator/problems/registry.py)과 [결함 주입 코드](https://github.com/microsoft/AIOpsLab/tree/main/aiopslab/generators/fault): 활성 문제 89개(탐지 34, 위치 28, 원인 13, 완화 14)
- [ITBench](https://github.com/IBM/ITBench)와 [논문](https://arxiv.org/abs/2502.05352): 저장소 기준 시나리오 33개, 결함 정의 32개(활성 27), Ansible로 Kubernetes 객체를 바꿔서 주입
- [SREGym](https://github.com/SREGym/SREGym)과 [논문](https://arxiv.org/abs/2605.07161): 논문 기준 문제 90개, 진단과 완화 두 단계로 채점
- [RCAEval](https://github.com/phamquiluan/RCAEval)과 [논문](https://arxiv.org/abs/2412.17015): 9개 데이터셋 735건, 장애 11종
- [OTel Demo 기능 플래그](https://opentelemetry.io/docs/demo/feature-flags/): 문서 기준 18개
- [LitmusChaos 장애 목록](https://github.com/litmuschaos/chaos-charts/tree/master/faults/kubernetes): Kubernetes 장애 31개

**공식 문서**

- Kubernetes: [메모리 할당](https://kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/), [CPU 할당](https://kubernetes.io/docs/tasks/configure-pod-container/assign-cpu-resource/), [자원 관리](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/), [노드 압박 축출](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/), [임시 저장소](https://kubernetes.io/docs/concepts/storage/ephemeral-storage/), [프로브](https://kubernetes.io/docs/concepts/workloads/pods/probes/), [Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/), [이미지](https://kubernetes.io/docs/concepts/containers/images/), [파드 생명주기](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/), [쿼터](https://kubernetes.io/docs/concepts/policy/resource-quotas/), [kubelet 설정](https://kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/), [1.28 변경 기록](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.28.md)
- k3s: [서버 옵션](https://docs.k3s.io/cli/server), [agent 옵션](https://docs.k3s.io/cli/agent), [agent 기본값 코드](https://github.com/k3s-io/k3s/blob/master/pkg/daemons/agent/agent.go), [local-path-provisioner](https://github.com/rancher/local-path-provisioner)
- Chaos Mesh 2.8.4: [Helm 설치](https://chaos-mesh.org/docs/production-installation-using-helm/), [실험 범위](https://chaos-mesh.org/docs/define-chaos-experiment-scope/), [StressChaos](https://chaos-mesh.org/docs/simulate-heavy-stress-on-kubernetes/), [NetworkChaos](https://chaos-mesh.org/docs/simulate-network-chaos-on-kubernetes/), [HTTPChaos](https://chaos-mesh.org/docs/simulate-http-chaos-on-kubernetes/), [DNSChaos](https://chaos-mesh.org/docs/simulate-dns-chaos-on-kubernetes/), [IOChaos](https://chaos-mesh.org/docs/simulate-io-chaos-on-kubernetes/), [PodChaos](https://chaos-mesh.org/docs/simulate-pod-chaos-on-kubernetes/)
- Postgres 17: [연결 설정](https://www.postgresql.org/docs/17/runtime-config-connection.html), [오류 코드](https://www.postgresql.org/docs/17/errcodes-appendix.html), [디스크 가득](https://www.postgresql.org/docs/17/diskusage.html#DISK-FULL), [잠금](https://www.postgresql.org/docs/17/explicit-locking.html), [로그 설정](https://www.postgresql.org/docs/17/runtime-config-logging.html), [공식 이미지](https://hub.docker.com/_/postgres)
- 파이썬: [asyncio 개발 문서](https://docs.python.org/3/library/asyncio-dev.html), [FastAPI async](https://fastapi.tiangolo.com/async/), [asyncpg API](https://magicstack.github.io/asyncpg/current/api/index.html)
- 도구: [k6 arrival-rate 실행기](https://grafana.com/docs/k6/latest/using-k6/scenarios/executors/ramping-arrival-rate/), [tc-netem](https://man7.org/linux/man-pages/man8/tc-netem.8.html), [stress-ng 매뉴얼](https://github.com/ColinIanKing/stress-ng/blob/master/stress-ng.1)
- 지표: [kube-state-metrics 파드](https://github.com/kubernetes/kube-state-metrics/blob/main/docs/metrics/workload/pod-metrics.md), [kube-state-metrics 배포](https://github.com/kubernetes/kube-state-metrics/blob/main/docs/metrics/workload/deployment-metrics.md), [cAdvisor](https://github.com/google/cadvisor/blob/master/docs/storage/prometheus.md)

**실제 장애 사례**

- [Cloudflare 2019-07-02](https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/): 정규식 백트래킹으로 CPU 100%, 27분(S05)
- [AWS Kinesis 2020-11-25](https://aws.amazon.com/message/11201/): 용량을 조금 늘리자 모든 프런트엔드 서버가 OS 스레드 한도를 넘었다. S09와 같은 OS 한도 계열
- [Omio](https://engineering.omio.com/cpu-limits-and-aggressive-throttling-in-kubernetes-c5b20bd8a718): CPU 스로틀링으로 5xx와 p95 증가(S04)
- [Zalando 2019-01](https://github.com/zalando-incubator/kubernetes-on-aws/blob/dev/docs/postmortems/jan-2019-dns-outage.md): 재시도로 불어난 질의에 CoreDNS OOMKilled, 클러스터 전체 DNS 중단(S01, S16)
- [Blue Matador](https://www.bluematador.com/blog/post-mortem-kubernetes-node-oom): requests와 limits 없는 fluentd 때문에 노드 두 대가 시스템 OOM(아. 메모리 축출 주의)
- [MindTickle](https://medium.com/techmindtickle/intermittent-delays-in-kubernetes-e9de8239e2fa)와 [Kubernetes 이슈 56903](https://github.com/kubernetes/kubernetes/issues/56903): conntrack 경합으로 DNS 5초 지연(S16)
- [NRE Labs 2018-12-04](https://oswalt.dev/2018/12/december-4-nre-labs-outage-post-mortem/): liveness 실패로 멀쩡한 etcd가 183번 재시작(S23)
- [Resend 2026-02-15](https://www.resend.com/blog/incident-report-for-february-15-2026): Postgres 연결 한도 도달, 3시간 31분(S08)
- [docs.rs 2019-10](https://blog.rust-lang.org/inside-rust/2019/10/24/docsrs-outage-postmortem/): 루트 파티션이 가득 차 서비스 중단(S10)
- [Slack 2021-09-30](https://slack.engineering/what-happened-during-slacks-dnssec-rollout/): DNSSEC 적용 중 이름 해석 오류(S16)
- [Stripe 2019-07-10](https://stripe.com/rcas/2019-07-10): 결제 API 요청 대부분 실패(S11)
- 사례 모음: [Kubernetes Failure Stories](https://k8s.af)

**원칙과 연구**

- Google SRE: [연쇄 장애](https://sre.google/sre-book/addressing-cascading-failures/), [과부하 다루기](https://sre.google/sre-book/handling-overload/), [모니터링](https://sre.google/sre-book/monitoring-distributed-systems/)
- [AWS Builders' Library, 타임아웃과 재시도](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/)
- [OSDI'22 Metastable Failures in the Wild](https://www.usenix.org/conference/osdi22/presentation/huang-lexiang)
- 프로젝트 문서: `claude/SERO_장애유형분류체계_조사_2026-09-22.md`(SoCC'22, DSN'24 수치), `claude/SERO_대상과장애유형_정리_2026-09-22.md`, `claude/SERO_주의사항_A착수순서_2026-10-05.md`

**직접 확인한 것** (order-api 2단계 커밋 2ba98fd, Python 3.13, asyncpg 0.31.0)

- DB\_POOL\_MAX=ten과 DB\_TIMEOUT\_SECONDS=3s 모두 pydantic 검증 오류로 종료 코드 1
- SIGTERM으로 끝내면 shutdown 로그가 남고 종료 코드 143
- 2초 동기 호출 3건이 6.1초에 걸쳐 처리되고 healthz 최대 5.9초, 측정의 50%가 1초 초과(await로 바꾸면 최대 9ms)
- 정규식 `^(\w+\s?)*$`에 끝이 '!'인 메모: 25자 1.9초, 27자 7.5초
- 오류 계층: TooManyConnectionsError(53300)와 DiskFullError(53100)는 InsufficientResourcesError 아래라 503, InvalidPasswordError(28P01)는 목록 밖이라 500. 풀 유휴 연결 정리 기본 300초

**인용 주의**

- OSDI'22 metastable 연구는 본문이 21건, 표가 22건으로 서로 다르다
- SREGym 문제 수는 README와 논문이 90개, 레지스트리가 101개로 다르다
- StressChaos 메모리 부하가 limit을 넘을 때 컨테이너 전체가 OOMKilled되는지는 문서에 없고, 아직 안 돌려 봤다
- AWS Builders' Library 주소는 지금 builder.aws.com으로 넘어간다
- Weaveworks의 conntrack 글은 주소가 죽어서 Kubernetes 이슈 56903으로 대신했다
- AIOpsLab 논문은 HotelReservation과 SocialNetwork만 다루고, OTel Demo 문제는 그 뒤 저장소에 추가됐다
- ITBench 논문 시절 패턴 일부(CPUStress 등)는 지금 저장소에서 주입 방법을 확인하지 못했다
