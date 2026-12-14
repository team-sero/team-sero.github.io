
## 현재 스펙 <!-- spec -->

# k6

## k6/orders.js
주문 생성과 조회를 각각 `constant-arrival-rate`로 보낸다. 클러스터 밖(윈도우)에서 돌린다.

### 환경 변수
* `BASE_URL`: 기본 `http://127.0.0.1:8081`
* `CREATE_RATE`: 생성 건/초, 기본 10, 0이면 생성 안 함
* `READ_RATE`: 조회 건/초, 기본 4, 0이면 조회 안 함
* `READ_MAX_VUS`: 동시 조회 상한. 기본은 자동(`ceil(READ_RATE/4)+20`). 서버가 못 따라가면 줄을 세우지 않고 dropped로 버린다.
* `DURATION`: 기본 `5m`
* `SEED_ORDERS`: 시작 시 만들어 둘 주문 수, 기본 50

### 동작
* `setup()`: `READ_RATE>0`이면 10건씩 `http.batch`로 `POST /orders`, 201이면 `order_id`를 모은다. 하나도 못 모으면 예외로 중단한다.
* `createOrder`: `POST /orders`, 체크 `생성 201`. VU는 `preAllocatedVUs=ceil(CREATE_RATE*1.2)+5`, `maxVUs=CREATE_RATE*4+20`.
* `readOrder`: `GET /orders/{order_id}`, 체크 `조회 200`. `preAllocatedVUs=ceil(READ_RATE/20)+5`.
* 요청 타임아웃 3s. User-Agent는 `baemin-app/12.4.0 (Android 14; SM-S921N)`로 앱 요청처럼 보이게 한다.
* 주문 본문: `user_id` u-1~5000, `store_id` s-001~200, `items` 1~3개(`menu_id` m-1~30, `qty` 1~3, `price` 6000~18000). 금액은 결제 한도(100만 원)보다 한참 작다.
* thresholds: 생성 p(95)<2000ms, 실패율 <1%. 조회 p(95)<1000ms, 실패율 <1%.

### 실행 예
* 평시: `k6 run k6/orders.js`
* 피크: `k6 run -e CREATE_RATE=50 -e READ_RATE=21 -e DURATION=3m k6/orders.js`
* 조회만: `k6 run -e READ_RATE=200 -e DURATION=2m k6/orders.js`
* CPU 과부하: `k6 run -e READ_RATE=2200 -e READ_MAX_VUS=40 -e DURATION=5m k6/orders.js`
* k6 숫자는 Mimir에 넣지 않는다.

## 변경 이력 <!-- changelog -->

- 2026-10-18 · [push bbfaf71..479673f](https://github.com/team-sero/sero-testbed/commit/479673f6b75d46de78619a0e2bd8727bfd286be7) `479673f6b75d` — 주문 생성·조회를 초당 정해진 수로 보내는 부하 스크립트 `k6/orders.js`를 추가했다. (결정 배경: `raw/sero-testbed/pushes/bbfaf71-479673f`)
