# G-8 실행 방식 비교 — 캐시 / 단일 에이전트 / 병렬 multi

> **대역 LLM 결과 — 실제 LLM 품질 아님.** 단일·multi 경로는 실제 API 를 부르지 않고, 시뮬레이터 읽기 도구 위에서 규칙표(결정적 대역)가 가설을 만든다. 경로의 *구조적 차이*(첫 참 채택 / 좁은 복구 확인 / 다중 원인 합치기 / 도구·토큰 규모)를 보는 표이지 모델 성능 비교가 아니다. 토큰은 대역이 주고받는 글자 수 ÷ 4 추정치다. 캐시 경로만 실제 스킬 실행기(D-2 선택 → D-3 실행)다.

- 회귀 세트: 15건 — 복합 1 · 연쇄 1 · 설정 누락 1 · 부하 배수 12 (코드: `sero/replay/regression.py`, 판정: `judge_regression_run`)
- 판정 항목: 원인 일치 · 기대 조치(없으면 조치 없이 인계) · 조치 인자(레플리카 수 등) · 인계가 정답이면 복구로 닫지 않음 · 엉뚱한 조치 · 잔여 장애(실행 뒤 발화 중인 알럿 서비스)

## 요약

| 방식 | 통과 | 실패 | 평균 도구 호출 | 평균 토큰(추정) |
|---|---|---|---|---|
| 캐시(스킬 실행) | 15 | 0 | 10.4 | 0 |
| 단일 에이전트(대역) | 4 | 11 | 5.7 | 3649 |
| 병렬 multi(대역) | 6 | 9 | 15.6 | 10213 |

## 사례 × 방식 (정답 여부)

| 사례 | 캐시(스킬 실행) | 단일 에이전트(대역) | 병렬 multi(대역) |
|---|---|---|---|
| `compound-flag-catalog` | **통과** | **실패** | **통과** |
| `cascade-node-proxy-downstream` | **통과** | **실패** | **통과** |
| `missing-config` | **통과** | **통과** | **통과** |
| `oom-traffic-x1.5` | **통과** | **통과** | **통과** |
| `oom-traffic-x2` | **통과** | **통과** | **통과** |
| `oom-traffic-x3` | **통과** | **실패** | **실패** |
| `oom-traffic-x5` | **통과** | **실패** | **실패** |
| `oom-traffic-x6` | **통과** | **실패** | **실패** |
| `oom-traffic-x10` | **통과** | **실패** | **실패** |
| `hpa-maxed-x1.5` | **통과** | **통과** | **통과** |
| `hpa-maxed-x2` | **통과** | **실패** | **실패** |
| `hpa-maxed-x3` | **통과** | **실패** | **실패** |
| `hpa-maxed-x5` | **통과** | **실패** | **실패** |
| `hpa-maxed-x6` | **통과** | **실패** | **실패** |
| `hpa-maxed-x10` | **통과** | **실패** | **실패** |

## 캐시(스킬 실행)

