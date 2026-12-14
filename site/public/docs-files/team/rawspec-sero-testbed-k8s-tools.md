
## 현재 스펙 <!-- spec -->

# k8s/tools

시험 도구. `k8s/local`과 따로 올리고 내린다.

## alert-receiver
* Deployment/Service `alert-receiver`(ns observability, 포트 8080). 이미지 `python:3.13-slim`, `runAsNonRoot`, `runAsUser: 10001`.
* `receiver.py`를 ConfigMap `alert-receiver-code`로 넣는다.
* resources: requests cpu 10m / memory 32Mi, limits cpu 100m / memory 64Mi.
* `POST`: Grafana 웹훅 본문을 읽어 받은 시각(UTC, ms)과 함께 로그에 찍고 200을 돌려준다. 첫 줄 요약: `===== {시각} {status} {alertname} 알럿 {n}개 [{status}:{pod}, ...]`, 이어서 JSON 전체.
* `GET`: 200과 `ok`. 접근 로그는 끈다.
* 받는 쪽 서버(B-10)가 생기면 지운다.

## alert-rules/order-api.json
* Grafana provisioning 그룹 `order-api`, interval 20(초). 연락처 `sero-webhook`, group_wait 10s, group_interval 1m.
* `OrderApiCpuHigh`(uid `order-api-cpu-high`): CPU 사용률(2m rate, offset 30s)을 CPU limit으로 나눈 값이 0.8 초과, `for: 1m`. 요약 "order-api CPU 사용률이 limit의 80%를 넘었다". 대시보드 `sero-order-api` 패널 6.
* `OrderApiPodRestarting`(uid `order-api-pod-restarting`): 10m 재시작 증가량이 1.5 초과, `for: 1m`. 요약 "order-api 파드가 10분 동안 2번 이상 재시작했다". 대시보드 `sero-order-api` 패널 4.
* 두 규칙 모두 `noDataState: NoData`, `execErrState: Error`.
* 규칙 이름과 요약은 웹훅으로 그대로 나가므로 증상으로만 쓴다.

## 변경 이력 <!-- changelog -->

- 2026-10-18 · [push bbfaf71..479673f](https://github.com/team-sero/sero-testbed/commit/479673f6b75d46de78619a0e2bd8727bfd286be7) `479673f6b75d` — 임시 웹훅 수신기 `alert-receiver`와 order-api 알럿 규칙 `order-api.json`을 추가했다. (결정 배경: `raw/sero-testbed/pushes/bbfaf71-479673f`)
