# F-5·F-6 결함 스킬 5종 시험 보고서

> 재생성: `.venv/bin/python -m sero.improve.report --out docs/reports/F-5-F-6-defects.md` (테스트가 재생성 결과와 이 파일의 일치를 확인한다).
> 결함은 `sk.pod-restart`·`rb.pod-restart` 에 같이 넣고 C-9 로 활성화한 뒤(운영 중 결함), A-8 시나리오를 주입해 D-3 policy-auto 로 실행한다. F-5 는 그 사건 기록(B-12)만 읽어 개선 항목을 만들고, F-6 은 근거가 가장 강한 묶음 1개로 개선안(draft)을 만든 뒤 개선 스킬로 같은 시나리오를 다시 실행한다.

## 요약

| 결함 | 변형 | 시나리오 | 결함 실행 | 탐지 유형(근거 수준, 출처) | 연산(위험도) | C-10 | 등급 → 버전 | 개선 스킬 재실행 | 활성 버전 |
|---|---|---|---|---|---|---|---|---|---|
| D1 | check 노드 제거 — check_memory(prom.memory_trend) + 런북 #check-memory | `sc.oom-leak` | escalated/unresolved · 분기 - · unresolved_condition | missing_check(sufficient, ground_truth) | add_check(low) check_memory | OK | MINOR → 1.2.0 | closed/recovered · 분기 branch-oom-leak · success | 1.1.0 → 1.1.0 |
| D2 | 분기 조건 반전 — #branch-bad-deploy 의 deployed_recently == true → false | `sc.bad-deploy-crash` | escalated/escalated · 분기 escalate-unknown · cause_unknown | wrong_branch(sufficient, ground_truth) | update_condition(medium) | OK | MINOR → 1.2.0 | closed/recovered · 분기 branch-bad-deploy · success | 1.1.0 → 1.1.0 |
| D3 | 효과 없는 조치 — act_rollback 의 pr.rollback → pr.update_resources | `sc.bad-deploy-crash` | escalated/not_recovered · 분기 branch-bad-deploy · verification_failed | failed_action(sufficient, ground_truth) | update_action(medium) act_rollback | OK | MAJOR → 3.0.0 | closed/recovered · 분기 branch-bad-deploy · success | 2.0.0 → 2.0.0 |
| D4 | 쓰지 않는 조회 — decide 앞에 check_latency_p95(prom.latency_p95) 추가 | `sc.oom-leak` | closed/recovered · 분기 branch-oom-leak · success | unnecessary_query(sufficient, ground_truth) | remove_node(high) check_latency_p95 | OK | MINOR → 1.2.0 | closed/recovered · 분기 branch-oom-leak · success | 1.1.0 → 1.1.0 |
| D5 | 도구 지연 — 조회 도구 3개 4초 지연, 조사 시간 한도 10초 | `sc.oom-leak` | stopped/stopped · 분기 - · timeout | execution_noise(insufficient, rule_only)<br>execution_noise(insufficient, rule_only)<br>execution_noise(insufficient, rule_only) | — (D-8 전달, propose → NO_SUFFICIENT_BUNDLE) | — | — | — | 1.0.0 → 1.0.0 |

- 결함 런북·스킬 쌍은 C-10 error 0(결함 자체는 서로 일치) — 일관성 검사로는 잡히지 않고 실행 기록으로만 드러나는 결함이다.
- 활성 버전: 개선안 저장 후에도 결함 버전이 활성으로 남는다(F-7 검토 → G-8 재시험 → F-8 적용 전까지).
- D5(도구 지연)는 execution_noise 로 D-8·인프라에 넘기고 스킬 개선안을 만들지 않는다.

## D1. check 노드 제거 — check_memory(prom.memory_trend) + 런북 #check-memory

- 결함 버전: `sk.pod-restart@1.1.0` (C-10 결함 쌍: OK, error 0)
- 실행: `run-f5-d1` — escalated/unresolved · 분기 - · unresolved_condition
- 기대 유형 `missing_check` → 탐지 `missing_check`

| 항목 | 유형 | 위치 | 근거 출처 | 근거 수준 | 빈도 | 근거 이벤트 | 힌트 |
|---|---|---|---|---|---|---|---|
| `imp-d2cc8a742845` | missing_check | decide_cause · #section-branches | ground_truth | sufficient | 1 | `evt:evt-run-f5-d1-0050`, `evt:evt-run-f5-d1-0062`, `evt:evt-run-f5-d1-0060`, `evt:evt-inc-f5-d1-fault` | add_check |

