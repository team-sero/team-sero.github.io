# D-2 적용 가능한 스킬 선택 — 일치·불일치 시험표

> 재생성: `.venv/bin/python -m sero.selection.report --out docs/reviews/D-2-selection.md` (tests/test_selection.py 가 재생성 결과와 이 파일의 일치를 확인한다).

## 방법

- 사건: A-8 시나리오(`scenarios/*.yaml`)의 `alert_payload()` 를 B-10 스텁(`IncidentStore.receive`)에 넣어 만든 Incident → `normalize_incident` → Signal. 불일치 사례는 알럿 라벨(alertname·profile)만 바꾼다.
- 선택: `sero.selection.select_skill` — active 필터 → applies_when.alerts → services → profile → signals → context.required(기본 RegistryProbe) → stale_check(F-4 자리).
- 점수(구체성): 알럿 1 + 서비스(정확 2 / `*` 1) + 프로파일(명시 1) + signals 조건 수. 최고 점수 동률이면 AMBIGUOUS.
- 세계: **base** = 카탈로그 스킬 4종 active(default). **extended** = base + `sk.pod-not-ready@0.1.0`(draft, KubePodNotReady) + `sk.http-5xx-alt@1.0.0`(active, 5xx·서비스 `*`) + `sk.http-5xx-payment@1.0.0`(active, 5xx·서비스 `paymentservice`→`payment`).

## 일치·불일치 사례 (11/11 통과)