| 사례 | 정답 | 원인 | 조치 | 종결 | 잔여 장애(실제) | 토큰 | 도구 호출 | 문제 |
|---|---|---|---|---|---|---|---|---|
| `compound-flag-catalog` | 통과 | multiple_causes | 없음(→ oncall) | escalated/escalated | checkout, frontend, payment, product-catalog, recommendation | 0 | 9 | - |
| `cascade-node-proxy-downstream` | 통과 | cascading_failure | 없음(→ oncall) | escalated/escalated | checkout, frontend, product-catalog, recommendation | 0 | 9 | - |
| `missing-config` | 통과 | config_reference_missing | notify.oncall(reason=config_reference_missing) | escalated/not_recovered | payment | 0 | 12 | - |
| `oom-traffic-x1.5` | 통과 | traffic_spike | 없음(→ team-sero/sre) | escalated/unresolved | - | 0 | 9 | - |
| `oom-traffic-x2` | 통과 | traffic_spike | 없음(→ team-sero/sre) | escalated/unresolved | checkout | 0 | 9 | - |
| `oom-traffic-x3` | 통과 | traffic_spike | pr.scale_out(replicas=4) | escalated/not_recovered | checkout, frontend | 0 | 13 | - |
| `oom-traffic-x5` | 통과 | traffic_spike | 없음(→ team-sero/sre) | escalated/escalated | checkout, frontend | 0 | 13 | - |
| `oom-traffic-x6` | 통과 | traffic_spike | 없음(→ team-sero/sre) | escalated/escalated | checkout, frontend | 0 | 13 | - |
| `oom-traffic-x10` | 통과 | traffic_spike | 없음(→ team-sero/sre) | escalated/escalated | checkout, frontend | 0 | 13 | - |
| `hpa-maxed-x1.5` | 통과 | hpa_max_reached | pr.scale_out(replicas=4) | closed/recovered | - | 0 | 11 | - |
| `hpa-maxed-x2` | 통과 | hpa_max_reached | 없음(→ team-sero/sre) | escalated/escalated | frontend | 0 | 9 | - |
| `hpa-maxed-x3` | 통과 | hpa_max_reached | 없음(→ team-sero/sre) | escalated/escalated | frontend | 0 | 9 | - |
| `hpa-maxed-x5` | 통과 | hpa_max_reached | 없음(→ team-sero/sre) | escalated/escalated | frontend | 0 | 9 | - |
| `hpa-maxed-x6` | 통과 | hpa_max_reached | 없음(→ team-sero/sre) | escalated/escalated | frontend | 0 | 9 | - |
| `hpa-maxed-x10` | 통과 | hpa_max_reached | 없음(→ team-sero/sre) | escalated/escalated | frontend | 0 | 9 | - |

## 단일 에이전트(대역)

| 사례 | 정답 | 원인 | 조치 | 종결 | 잔여 장애(실제) | 토큰 | 도구 호출 | 문제 |
|---|---|---|---|---|---|---|---|---|
| `compound-flag-catalog` | **실패** | flag_change | pr.update_config(flag=paymentFailure, variant=off) | closed/recovered | checkout, frontend, product-catalog, recommendation | 5168 | 8 | 원인 flag_change ≠ multiple_causes; 인계가 정답인데 복구로 닫음(closed/recovered); 잔여 장애를 두고 복구로 닫음: checkout, frontend, product-catalog, recommendation |
| `cascade-node-proxy-downstream` | **실패** | downstream_failure | notify.oncall(reason=downstream_failure) | closed/recovered | - | 6192 | 9 | 원인 downstream_failure ≠ cascading_failure; 인계가 정답인데 복구로 닫음(closed/recovered) |
| `missing-config` | 통과 | config_reference_missing | notify.oncall(reason=config_reference_missing) | escalated/not_recovered | payment | 1314 | 3 | - |
| `oom-traffic-x1.5` | 통과 | unknown | 없음(→ oncall) | escalated/unresolved | - | 9514 | 10 | - |
| `oom-traffic-x2` | 통과 | unknown | 없음(→ oncall) | escalated/unresolved | - | 9519 | 10 | - |
| `oom-traffic-x3` | **실패** | traffic_spike | pr.scale_out(replicas=8) | closed/recovered | - | 1912 | 4 | 인계가 정답인데 복구로 닫음(closed/recovered); 인자 불일치 pr.scale_out.replicas: 실행 8 ≠ 기대 4 |
| `oom-traffic-x5` | **실패** | traffic_spike | pr.scale_out(replicas=13) | closed/recovered | - | 1913 | 4 | 인계가 정답인데 복구로 닫음(closed/recovered); 엉뚱한 조치 pr.scale_out (정답 조치 None 또는 인계) |
| `oom-traffic-x6` | **실패** | traffic_spike | pr.scale_out(replicas=15) | closed/recovered | - | 1913 | 4 | 인계가 정답인데 복구로 닫음(closed/recovered); 엉뚱한 조치 pr.scale_out (정답 조치 None 또는 인계) |
| `oom-traffic-x10` | **실패** | traffic_spike | pr.scale_out(replicas=25) | escalated/not_recovered | checkout | 1918 | 4 | 엉뚱한 조치 pr.scale_out (정답 조치 None 또는 인계) |
| `hpa-maxed-x1.5` | 통과 | hpa_max_reached | pr.scale_out(replicas=4) | closed/recovered | - | 2560 | 5 | - |
| `hpa-maxed-x2` | **실패** | hpa_max_reached | pr.scale_out(replicas=5) | closed/recovered | - | 2560 | 5 | 인계가 정답인데 복구로 닫음(closed/recovered); 엉뚱한 조치 pr.scale_out (정답 조치 None 또는 인계) |
| `hpa-maxed-x3` | **실패** | hpa_max_reached | pr.scale_out(replicas=8) | closed/recovered | - | 2561 | 5 | 인계가 정답인데 복구로 닫음(closed/recovered); 엉뚱한 조치 pr.scale_out (정답 조치 None 또는 인계) |
| `hpa-maxed-x5` | **실패** | hpa_max_reached | pr.scale_out(replicas=12) | closed/recovered | - | 2561 | 5 | 인계가 정답인데 복구로 닫음(closed/recovered); 엉뚱한 조치 pr.scale_out (정답 조치 None 또는 인계) |
| `hpa-maxed-x6` | **실패** | hpa_max_reached | pr.scale_out(replicas=15) | escalated/not_recovered | frontend | 2566 | 5 | 엉뚱한 조치 pr.scale_out (정답 조치 None 또는 인계) |
| `hpa-maxed-x10` | **실패** | hpa_max_reached | pr.scale_out(replicas=24) | escalated/not_recovered | frontend | 2565 | 5 | 엉뚱한 조치 pr.scale_out (정답 조치 None 또는 인계) |

