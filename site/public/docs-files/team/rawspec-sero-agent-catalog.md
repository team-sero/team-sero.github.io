
## 현재 스펙 <!-- spec -->

# catalog (D-3 추가분)

## datasources.yaml (신규)
- 데이터 소스 조회 관습(mimir·loki·tempo).
  - mimir: 서비스 라벨 container·pod, 필수 `namespace="baemin"`.
  - loki: 스트림 라벨 namespace·pod·container·level, level 은 스트림 라벨, K8s 이벤트는 `{namespace="baemin", source="kubernetes-events"}`.
  - tempo: status pending(재걸 구현 중).
- `zero_result_fallback`: 0건이면 서비스 라벨 후보 변경, 시간 창 확대(하한 안에서), 그래도 0건이면 데이터 없음으로 기록한다. 조회 불가는 모름이다.
- `aggregate_first`: 로그는 집계로 먼저 분포를 본다.

## recipes.yaml
- `k8s.get_pod_status`: `exit_code` 출력(`kube_pod_container_status_last_terminated_exitcode`)을 추가했다. 시계열이 없으면 모름이다. unavailable 에서 exit_code 를 뺐다.
- `k8s.get_events`: unavailable 에서 partial 로 바꿨다. Loki 이벤트를 조회하고 출력은 events·count·reasons·warnings·liveness_failures·readiness_failures·image_pull_failures·failed_create·quota_exceeded·backoff.

## roles.yaml
- verifier 도구에서 `k8s.get_events` 를 뺐다. collector 는 그대로다.

## profiles.yaml
- 변경 없음.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #50](https://github.com/team-sero/sero-agent/pull/50) `9f0a15e58b86` — datasources.yaml 신설, recipes.yaml 에 K8s 이벤트·종료 코드 레시피 추가, 반증 역할에서 k8s.get_events 제거. (결정 배경: `raw/sero-agent/prs/50`)
- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — profiles.yaml 설명을 D-001 실행 상한으로 갱신 (결정 배경: `raw/sero-agent/prs/48`)
- 2026-10-27 · [PR #44](https://github.com/team-sero/sero-agent/pull/44) `0a8382cc58db` — catalog/context.yaml 신규: skill context 항목 어휘 v0. (결정 배경: `raw/sero-agent/prs/44`)