| # | 사례 | 시나리오(변형) | Signal (alert / service / profile) | 세계 | 기대 | 결과 | 일치 조건(가중치)·점수 | 거절 | 후속 경로 | 판정 |
|---|---|---|---|---|---|---|---|---|---|---|
| M1 | C-1 Pod 반복 재시작 | sc.oom-leak | KubePodCrashLooping / recommendation / default | base | `sk.pod-restart` | `sk.pod-restart@1.0.0` | alert=KubePodCrashLooping(1), service=*(1), profile=default(1), context=k8s.pod_status(0) → 3 | sk.deploy-failure: ALERT_MISMATCH<br>sk.http-5xx: ALERT_MISMATCH<br>sk.resource-usage: ALERT_MISMATCH | - | PASS |
| M2 | C-2 자원 사용량 | sc.cpu-throttling | CPUThrottlingHigh / product-catalog / default | base | `sk.resource-usage` | `sk.resource-usage@1.0.0` | alert=CPUThrottlingHigh(1), service=*(1), profile=default(1), context=prom.metrics+k8s.resources(0) → 3 | sk.deploy-failure: ALERT_MISMATCH<br>sk.http-5xx: ALERT_MISMATCH<br>sk.pod-restart: ALERT_MISMATCH | - | PASS |
| M3 | C-3 5xx 증가 | sc.flag-5xx | SeroHigh5xxRate / payment / default | base | `sk.http-5xx` | `sk.http-5xx@1.0.0` | alert=SeroHigh5xxRate(1), service=*(1), profile=default(1), context=prom.span_metrics+tempo.traces(0) → 3 | sk.deploy-failure: ALERT_MISMATCH<br>sk.pod-restart: ALERT_MISMATCH<br>sk.resource-usage: ALERT_MISMATCH | - | PASS |
| M4 | C-4 배포 실패 | sc.image-pull-backoff | KubeDeploymentReplicasMismatch / ad / default | base | `sk.deploy-failure` | `sk.deploy-failure@1.0.0` | alert=KubeDeploymentReplicasMismatch(1), service=*(1), profile=default(1), context=k8s.deployment+argocd.app(0) → 3 | sk.http-5xx: ALERT_MISMATCH<br>sk.pod-restart: ALERT_MISMATCH<br>sk.resource-usage: ALERT_MISMATCH | - | PASS |
| N1 | 알럿 없음 | sc.oom-leak (alertname → KubePersistentVolumeFillingUp) | KubePersistentVolumeFillingUp / recommendation / default | base | **NO_ALERT_MATCH** | **NO_ALERT_MATCH** | - | sk.deploy-failure: ALERT_MISMATCH<br>sk.http-5xx: ALERT_MISMATCH<br>sk.pod-restart: ALERT_MISMATCH<br>sk.resource-usage: ALERT_MISMATCH | explore(D-4)<br>generate(C-8) | PASS |
| N2 | 프로파일 다름 | sc.oom-leak (profile → sandbox (스킬은 default 에만 활성)) | KubePodCrashLooping / recommendation / sandbox | base | **PROFILE_MISMATCH** | **PROFILE_MISMATCH** | - | sk.deploy-failure: ALERT_MISMATCH<br>sk.http-5xx: ALERT_MISMATCH<br>sk.pod-restart: PROFILE_MISMATCH<br>sk.resource-usage: ALERT_MISMATCH | explore(D-4)<br>generate(C-8) | PASS |
| N3 | draft 만 존재 | sc.probe-failure (alertname → KubePodNotReady (sk.pod-not-ready@0.1.0 draft)) | KubePodNotReady / ad / default | extended | **ONLY_DRAFT** | **ONLY_DRAFT** | - | sk.deploy-failure: ALERT_MISMATCH<br>sk.http-5xx: ALERT_MISMATCH<br>sk.http-5xx-alt: ALERT_MISMATCH<br>sk.http-5xx-payment: ALERT_MISMATCH<br>sk.pod-restart: ALERT_MISMATCH<br>sk.resource-usage: ALERT_MISMATCH<br>sk.pod-not-ready: NOT_ACTIVE | review(C-9) sk.pod-not-ready@0.1.0(draft) | PASS |
| N4 | 필수 context 없음 | sc.flag-5xx (도구 레지스트리에서 tempo.error_traces 제거 → tempo.traces 조회 불가) | SeroHigh5xxRate / payment / default | base | **CONTEXT_UNAVAILABLE** | **CONTEXT_UNAVAILABLE** | - | sk.deploy-failure: ALERT_MISMATCH<br>sk.http-5xx: CONTEXT_UNAVAILABLE<br>sk.pod-restart: ALERT_MISMATCH<br>sk.resource-usage: ALERT_MISMATCH | provide_context(-) tempo.traces[tempo.error_traces] | PASS |
| N5 | 동률 | sc.deploy-5xx (sk.http-5xx 와 sk.http-5xx-alt 가 같은 구체성(서비스 *)) | SeroHigh5xxRate / cart / default | extended | **AMBIGUOUS** | **AMBIGUOUS** | sk.http-5xx=3; sk.http-5xx-alt=3 | sk.deploy-failure: ALERT_MISMATCH<br>sk.http-5xx-payment: SERVICE_MISMATCH<br>sk.pod-restart: ALERT_MISMATCH<br>sk.resource-usage: ALERT_MISMATCH | human_choice(D-7) sk.http-5xx, sk.http-5xx-alt | PASS |
| N6 | 깨진 지식 | sc.oom-leak (stale_check 콜백이 sk.pod-restart 를 broken 판정) | KubePodCrashLooping / recommendation / default | base | **STALE_KNOWLEDGE** | **STALE_KNOWLEDGE** | - | sk.deploy-failure: ALERT_MISMATCH<br>sk.http-5xx: ALERT_MISMATCH<br>sk.pod-restart: STALE_KNOWLEDGE<br>sk.resource-usage: ALERT_MISMATCH | knowledge_review(F-4) sk.pod-restart | PASS |
| S1 | 구체성 우선 | sc.flag-5xx (서비스 정확 일치(payment) 스킬 > 서비스 * 스킬 2개) | SeroHigh5xxRate / payment / default | extended | `sk.http-5xx-payment` | `sk.http-5xx-payment@1.0.0` | alert=SeroHigh5xxRate(1), service=payment(2), profile=default(1), context=prom.span_metrics+tempo.traces(0) → 4 | sk.deploy-failure: ALERT_MISMATCH<br>sk.pod-restart: ALERT_MISMATCH<br>sk.resource-usage: ALERT_MISMATCH | - | PASS |

## 사유 코드와 후속 경로