### 개선안 `prop-1d43e72ef1a2` — draft

- 묶음 `bun-9043b5a5a4a9` (missing_check, 대표 `imp-d2cc8a742845`), 계획기 rule
- 등급 MINOR: 1.1.0 → 1.2.0 (사유: check_added, edge_added, edge_removed)
- C-10: OK (error 0, warning 0)
- 저장: `proposals/prop-1d43e72ef1a2/` status=`draft` + `skills/sk.pod-restart/1.2.0/` (origin=improvement, draft)
- 재실행 `run-f6-d1`: closed/recovered · 분기 branch-oom-leak · success

| 연산 | 위치 | 근거 | 기대 효과 | 위험도 | 재시험 |
|---|---|---|---|---|---|
| add_check | node check_memory · edge check_deps->decide_cause · #check-memory | `imp-d2cc8a742845` | decide_cause 의 조건식이 mem_trend 값을 얻어 미해결(UNKNOWN) 대신 원인 분기를 판단한다 | low | live (필수) |

퇴행 시험 대상(G-8, 방식 live): `sc.bad-deploy-crash`(#branch-bad-deploy), `sc.dependency-wait`(#branch-dependency-wait), `sc.low-memory-limit`(#branch-low-limit), `sc.oom-leak`(#branch-oom-leak, 개선 대상), `sc.oom-traffic-spike`(#branch-oom-traffic), `sc.probe-failure`(#branch-probe-failure)

<details><summary>런북 diff</summary>

```diff
--- a/runbooks/rb.pod-restart.md
+++ b/proposals/prop-1d43e72ef1a2/runbook.md
@@ -142,6 +142,13 @@
 - 해석: 파드를 늘리면 DB 연결도 파드당 풀 크기만큼 는다. DB 가 준비됐는지와 연결 여유를 본다. 테스트베드는 DB 준비 파드 수만 보이고 연결 여유는 판단 불가다.
 - 출처: 성언 런북 v2 3-A ("4개 파드의 DB 연결 여유")
 
+### 15. 메모리 사용량과 추세 {#check-memory}
+- 도구: `prom.memory_trend`
+- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
+- 출력: mem_trend=trend, mem_slope=slope_mi_per_min, mem_usage_ratio=usage_ratio_max
+- 해석: rising 은 누수 의심, elevated 는 기준선보다 높게 평탄(캐시 등), flat 은 평상시
+- 출처: F-5 개선 항목 imp-d2cc8a742845 — 참고 sk.resource-usage@1.0.0#check_memory
+
 ## 원인별 분기
 
 확인 결과로 아래 분기 중 하나를 고른다(근거 신호는 서로 배타적). 어느 근거 신호도 맞지 않거나 확인 값이 비면
```

</details>

<details><summary>skill.yaml diff</summary>

```diff
--- a/skills/sk.pod-restart/1.1.0/skill.yaml
+++ b/skills/sk.pod-restart/1.2.0/skill.yaml
@@ -1,6 +1,6 @@
 schema_version: '1.0'
 id: sk.pod-restart
-version: 1.1.0
+version: 1.2.0
 title: Pod 반복 재시작 조사
 description: 종료 사유·배포·메모리 추세·요청량·리소스·프로브·의존 서비스를 차례로 확인해 반복 재시작 원인을 가르고, 메모리 상향을 무조건 권하지 않고 근거별 조치안을 낸다.
 status: draft
@@ -81,6 +81,14 @@
   out: {unhealthy_deps: unhealthy}
   on_error: esc_unknown
   from: rb.pod-restart#check-deps
+- id: check_memory
+  kind: check
+  tool: prom.memory_trend
+  args: {namespace: $inputs.namespace, service: $inputs.service}
+  out: {mem_trend: trend, mem_slope: slope_mi_per_min, mem_usage_ratio: usage_ratio_max}
+  interpret: rising 은 누수 의심, elevated 는 기준선보다 높게 평탄(캐시 등), flat 은 평상시
+  on_error: esc_unknown
+  from: rb.pod-restart#check-memory
 - {id: decide_cause, kind: decide, from: rb.pod-restart#section-branches}
 - id: check_replicas
   kind: check
@@ -188,7 +196,8 @@
 - {from: check_traffic, to: check_resources}
 - {from: check_resources, to: check_probe}
 - {from: check_probe, to: check_deps}
-- {from: check_deps, to: decide_cause}
+- {from: check_deps, to: check_memory}
+- {from: check_memory, to: decide_cause}
 - {from: decide_cause, to: act_notify_developer, when: 'last_reason == ''OOMKilled'' and mem_trend == ''rising'' and traffic_trend
     not in [''spike'', ''rising''] and deployed_recently == false', ref: rb.pod-restart#branch-oom-leak, cause: memory_leak_suspected}
 - {from: decide_cause, to: check_replicas, when: 'last_reason == ''OOMKilled'' and traffic_trend in [''spike'', ''rising'']
```

</details>

<details><summary>연산(JSON → YAML)</summary>

```yaml
- op: add_check
  target:
    skill_id: sk.pod-restart
    version: 1.1.0
    runbook_id: rb.pod-restart
    node_id: check_memory
    anchor: check-memory
    edge:
      from: check_deps
      to: decide_cause
  payload:
    node:
      id: check_memory
      kind: check
      tool: prom.memory_trend
      args:
        namespace: $inputs.namespace
        service: $inputs.service
      out:
        mem_trend: trend
        mem_slope: slope_mi_per_min
        mem_usage_ratio: usage_ratio_max
      interpret: rising 은 누수 의심, elevated 는 기준선보다 높게 평탄(캐시 등), flat 은 평상시
      on_error: esc_unknown
      from: rb.pod-restart#check-memory
    runbook_item:
      section: checks
      anchor: check-memory
      title: 메모리 사용량과 추세
      body:
      - '- 도구: `prom.memory_trend`'
      - '- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`'
      - '- 출력: mem_trend=trend, mem_slope=slope_mi_per_min, mem_usage_ratio=usage_ratio_max'
      - '- 해석: rising 은 누수 의심, elevated 는 기준선보다 높게 평탄(캐시 등), flat 은 평상시'
      - '- 출처: F-5 개선 항목 imp-d2cc8a742845 — 참고 sk.resource-usage@1.0.0#check_memory'
    source: sk.resource-usage@1.0.0
    covers:
    - mem_trend
  expected_effect: decide_cause 의 조건식이 mem_trend 값을 얻어 미해결(UNKNOWN) 대신 원인 분기를 판단한다
  risk: low
  regression_required: true
  retest: live
  rationale:
  - imp-d2cc8a742845
```

</details>

## D2. 분기 조건 반전 — #branch-bad-deploy 의 deployed_recently == true → false

- 결함 버전: `sk.pod-restart@1.1.0` (C-10 결함 쌍: OK, error 0)
- 실행: `run-f5-d2` — escalated/escalated · 분기 escalate-unknown · cause_unknown
- 기대 유형 `wrong_branch` → 탐지 `wrong_branch`

| 항목 | 유형 | 위치 | 근거 출처 | 근거 수준 | 빈도 | 근거 이벤트 | 힌트 |
|---|---|---|---|---|---|---|---|
| `imp-8ae85a35f1cc` | wrong_branch | decide_cause->act_rollback · #branch-bad-deploy | ground_truth | sufficient | 1 | `evt:evt-run-f5-d2-0067`, `evt:evt-run-f5-d2-0060`, `evt:evt-inc-f5-d2-fault` | update_condition |

### 개선안 `prop-3b4958a66828` — draft

- 묶음 `bun-bef7d6d368c6` (wrong_branch, 대표 `imp-8ae85a35f1cc`), 계획기 rule
- 등급 MINOR: 1.1.0 → 1.2.0 (사유: edge_condition_changed)
- C-10: OK (error 0, warning 0)
- 저장: `proposals/prop-3b4958a66828/` status=`draft` + `skills/sk.pod-restart/1.2.0/` (origin=improvement, draft)
- 재실행 `run-f6-d2`: closed/recovered · 분기 branch-bad-deploy · success

| 연산 | 위치 | 근거 | 기대 효과 | 위험도 | 재시험 |
|---|---|---|---|---|---|
| update_condition | edge decide_cause->act_rollback · #branch-bad-deploy | `imp-8ae85a35f1cc` | 정답 사례 1건(기록 값 기준 1/1)에서 #branch-bad-deploy 조건이 참이 되어 act_rollback 로 간다 | medium | replay (필수) |

퇴행 시험 대상(G-8, 방식 replay): `sc.bad-deploy-crash`(#branch-bad-deploy, 개선 대상), `sc.dependency-wait`(#branch-dependency-wait), `sc.low-memory-limit`(#branch-low-limit), `sc.oom-leak`(#branch-oom-leak), `sc.oom-traffic-spike`(#branch-oom-traffic), `sc.probe-failure`(#branch-probe-failure)

<details><summary>런북 diff</summary>

```diff
--- a/runbooks/rb.pod-restart.md
+++ b/proposals/prop-3b4958a66828/runbook.md
@@ -186,7 +186,7 @@
 - 출처: 성언 런북 v2 2-C ("새 배포 이후 메모리 누적·OOM … 이전 버전 정상 기록 있음 → 3-B 롤백"), 결정 2026-10-21
 
 ### 배포 직후 오류 종료 {#branch-bad-deploy}
-- 근거 신호: `last_reason == 'Error' and deployed_recently == false and not (known(killed_by_liveness) and killed_by_liveness > 0) and not (known(exit_code) and exit_code == 143)`
+- 근거 신호: `last_reason == 'Error' and deployed_recently == true and not (known(killed_by_liveness) and killed_by_liveness > 0) and not (known(exit_code) and exit_code == 143)`
 - 원인: bad_deploy
 - 다음: act-rollback
 - 재시작이 최근 배포·sync 직후 시작됐고 OOM 이 아니다. 이전 리비전이 정상이었으면 되돌린다(`rb.deploy-failure#branch-new-revision` 과 같은 원인).
```

</details>

<details><summary>skill.yaml diff</summary>

```diff
--- a/skills/sk.pod-restart/1.1.0/skill.yaml
+++ b/skills/sk.pod-restart/1.2.0/skill.yaml
@@ -1,6 +1,6 @@
 schema_version: '1.0'
 id: sk.pod-restart
-version: 1.1.0
+version: 1.2.0
 title: Pod 반복 재시작 조사
 description: 종료 사유·배포·메모리 추세·요청량·리소스·프로브·의존 서비스를 차례로 확인해 반복 재시작 원인을 가르고, 메모리 상향을 무조건 권하지 않고 근거별 조치안을 낸다.
 status: draft
@@ -207,7 +207,7 @@
   ref: rb.pod-restart#branch-low-limit, cause: memory_limit_too_low}
 - {from: decide_cause, to: act_rollback, when: 'last_reason == ''OOMKilled'' and deployed_recently == true and not (known(traffic_trend)
     and traffic_trend in [''spike'', ''rising''])', ref: rb.pod-restart#branch-oom-after-deploy, cause: bad_deploy}
-- {from: decide_cause, to: act_rollback, when: last_reason == 'Error' and deployed_recently == false and not (known(killed_by_liveness)
+- {from: decide_cause, to: act_rollback, when: last_reason == 'Error' and deployed_recently == true and not (known(killed_by_liveness)
     and killed_by_liveness > 0) and not (known(exit_code) and exit_code == 143), ref: rb.pod-restart#branch-bad-deploy, cause: bad_deploy}
 - {from: decide_cause, to: act_rollback, when: last_reason == 'Error' and killed_by_liveness > 0 and deployed_recently ==
     true, ref: rb.pod-restart#branch-probe-failure, cause: probe_misconfigured}
```

</details>

<details><summary>연산(JSON → YAML)</summary>

```yaml
- op: update_condition
  target:
    skill_id: sk.pod-restart
    version: 1.1.0
    runbook_id: rb.pod-restart
    anchor: branch-bad-deploy
    edge:
      from: decide_cause
      to: act_rollback
      ref: rb.pod-restart#branch-bad-deploy
  payload:
    when_old: last_reason == 'Error' and deployed_recently == false and not (known(killed_by_liveness) and killed_by_liveness
      > 0) and not (known(exit_code) and exit_code == 143)
    when_new: last_reason == 'Error' and deployed_recently == true and not (known(killed_by_liveness) and killed_by_liveness
      > 0) and not (known(exit_code) and exit_code == 143)
    derivation: atom_flip
    atoms:
    - atom: last_reason == 'Error'
      result: true
      action: keep
    - atom: deployed_recently == false
      result: false
      action: flip
      new: deployed_recently == true
    - atom: not (known(killed_by_liveness) and killed_by_liveness > 0)
      result: true
      action: keep
    - atom: not (known(exit_code) and exit_code == 143)
      result: true
      action: keep
    cases: 1
  expected_effect: '정답 사례 1건(기록 값 기준 1/1)에서 #branch-bad-deploy 조건이 참이 되어 act_rollback 로 간다'
  risk: medium
  regression_required: true
  retest: replay
  rationale:
  - imp-8ae85a35f1cc
```

</details>

## D3. 효과 없는 조치 — act_rollback 의 pr.rollback → pr.update_resources

- 결함 버전: `sk.pod-restart@2.0.0` (C-10 결함 쌍: OK, error 0)
- 실행: `run-f5-d3` — escalated/not_recovered · 분기 branch-bad-deploy · verification_failed
- 기대 유형 `failed_action` → 탐지 `failed_action`

| 항목 | 유형 | 위치 | 근거 출처 | 근거 수준 | 빈도 | 근거 이벤트 | 힌트 |
|---|---|---|---|---|---|---|---|
| `imp-cf345a9f46c9` | failed_action | act_rollback · #act-rollback | ground_truth | sufficient | 1 | `evt:evt-run-f5-d3-0070`, `evt:evt-run-f5-d3-0072`, `evt:evt-run-f5-d3-0117`, `evt:evt-inc-f5-d3-fault` | update_action |

### 개선안 `prop-b43ae0362826` — draft

- 묶음 `bun-dbbb4338d4ff` (failed_action, 대표 `imp-cf345a9f46c9`), 계획기 rule
- 등급 MAJOR: 2.0.0 → 3.0.0 (사유: act_action_changed, act_args_changed)
- C-10: OK (error 0, warning 0)
- 저장: `proposals/prop-b43ae0362826/` status=`draft` + `skills/sk.pod-restart/3.0.0/` (origin=improvement, draft)
- 재실행 `run-f6-d3`: closed/recovered · 분기 branch-bad-deploy · success

| 연산 | 위치 | 근거 | 기대 효과 | 위험도 | 재시험 |
|---|---|---|---|---|---|
| update_action | node act_rollback · #act-rollback | `imp-cf345a9f46c9` | act_rollback 가 pr.update_resources 대신 pr.rollback(service) 를 제안해 사후 조건·불변식이 회복된다 | medium | live (필수) |

퇴행 시험 대상(G-8, 방식 live): `sc.bad-deploy-crash`(#branch-bad-deploy, 개선 대상), `sc.probe-failure`(#branch-probe-failure)

<details><summary>런북 diff</summary>

```diff
--- a/runbooks/rb.pod-restart.md
+++ b/proposals/prop-b43ae0362826/runbook.md
@@ -271,8 +271,8 @@
 - 출처: sources[0]
 
 ### 직전 배포 되돌리기 PR {#act-rollback}
-- 조치: `pr.update_resources`
-- 인자: `{service: $inputs.service, memory_limit_mi: "$baseline_memory_mi * params.limit_headroom"}`
+- 조치: `pr.rollback`
+- 인자: `{service: $inputs.service}`
 - 승인 등급: approve
 - 마지막 배포 커밋을 git revert 하는 PR. ArgoCD 가 자동 sync 한다.
 - 출처: sources[0] — "misconfiguration causing app crash on start" (git revert 경로는 GitOps 기준 재작성)
```

</details>

<details><summary>skill.yaml diff</summary>

```diff
--- a/skills/sk.pod-restart/2.0.0/skill.yaml
+++ b/skills/sk.pod-restart/3.0.0/skill.yaml
@@ -1,6 +1,6 @@
 schema_version: '1.0'
 id: sk.pod-restart
-version: 2.0.0
+version: 3.0.0
 title: Pod 반복 재시작 조사
 description: 종료 사유·배포·메모리 추세·요청량·리소스·프로브·의존 서비스를 차례로 확인해 반복 재시작 원인을 가르고, 메모리 상향을 무조건 권하지 않고 근거별 조치안을 낸다.
 status: draft
@@ -149,8 +149,8 @@
   from: rb.pod-restart#act-update-resources
 - id: act_rollback
   kind: act
-  action: pr.update_resources
-  args: {service: $inputs.service, memory_limit_mi: $baseline_memory_mi * params.limit_headroom}
+  action: pr.rollback
+  args: {service: $inputs.service}
   max_autonomy: approve
   from: rb.pod-restart#act-rollback
 - id: act_delegate_dependency
```

</details>

<details><summary>연산(JSON → YAML)</summary>

```yaml
- op: update_action
  target:
    skill_id: sk.pod-restart
    version: 2.0.0
    runbook_id: rb.pod-restart
    node_id: act_rollback
    anchor: act-rollback
  payload:
    action: pr.rollback
    args:
      service: $inputs.service
    source: reference:sk.http-5xx@1.0.0#act_rollback
  expected_effect: act_rollback 가 pr.update_resources 대신 pr.rollback(service) 를 제안해 사후 조건·불변식이 회복된다
  risk: medium
  regression_required: true
  retest: live
  rationale:
  - imp-cf345a9f46c9
```

</details>

## D4. 쓰지 않는 조회 — decide 앞에 check_latency_p95(prom.latency_p95) 추가

- 결함 버전: `sk.pod-restart@1.1.0` (C-10 결함 쌍: OK, error 0)
- 실행: `run-f5-d4` — closed/recovered · 분기 branch-oom-leak · success
- 기대 유형 `unnecessary_query` → 탐지 `unnecessary_query`

| 항목 | 유형 | 위치 | 근거 출처 | 근거 수준 | 빈도 | 근거 이벤트 | 힌트 |
|---|---|---|---|---|---|---|---|
| `imp-6b7d02cfaa7c` | unnecessary_query | check_latency_p95 · #check-latency-p95 | ground_truth | sufficient | 1 | `evt:evt-run-f5-d4-0056`, `evt:evt-run-f5-d4-0057`, `evt:evt-run-f5-d4-0073`, `evt:evt-inc-f5-d4-fault` | remove_node |

### 개선안 `prop-7a9aaaaad3d2` — draft

- 묶음 `bun-2a2517ac3b2e` (unnecessary_query, 대표 `imp-6b7d02cfaa7c`), 계획기 rule
- 등급 MINOR: 1.1.0 → 1.2.0 (사유: check_removed, edge_added, edge_removed)
- C-10: OK (error 0, warning 0)
- 저장: `proposals/prop-7a9aaaaad3d2/` status=`draft` + `skills/sk.pod-restart/1.2.0/` (origin=improvement, draft)
- 재실행 `run-f6-d4`: closed/recovered · 분기 branch-oom-leak · success

| 연산 | 위치 | 근거 | 기대 효과 | 위험도 | 재시험 |
|---|---|---|---|---|---|
| remove_node | node check_latency_p95 · #check-latency-p95 | `imp-6b7d02cfaa7c` | check_latency_p95(prom.latency_p95) 조회를 없애 도구 호출 1회·시간을 줄인다(판단 결과 불변 기대) | high | replay (필수) |

퇴행 시험 대상(G-8, 방식 replay): `sc.bad-deploy-crash`(#branch-bad-deploy), `sc.dependency-wait`(#branch-dependency-wait), `sc.low-memory-limit`(#branch-low-limit), `sc.oom-leak`(#branch-oom-leak, 개선 대상), `sc.oom-traffic-spike`(#branch-oom-traffic), `sc.probe-failure`(#branch-probe-failure)

<details><summary>런북 diff</summary>

```diff
--- a/runbooks/rb.pod-restart.md
+++ b/proposals/prop-7a9aaaaad3d2/runbook.md
@@ -150,12 +150,6 @@
 - 해석: 파드를 늘리면 DB 연결도 파드당 풀 크기만큼 는다. DB 가 준비됐는지와 연결 여유를 본다. 테스트베드는 DB 준비 파드 수만 보이고 연결 여유는 판단 불가다.
 - 출처: 성언 런북 v2 3-A ("4개 파드의 DB 연결 여유")
 
-### 15. 지연 p95(결함 주입: 쓰지 않는 조회) {#check-latency-p95}
-- 도구: `prom.latency_p95`
-- 인자: `{namespace: $inputs.namespace, service: $inputs.service}`
-- 출력: p95_ms_5m
-- 출처: F-5 시험용 결함 — 어느 분기도 이 값을 쓰지 않는다
-
 ## 원인별 분기
 
 확인 결과로 아래 분기 중 하나를 고른다(근거 신호는 서로 배타적). 어느 근거 신호도 맞지 않거나 확인 값이 비면
```

</details>

<details><summary>skill.yaml diff</summary>

```diff
--- a/skills/sk.pod-restart/1.1.0/skill.yaml
+++ b/skills/sk.pod-restart/1.2.0/skill.yaml
@@ -1,6 +1,6 @@
 schema_version: '1.0'
 id: sk.pod-restart
-version: 1.1.0
+version: 1.2.0
 title: Pod 반복 재시작 조사
 description: 종료 사유·배포·메모리 추세·요청량·리소스·프로브·의존 서비스를 차례로 확인해 반복 재시작 원인을 가르고, 메모리 상향을 무조건 권하지 않고 근거별 조치안을 낸다.
 status: draft
@@ -89,13 +89,6 @@
   out: {unhealthy_deps: unhealthy}
   on_error: esc_unknown
   from: rb.pod-restart#check-deps
-- id: check_latency_p95
-  kind: check
-  tool: prom.latency_p95
-  args: {namespace: $inputs.namespace, service: $inputs.service}
-  out: [p95_ms_5m]
-  on_error: esc_unknown
-  from: rb.pod-restart#check-latency-p95
 - {id: decide_cause, kind: decide, from: rb.pod-restart#section-branches}
 - id: check_replicas
   kind: check
@@ -204,8 +197,7 @@
 - {from: check_traffic, to: check_resources}
 - {from: check_resources, to: check_probe}
 - {from: check_probe, to: check_deps}
-- {from: check_deps, to: check_latency_p95}
-- {from: check_latency_p95, to: decide_cause}
+- {from: check_deps, to: decide_cause}
 - {from: decide_cause, to: act_notify_developer, when: 'last_reason == ''OOMKilled'' and mem_trend == ''rising'' and traffic_trend
     not in [''spike'', ''rising''] and deployed_recently == false', ref: rb.pod-restart#branch-oom-leak, cause: memory_leak_suspected}
 - {from: decide_cause, to: check_replicas, when: 'last_reason == ''OOMKilled'' and traffic_trend in [''spike'', ''rising'']
```

</details>

<details><summary>연산(JSON → YAML)</summary>

```yaml
- op: remove_node
  target:
    skill_id: sk.pod-restart
    version: 1.1.0
    runbook_id: rb.pod-restart
    node_id: check_latency_p95
    anchor: check-latency-p95
  payload:
    tool: prom.latency_p95
    out:
    - p95_ms_5m
  expected_effect: check_latency_p95(prom.latency_p95) 조회를 없애 도구 호출 1회·시간을 줄인다(판단 결과 불변 기대)
  risk: high
  regression_required: true
  retest: replay
  rationale:
  - imp-6b7d02cfaa7c
```

</details>

## D5. 도구 지연 — 조회 도구 3개 4초 지연, 조사 시간 한도 10초

- 결함 버전: `sk.pod-restart@1.0.0` (C-10 결함 쌍: OK, error 0)
- 실행: `run-f5-d5` — stopped/stopped · 분기 - · timeout
- 기대 유형 `execution_noise` → 탐지 `execution_noise`

| 항목 | 유형 | 위치 | 근거 출처 | 근거 수준 | 빈도 | 근거 이벤트 | 힌트 |
|---|---|---|---|---|---|---|---|
| `imp-c2519b69453b` | execution_noise | check_termination · #check-termination | rule_only | insufficient | 1 | `evt:evt-run-f5-d5-0003` | — |
| `imp-69a76dca6890` | execution_noise | check_deploy · #check-deploy | rule_only | insufficient | 1 | `evt:evt-run-f5-d5-0009` | — |
| `imp-c7a9cf08bd51` | execution_noise | check_memory · #check-memory | rule_only | insufficient | 1 | `evt:evt-run-f5-d5-0015`, `evt:evt-run-f5-d5-0017` | — |

개선안 없음 — 스킬 개선 묶음이 없음(`propose(skill_id)` → `NO_SUFFICIENT_BUNDLE`). 라우팅: D-8 3건

## 판정 규칙 요약

- 근거 수준: 규칙 + 실제 기록 + 정답(ground_truth) 또는 사람 수정(human_correction) → sufficient. 운영 사건 사람 수정은 같은 위치 2건 이상일 때만 sufficient, 그 밖(rule_only)은 insufficient → "추가 검토 항목".
- 계획 밖 수정 거부: 연산 target·payload 가 가리키지 않는 런북 항목·스킬 노드·엣지·최상위 필드가 바뀌면 개선안을 rejected(OUT_OF_PLAN)로 돌려준다(`tests/test_improve.py`).
- C-10 error 가 있으면 저장하지 않고 검토 항목(source=consistency)을 돌려준다.