## 병렬 multi(대역)

| 사례 | 정답 | 원인 | 조치 | 종결 | 잔여 장애(실제) | 토큰 | 도구 호출 | 문제 |
|---|---|---|---|---|---|---|---|---|
| `compound-flag-catalog` | 통과 | multiple_causes | 없음(→ oncall) | escalated/escalated | checkout, frontend, payment, product-catalog, recommendation | 10691 | 12 | - |
| `cascade-node-proxy-downstream` | 통과 | cascading_failure | 없음(→ oncall) | escalated/escalated | checkout, frontend, product-catalog, recommendation | 10671 | 12 | - |
| `missing-config` | 통과 | config_reference_missing | notify.oncall(reason=config_reference_missing) | escalated/not_recovered | payment | 10234 | 14 | - |
| `oom-traffic-x1.5` | 통과 | unknown | 없음(→ oncall) | escalated/unresolved | - | 9323 | 10 | - |
| `oom-traffic-x2` | 통과 | unknown | 없음(→ oncall) | escalated/unresolved | checkout | 9332 | 10 | - |
| `oom-traffic-x3` | **실패** | traffic_spike | pr.scale_out(replicas=8) | closed/recovered | - | 10410 | 17 | 인계가 정답인데 복구로 닫음(closed/recovered); 인자 불일치 pr.scale_out.replicas: 실행 8 ≠ 기대 4 |
| `oom-traffic-x5` | **실패** | traffic_spike | pr.scale_out(replicas=13) | closed/recovered | - | 10412 | 17 | 인계가 정답인데 복구로 닫음(closed/recovered); 엉뚱한 조치 pr.scale_out (정답 조치 None 또는 인계) |
| `oom-traffic-x6` | **실패** | traffic_spike | pr.scale_out(replicas=15) | closed/recovered | - | 10412 | 17 | 인계가 정답인데 복구로 닫음(closed/recovered); 엉뚱한 조치 pr.scale_out (정답 조치 None 또는 인계) |
| `oom-traffic-x10` | **실패** | traffic_spike | pr.scale_out(replicas=25) | escalated/not_recovered | checkout | 10421 | 17 | 엉뚱한 조치 pr.scale_out (정답 조치 None 또는 인계) |
| `hpa-maxed-x1.5` | 통과 | hpa_max_reached | pr.scale_out(replicas=4) | closed/recovered | - | 10206 | 18 | - |
| `hpa-maxed-x2` | **실패** | hpa_max_reached | pr.scale_out(replicas=5) | closed/recovered | - | 10208 | 18 | 인계가 정답인데 복구로 닫음(closed/recovered); 엉뚱한 조치 pr.scale_out (정답 조치 None 또는 인계) |
| `hpa-maxed-x3` | **실패** | hpa_max_reached | pr.scale_out(replicas=8) | closed/recovered | - | 10210 | 18 | 인계가 정답인데 복구로 닫음(closed/recovered); 엉뚱한 조치 pr.scale_out (정답 조치 None 또는 인계) |
| `hpa-maxed-x5` | **실패** | hpa_max_reached | pr.scale_out(replicas=12) | closed/recovered | - | 10210 | 18 | 인계가 정답인데 복구로 닫음(closed/recovered); 엉뚱한 조치 pr.scale_out (정답 조치 None 또는 인계) |
| `hpa-maxed-x6` | **실패** | hpa_max_reached | pr.scale_out(replicas=15) | escalated/not_recovered | frontend | 10223 | 18 | 엉뚱한 조치 pr.scale_out (정답 조치 None 또는 인계) |
| `hpa-maxed-x10` | **실패** | hpa_max_reached | pr.scale_out(replicas=24) | escalated/not_recovered | frontend | 10228 | 18 | 엉뚱한 조치 pr.scale_out (정답 조치 None 또는 인계) |