| 사유 코드 | 언제 | 후속 경로(next_steps.route) |
|---|---|---|
| NO_ALERT_MATCH | 알럿(또는 서비스·signals)이 맞는 활성 스킬 없음, 맞는 draft 도 없음 | explore(D-4 스킬 밖 조사, 읽기 전용) + generate(C-8 런북 생성 요청) |
| PROFILE_MISMATCH | 알럿은 맞지만 사건 프로파일에 활성인 스킬이 없음 | explore(D-4) + generate(C-8) |
| ONLY_DRAFT | 사건에 맞는 버전이 draft·reviewed 뿐 | review(C-9 검토 대기 — 버전·상태 목록) |
| CONTEXT_UNAVAILABLE | 맞는 스킬의 context.required 를 지금 조회할 수 없음 | provide_context(누락 항목·도구) |
| AMBIGUOUS | 최고 점수 후보가 둘 이상 | human_choice(D-7 사람에게 선택 요청 — 후보 목록) |
| STALE_KNOWLEDGE | stale_check(F-4)가 broken 판정 | knowledge_review(F-4 검토 큐 등록 훅 `stale_queue`) |

## 시나리오 14종 선택 결과 (14/14 일치, 세계 base)

| 시나리오 | 알럿 | 서비스 | 정답 런북(ground_truth.runbook) | 기대 스킬 | 선택 | 점수 | 판정 |
|---|---|---|---|---|---|---|---|
| sc.bad-deploy-crash | KubePodCrashLooping | payment | rb.pod-restart | `sk.pod-restart` | `sk.pod-restart@1.0.0` | 3 | PASS |
| sc.cpu-throttling | CPUThrottlingHigh | product-catalog | rb.resource-usage | `sk.resource-usage` | `sk.resource-usage@1.0.0` | 3 | PASS |
| sc.dependency-wait | KubePodCrashLooping | recommendation | rb.pod-restart | `sk.pod-restart` | `sk.pod-restart@1.0.0` | 3 | PASS |
| sc.deploy-5xx | SeroHigh5xxRate | cart | rb.http-5xx | `sk.http-5xx` | `sk.http-5xx@1.0.0` | 3 | PASS |
| sc.downstream-5xx | SeroHigh5xxRate | frontend | rb.http-5xx | `sk.http-5xx` | `sk.http-5xx@1.0.0` | 3 | PASS |
| sc.flag-5xx | SeroHigh5xxRate | payment | rb.http-5xx | `sk.http-5xx` | `sk.http-5xx@1.0.0` | 3 | PASS |
| sc.hpa-maxed | KubeHpaMaxedOut | frontend | rb.resource-usage | `sk.resource-usage` | `sk.resource-usage@1.0.0` | 3 | PASS |
| sc.image-pull-backoff | KubeDeploymentReplicasMismatch | ad | rb.deploy-failure | `sk.deploy-failure` | `sk.deploy-failure@1.0.0` | 3 | PASS |
| sc.low-memory-limit | KubePodCrashLooping | cart | rb.pod-restart | `sk.pod-restart` | `sk.pod-restart@1.0.0` | 3 | PASS |
| sc.oom-leak | KubePodCrashLooping | recommendation | rb.pod-restart | `sk.pod-restart` | `sk.pod-restart@1.0.0` | 3 | PASS |
| sc.oom-traffic-spike | KubePodCrashLooping | checkout | rb.pod-restart | `sk.pod-restart` | `sk.pod-restart@1.0.0` | 3 | PASS |
| sc.probe-failure | KubePodCrashLooping | ad | rb.pod-restart | `sk.pod-restart` | `sk.pod-restart@1.0.0` | 3 | PASS |
| sc.quota-exceeded | KubeDeploymentRolloutStuck | recommendation | rb.deploy-failure | `sk.deploy-failure` | `sk.deploy-failure@1.0.0` | 3 | PASS |
| sc.resource-noise | SeroContainerMemoryHigh | checkout | rb.resource-usage | `sk.resource-usage` | `sk.resource-usage@1.0.0` | 3 | PASS |
