
## 본문 <!-- body -->

## 무엇을 하나
로컬 k3d에서 장애 시나리오를 재현하고 관측하는 환경이다.
* `k8s/base`: 네임스페이스, order-api, Postgres, payment-mock
* `k8s/observability`: Mimir, Grafana, k8s-monitoring 값, 대시보드 `sero-order-api`
* `k8s/local`: base와 observability를 묶는다. `sero-order-api`, `sero-payment-mock`은 `dev` 태그를 쓴다.
* `k8s/tools`: 임시 웹훅 수신기 `alert-receiver`, 알럿 규칙 `order-api.json`
* `k6/orders.js`: 클러스터 밖(윈도우)에서 도는 부하 스크립트

## 흐름
1. `k3d cluster create sero ... -p "8081:80@loadbalancer"`
2. `k3d image import sero-order-api:dev sero-payment-mock:dev -c sero`
3. `kubectl apply -k k8s/local`, 이어서 `kubectl rollout status deployment/order-api -n baemin --timeout=5m`
4. Alloy, kube-state-metrics, node-exporter는 k8s-monitoring 차트 4.5.3으로 따로 깐다.
5. 알럿 시험: 수신기 올리기, Contact point `sero-webhook` 생성, 규칙 PUT(헤더 `X-Disable-Provenance: true`), k6 실행, 규칙 DELETE.

처음엔 Postgres 이미지를 받느라 1~2분 걸린다. 그동안 주문을 보내면 `503 no available server`가 온다.

## 규칙·한도
네임스페이스:
* `baemin`: order-api, Postgres. 에이전트가 보는 곳.
* `pg-external`: payment-mock. 에이전트는 못 본다.
* `observability`: Mimir, Grafana, Alloy 등.

order-api:
* `replicas: 2`, 메모리 limit 512Mi, CPU limit 1코어. 시나리오 중에는 바꾸지 않는다.
* `progressDeadlineSeconds: 180`, RollingUpdate `maxUnavailable: 0`, `maxSurge: 1`.
* readinessProbe `/readyz`(DB까지), livenessProbe `/healthz`(프로세스만).
* `order-api-config`는 configMapGenerator로 이름에 해시가 붙는다. 값을 바꾸면 새 배포 버전이 생기고 롤백 시 설정도 되돌아간다(S19). 값: `PAYMENT_URL=http://payment-mock.pg-external.svc.cluster.local:8090`, `PAYMENT_TIMEOUT_SECONDS=5`, `DB_POOL_MAX=10`, `DB_TIMEOUT_SECONDS=3`, `LOG_LEVEL=INFO`.

Postgres:
* `postgres:17-alpine`, StatefulSet 1개, `data` 1Gi.
* `-c log_lock_waits=on`(S15 근거). readinessProbe `pg_isready -U order -d orders`(S14 근거).
* `PGDATA=/var/lib/postgresql/data/pgdata`.

payment-mock: replicas 1, strategy `Recreate`. requests cpu 50m / memory 64Mi, limits cpu 500m / memory 256Mi.

관측:
* 수집 주기 15초(`global.scrapeInterval`, 데이터 소스 `timeInterval`). Mimir 7일 보관.
* Mimir는 모놀리식 StatefulSet이다. ring·memberlist 주소는 127.0.0.1로 고정한다.
* pg-external과 chaos-mesh는 수집에서 뺀다. 세 곳(cadvisor excludeNamespaces, KSM namespacesDenylist, KSM drop 규칙)에서 거른다.
* Grafana DB는 PVC `grafana-data`에 두고 `GF_DATABASE_WAL=true`, `GF_PLUGINS_PREINSTALL_AUTO_UPDATE=false`. CPU limit은 1코어. 교체는 `maxSurge: 0`, `maxUnavailable: 1`.
* 대시보드와 데이터 소스는 파일에서 온다. 화면 수정은 저장되지 않는다.

부하·알럿:
* CPU 과부하: `READ_MAX_VUS=40`으로 동시 요청을 묶는다. 예: `k6 run -e READ_RATE=2200 -e READ_MAX_VUS=40 -e DURATION=5m k6/orders.js`.
* 재시작은 `kill 1`을 2분 간격으로 한 번씩만 친다.
* k6 숫자는 Mimir에 넣지 않는다. User-Agent는 앱처럼 위장한다.
* 알럿 규칙 uid 고정: `order-api-cpu-high`, `order-api-pod-restarting`.
* baemin에 보이는 이름·라벨·버전 설명에 금지어를 쓰지 않는다: oom, leak, inject, scenario, fault, chaos, k6, test.
* 대시보드 제목·설명과 알럿 이름·요약은 증상으로만 쓴다.
* Secret의 DB 비밀번호와 Grafana 관리자 비밀번호는 로컬 시험용이다.

## 다른 영역과의 관계
* payment-mock을 `pg-external`에 배포한다(payment-mock 문서).
* 시나리오 S14, S15, S19와 카드 B-0, B-2, B-10이 근거로 적혀 있다.
* 웹훅 수신기는 받는 쪽 서버(B-10)가 생기면 `kubectl delete -k k8s/tools/alert-receiver`로 지운다.

## 미합의·확인 필요
* 알럿 규칙·웹훅이 수동 절차다. 서버 단계에서 자동화할 계획이 있는가?
* `k8s/local`에 `alert-receiver`가 들어가지 않는다. 의도된 분리인가?
* OrderApiPodRestarting 임계값은 1.5 초과이고 패널 4 임계 색상은 1과 2다. 의도된 차이인가?
* Grafana 홈 대시보드 경로가 실제로 열리는지 확인되지 않았다.
* `GF_PLUGINS_DISABLE_PLUGINS`에 `grafana-postgresql-datasource`가 있다. Postgres를 Grafana에서 직접 볼 계획이 있는가?
* 카드 B-0, B-2, B-10의 정확한 범위는 raw에 없다.
* 직접 커밋 3건이라 리뷰가 없다.

## 확인 필요 <!-- questions -->

- 이 문서는 더 이상 갱신되지 않습니다: 재구성에서 빠짐(다른 문서로 합쳐짐)