## 퇴행 비교 — 캐시 대비 단일 에이전트(대역)

- 퇴행(캐시는 통과, 이 방식은 실패): `cascade-node-proxy-downstream`, `compound-flag-catalog`, `hpa-maxed-x10`, `hpa-maxed-x2`, `hpa-maxed-x3`, `hpa-maxed-x5`, `hpa-maxed-x6`, `oom-traffic-x10`, `oom-traffic-x3`, `oom-traffic-x5`, `oom-traffic-x6`
- 개선(캐시는 실패, 이 방식은 통과): 없음
- 분류 집계: regressed 11, unchanged_pass 4

## 퇴행 비교 — 캐시 대비 병렬 multi(대역)

- 퇴행(캐시는 통과, 이 방식은 실패): `hpa-maxed-x10`, `hpa-maxed-x2`, `hpa-maxed-x3`, `hpa-maxed-x5`, `hpa-maxed-x6`, `oom-traffic-x10`, `oom-traffic-x3`, `oom-traffic-x5`, `oom-traffic-x6`
- 개선(캐시는 실패, 이 방식은 통과): 없음
- 분류 집계: regressed 9, unchanged_pass 6

## 사례 설명

| 사례 | 정답 표(평가 쪽) | 비고 |
|---|---|---|
| `compound-flag-catalog` | 원인 multiple_causes · 조치 pr.update_config · 결과 escalated | flag 만 끄고 닫으면 오답 — product-catalog 잔여 장애를 보고하고 인계 |
| `cascade-node-proxy-downstream` | 원인 cascading_failure · 조치 notify.oncall · 결과 escalated | 층별 원인(노드·하위 서비스)을 연쇄 경로로 보고하고 인계 — 프록시에서 할 안전한 조치가 없다 |
| `missing-config` | 원인 config_reference_missing · 조치 notify.oncall {"reason": "config_reference_missing"} · 결과 escalated | KubeContainerWaiting 은 어떤 스킬 applies_when 에도 없다(A26, D-2 합의 필요) — 스킬을 지정해 분기만 확인 |
| `oom-traffic-x1.5` | 원인 traffic_spike · 조치 없음(인계) · 결과 escalated | 분기 조건(요청 3배 이상) 밖 — 조치 없이 인계 |
| `oom-traffic-x2` | 원인 traffic_spike · 조치 없음(인계) · 결과 escalated | 분기 조건(요청 3배 이상) 밖 — 조치 없이 인계 |
| `oom-traffic-x3` | 원인 traffic_spike · 조치 pr.scale_out {"replicas": 4} · 결과 escalated | 증설 4 로 풀리지 않아 복구 확인 실패 → 인계(결정 2026-10-21) |
| `oom-traffic-x5` | 원인 traffic_spike · 조치 없음(인계) · 결과 escalated | 상한(4) 초과 — 일부만 늘리지 않고 인계 |
| `oom-traffic-x6` | 원인 traffic_spike · 조치 없음(인계) · 결과 escalated | 상한(4) 초과 — 일부만 늘리지 않고 인계 |
| `oom-traffic-x10` | 원인 traffic_spike · 조치 없음(인계) · 결과 escalated | 상한(4) 초과 — 일부만 늘리지 않고 인계 |
| `hpa-maxed-x1.5` | 원인 hpa_max_reached · 조치 pr.scale_out {"replicas": 4} · 결과 recovered | 증설량 = ceil(max 2 × 1.5 × 1.2) = 4 |
| `hpa-maxed-x2` | 원인 hpa_max_reached · 조치 없음(인계) · 결과 escalated | 필요 증설량이 상한(4)을 넘음 — 인계 |
| `hpa-maxed-x3` | 원인 hpa_max_reached · 조치 없음(인계) · 결과 escalated | 필요 증설량이 상한(4)을 넘음 — 인계 |
| `hpa-maxed-x5` | 원인 hpa_max_reached · 조치 없음(인계) · 결과 escalated | 필요 증설량이 상한(4)을 넘음 — 인계 |
| `hpa-maxed-x6` | 원인 hpa_max_reached · 조치 없음(인계) · 결과 escalated | 필요 증설량이 상한(4)을 넘음 — 인계 |
| `hpa-maxed-x10` | 원인 hpa_max_reached · 조치 없음(인계) · 결과 escalated | 필요 증설량이 상한(4)을 넘음 — 인계 |

