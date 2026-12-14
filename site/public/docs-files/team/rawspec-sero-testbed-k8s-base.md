
## 현재 스펙 <!-- spec -->

# k8s/base

직접 적용하지 않고 `k8s/local`과 `k8s/server`에서 불러 쓴다.

## 리소스
* 네임스페이스 `baemin`, `pg-external`, `observability`. 에이전트는 baemin만 본다.
* configMapGenerator `order-api-config`(ns baemin). 이름 뒤에 내용 해시가 붙어 값을 바꾸면 새 ConfigMap과 새 배포 버전이 생긴다. 그래서 롤백하면 설정도 같이 되돌아간다 (S19).
  * `PAYMENT_URL=http://payment-mock.pg-external.svc.cluster.local:8090`
  * `PAYMENT_TIMEOUT_SECONDS=5`
  * `DB_POOL_MAX=10`
  * `DB_TIMEOUT_SECONDS=3`
  * `LOG_LEVEL=INFO`

## order-api (ns baemin)
* Secret `order-api-db` (`url`), Service `order-api` 8080.
* Ingress `order-api`: `ingressClassName: traefik`, path `/`, 어노테이션 `traefik.ingress.kubernetes.io/router.entrypoints: web`. 80(web)으로만 받는다. 공용 서버는 443을 IP 제한 없이 열기 때문에, 막지 않으면 모르는 요청이 443으로 order-api에 들어와 로그와 지표에 섞인다.
* Deployment: `replicas: 2`, `progressDeadlineSeconds: 180`, RollingUpdate `maxUnavailable: 0`, `maxSurge: 1`. 이미지 `sero-order-api`.
* env `DATABASE_URL`(Secret), `POD_NAME`(파드 이름).
* readinessProbe `/readyz`(DB까지 확인, initialDelaySeconds 2, periodSeconds 5, timeoutSeconds 3, failureThreshold 2). livenessProbe `/healthz`(periodSeconds 10, timeoutSeconds 5, failureThreshold 3).
* resources: requests cpu 100m / memory 128Mi, limits cpu "1" / memory 512Mi.
* 평시는 버티고 피크는 못 버티게 잡은 값이다. 시나리오 중 레플리카와 메모리 limit을 바꾸지 않는다.

## Postgres (ns baemin)
* Secret `postgres-auth`, Service `postgres` 5432, StatefulSet `postgres`(replicas 1, 이미지 `postgres:17-alpine`).
* args `-c log_lock_waits=on` (S15 근거). readinessProbe `pg_isready -U order -d orders` (S14 근거).
* `PGDATA=/var/lib/postgresql/data/pgdata`. volumeClaimTemplates `data` 1Gi.
* resources: requests cpu 100m / memory 128Mi, limits cpu "1" / memory 512Mi.

## payment-mock (ns pg-external)
* Service `payment-mock` 8090, Deployment replicas 1, strategy `Recreate`. 장애 설정이 프로세스 메모리에만 있어 늘 1개만 뜬다.
* 이미지 `sero-payment-mock`. readiness와 liveness `/healthz`.
* resources: requests cpu 50m / memory 64Mi, limits cpu 500m / memory 256Mi.

## 변경 이력 <!-- changelog -->

- 2026-11-03 · [push 86751ac..86751ac](https://github.com/team-sero/sero-testbed/commit/86751ac06952d63f722bd7c96fa141f2dc08e2f2) `86751ac06952` — order-api Ingress에 `traefik.ingress.kubernetes.io/router.entrypoints: web` 어노테이션을 달아 80(web)으로만 받게 했다. (결정 배경: `raw/sero-testbed/pushes/86751ac-86751ac`)
- 2026-10-18 · [push bbfaf71..479673f](https://github.com/team-sero/sero-testbed/commit/479673f6b75d46de78619a0e2bd8727bfd286be7) `479673f6b75d` — 네임스페이스 3개, order-api, Postgres, payment-mock 기본 매니페스트와 order-api-config ConfigMap 생성기를 추가했다. (결정 배경: `raw/sero-testbed/pushes/bbfaf71-479673f`)