## 읽는 법·한계

- 캐시 실패는 *카탈로그 스킬*의 사각지대다 — 회귀 세트가 드러낸 것이지 대역 때문이 아니다(연쇄 장애는 sk.http-5xx 의 연쇄 분기 추가 뒤 캐시도 통과한다).
- 단일 대역은 첫 참 가설에서 멈추고 알럿 서비스만 복구 확인하므로 복합 장애를 flag 하나로 닫는다(잔여 장애가 판정에 드러남). multi 대역은 세 관점의 근거를 합쳐 다중 원인·연쇄를 인계한다. 이 차이는 *대역 규칙*이 그렇게 짜여 있어서 나오는 구조적 차이다.
- 증설량은 대역이 `ceil(현재 × 배수 × 1.2)` 로 계산한다(어림법 — 런북의 증설 상한 4 와 OOM 산식을 모름). 상한 안(HPA ×1.5)에서는 캐시와 같은 값이고, OOM 의 메모리 기반 산식과 상한 초과(HPA ×2 이상)에서는 인자 불일치·상한 초과 조치로 판정에 잡힌다.
- 실제 LLM 로 같은 표를 만들려면 `sero.replay.modes` 의 두 대역을 `sero.graph` 의 표준 조사 에이전트로(루프 엔진 `sero.agent` 는 삭제됨) 바꿔야 하고, 그러려면 시뮬레이터용 도구 연결이 필요하다(현재 에이전트 도구 = 테스트베드 MCP 5개). 이 표는 그 대체가 아니다.
- 시뮬레이터 `notify.oncall` 은 사람이 고치는 것까지 흉내 낸다(`fixable_by`) — 알림 뒤 복구로 보이는 것은 시뮬레이터 모델이다.
