# C-10 런북·스킬 일관성 검사 보고서

> 재생성: `.venv/bin/python -m sero.consistency.report --out docs/reports/C-10-consistency.md` (테스트가 재생성 결과와 이 파일의 일치를 확인한다).
> 검사기: `sero.consistency.check_consistency` — 노드 `from` 앵커·엣지 `ref` 로 런북 항목과 매칭, 런북 키 라인만 읽는다(결정적).
> CLI: `sero consistency <runbook.md> <skill.yaml|dir> [--json]` · API: `POST /consistency`.

## 비교 항목

| 분류 | 검사 | 대표 코드 |
|---|---|---|
| missing_check | 런북 "확인 순서" 항목마다 check 노드(from 앵커) | CHECK_NODE_MISSING |
| missing_branch | 런북 "원인별 분기"마다 when 조건 엣지(ref 또는 대상 노드 from), `근거 신호: else` 는 else 엣지 | BRANCH_EDGE_MISSING, BRANCH_WHEN_MISSING, BRANCH_ELSE_MISSING |
| action_mismatch | 런북 조치마다 act 노드·조치 이름 일치, 분기 `다음` 조치로 이어짐 | ACT_NODE_MISSING, ACTION_MISMATCH, BRANCH_ACTION_UNLINKED |
| approval_mismatch | act 노드 `max_autonomy` = 런북 `승인 등급`(정책 ID 는 경고) | APPROVAL_MISMATCH, APPROVAL_MISSING |
| missing_verify | verify 노드 + `skill.verify`, 불변식·사후 조건·유지 시간 일치 | VERIFY_NODE_MISSING, VERIFY_SPEC_MISSING, VERIFY_INVARIANT_MISSING |
| hallucination | from 없음·형식 오류·다른 런북·없는 앵커를 가리키는 노드, 없는 앵커를 가리키는 엣지 ref | NODE_FROM_MISSING, NODE_ANCHOR_UNKNOWN, EDGE_REF_UNKNOWN |
| tool_mismatch | 확인 항목 `도구` = check 노드 `tool` | TOOL_MISMATCH |
| condition_mismatch | 분기 `근거 신호` = 엣지 `when`(ast 정규화 비교) | CONDITION_MISMATCH(경고), CONDITION_REFINED(정보) |

하향 규칙(런북이 스스로 "자동화 불가·근거 미확인"이라 표시한 항목은 오류가 아니라 사람 검토 대상):

- **R1-unverified**: 런북 항목에 (미확인) 표시 → 한 단계 하향(승인 등급 불일치 제외)
- **R2-manual-check**: 도구 키 라인이 없는 확인 항목(사람이 하는 단계) → check 노드 누락은 warning
- **R3-orphan-action**: 어느 분기 '다음'에도 없는 조치 → act 노드 누락은 warning
- 사람이 한 분기를 원인별 엣지 여러 개로 나눈 경우(같은 ref, 다른 cause) 조건 불일치는 정보(CONDITION_REFINED).

분류 목록: missing_check, missing_branch, action_mismatch, approval_mismatch, missing_verify, hallucination, tool_mismatch, condition_mismatch. `ok` = error 0.

## 1. C-1~C-4 정답 쌍 (사람이 쓴 런북 ↔ 사람이 쓴 스킬)

| 대상 | 런북 ↔ 스킬 | 결과 | 오류 | 경고 | 정보 | 확인 | 분기 | 조치 | 복구 | 출처 없는 노드 |
|---|---|---|---|---|---|---|---|---|---|---|
| C-1 | `rb.pod-restart` ↔ `sk.pod-restart@1.0.0` | OK | 0 | 0 | 0 | 14/14 | 10/10 | 6/6 | 2/2 | 0 |
| C-2 | `rb.resource-usage` ↔ `sk.resource-usage@1.0.0` | OK | 0 | 0 | 4 | 14/15 | 5/5 | 9/9 | 1/1 | 0 |
| C-3 | `rb.http-5xx` ↔ `sk.http-5xx@1.0.0` | OK | 0 | 0 | 0 | 9/9 | 6/6 | 3/3 | 1/1 | 0 |
| C-4 | `rb.deploy-failure` ↔ `sk.deploy-failure@1.0.0` | OK | 0 | 0 | 2 | 11/11 | 2/2 | 4/4 | 1/1 | 0 |

### 일관성 검사 — `rb.pod-restart` ↔ `sk.pod-restart@1.0.0`

- 결과: **OK** — 오류 0, 경고 0, 정보 0
- 대응: 확인 순서 14/14, 원인별 분기 10/10, 조치 6/6, 복구 확인 2/2, 출처 없는 노드(환각 후보) 0/25

불일치 없음.

### 일관성 검사 — `rb.resource-usage` ↔ `sk.resource-usage@1.0.0`

- 결과: **OK** — 오류 0, 경고 0, 정보 4
- 대응: 확인 순서 14/15, 원인별 분기 5/5, 조치 9/9, 복구 확인 1/1, 출처 없는 노드(환각 후보) 0/27
- 분류별: missing_check 1, condition_mismatch 3

| 심각도 | 분류 | 코드 | 위치(런북 앵커 · 노드 · 엣지) | 이유 |
|---|---|---|---|---|
| info | missing_check | CHECK_NODE_MISSING | rb.resource-usage#check-traces | 확인 항목 #check-traces 에 대응하는 check 노드가 없습니다 — 런북에 도구가 없어 사람이 확인하는 단계 _(하향: R2-manual-check, R1-unverified)_ |
| info | condition_mismatch | CONDITION_REFINED | rb.resource-usage#branch-traffic-proportional · edge:decide_cause->act_scale_out | 분기 #branch-traffic-proportional 를 원인별 엣지 2개(hpa_max_reached, traffic_spike)로 세분화했습니다 — 런북 근거 신호와 문자열이 다릅니다(런북에 원인별 근거 신호를 쓰면 일치) |
| info | condition_mismatch | CONDITION_REFINED | rb.resource-usage#branch-app-behavior · edge:decide_cause->act_notify_developer | 분기 #branch-app-behavior 를 원인별 엣지 2개(app_cache_growth, memory_leak_suspected)로 세분화했습니다 — 런북 근거 신호와 문자열이 다릅니다(런북에 원인별 근거 신호를 쓰면 일치) |
| info | condition_mismatch | CONDITION_REFINED | rb.resource-usage#branch-config-limit · edge:decide_cause->act_update_memory_limit | 분기 #branch-config-limit 를 원인별 엣지 3개(cpu_limit_too_low, hpa_max_reached, memory_limit_too_low)로 세분화했습니다 — 런북 근거 신호와 문자열이 다릅니다(런북에 원인별 근거 신호를 쓰면 일치) |

### 일관성 검사 — `rb.http-5xx` ↔ `sk.http-5xx@1.0.0`

- 결과: **OK** — 오류 0, 경고 0, 정보 0
- 대응: 확인 순서 9/9, 원인별 분기 6/6, 조치 3/3, 복구 확인 1/1, 출처 없는 노드(환각 후보) 0/18

불일치 없음.

### 일관성 검사 — `rb.deploy-failure` ↔ `sk.deploy-failure@1.0.0`

- 결과: **OK** — 오류 0, 경고 0, 정보 2
- 대응: 확인 순서 11/11, 원인별 분기 2/2, 조치 4/4, 복구 확인 1/1, 출처 없는 노드(환각 후보) 0/19
- 분류별: condition_mismatch 2

| 심각도 | 분류 | 코드 | 위치(런북 앵커 · 노드 · 엣지) | 이유 |
|---|---|---|---|---|
| info | condition_mismatch | CONDITION_REFINED | rb.deploy-failure#branch-new-revision · edge:decide_cause->act_argocd_rollback | 분기 #branch-new-revision 를 원인별 엣지 2개(bad_deploy, image_pull_failure)로 세분화했습니다 — 런북 근거 신호와 문자열이 다릅니다(런북에 원인별 근거 신호를 쓰면 일치) |
| info | condition_mismatch | CONDITION_REFINED | rb.deploy-failure#branch-cluster-cause · edge:decide_cause->act_notify_quota | 분기 #branch-cluster-cause 를 원인별 엣지 2개(cluster_capacity_shortage, quota_exceeded)로 세분화했습니다 — 런북 근거 신호와 문자열이 다릅니다(런북에 원인별 근거 신호를 쓰면 일치) |

## 2. C-7 변환 결과 (C-1~C-4 런북 → 변환 스킬)

변환 파이프라인(`convert_runbook`)은 기본으로 이 검사를 훅으로 돌려 검토 항목(source=consistency)에 합친다.

| 대상 | 런북 ↔ 스킬 | 결과 | 오류 | 경고 | 정보 | 확인 | 분기 | 조치 | 복구 | 출처 없는 노드 |
|---|---|---|---|---|---|---|---|---|---|---|
| C-1 | `rb.pod-restart` ↔ `sk.pod-restart@0.1.0` | OK | 0 | 0 | 0 | 14/14 | 10/10 | 6/6 | 2/2 | 0 |
| C-2 | `rb.resource-usage` ↔ `sk.resource-usage@0.1.0` | OK | 0 | 0 | 1 | 14/15 | 5/5 | 9/9 | 1/1 | 0 |
| C-3 | `rb.http-5xx` ↔ `sk.http-5xx@0.1.0` | OK | 0 | 0 | 0 | 9/9 | 6/6 | 3/3 | 1/1 | 0 |
| C-4 | `rb.deploy-failure` ↔ `sk.deploy-failure@0.1.0` | OK | 0 | 0 | 0 | 11/11 | 2/2 | 4/4 | 1/1 | 0 |

### 오픈소스 import 예 — kube-prometheus KubePodCrashLooping

원문에 분기·복구 기준이 없어 importer 가 `(미확인)` else 분기·복구 확인을 넣고 조치 후보를 분기에 잇지 않는다 → R1·R2·R3 하향으로 오류 0, 경고·정보만 남는다(사람이 채워야 할 지점).

| 대상 | 런북 ↔ 스킬 | 결과 | 오류 | 경고 | 정보 | 확인 | 분기 | 조치 | 복구 | 출처 없는 노드 |
|---|---|---|---|---|---|---|---|---|---|---|
| import | `rb.kube-pod-crash-looping` ↔ `sk.kube-pod-crash-looping@0.1.0` | OK | 0 | 2 | 7 | 5/12 | 1/1 | 0/1 | 0/1 | 0 |

#### 일관성 검사 — `rb.kube-pod-crash-looping` ↔ `sk.kube-pod-crash-looping@0.1.0`

- 결과: **OK** — 오류 0, 경고 2, 정보 7
- 대응: 확인 순서 5/12, 원인별 분기 1/1, 조치 0/1, 복구 확인 0/1, 출처 없는 노드(환각 후보) 0/7
- 분류별: missing_check 7, action_mismatch 1, missing_verify 1

| 심각도 | 분류 | 코드 | 위치(런북 앵커 · 노드 · 엣지) | 이유 |
|---|---|---|---|---|
| warning | action_mismatch | ACT_NODE_MISSING | rb.kube-pod-crash-looping#act-talk-developers-read-documentation | 런북 조치 #act-talk-developers-read-documentation(`notify.developer`)에 대응하는 act 노드가 없습니다 — 어느 분기의 '다음'에도 없는 조치 _(하향: R3-orphan-action)_ |
| warning | missing_verify | VERIFY_NODE_MISSING | rb.kube-pod-crash-looping#verify-recovery | 복구 확인 #verify-recovery 에 대응하는 verify 노드가 없습니다(조치 성공만으로 복구 판정 금지) _(하향: R1-unverified)_ |
| info | missing_check | CHECK_NODE_MISSING | rb.kube-pod-crash-looping#check-app-responding-extremely-slow | 확인 항목 #check-app-responding-extremely-slow 에 대응하는 check 노드가 없습니다 — 런북에 도구가 없어 사람이 확인하는 단계 _(하향: R2-manual-check, R1-unverified)_ |
| info | missing_check | CHECK_NODE_MISSING | rb.kube-pod-crash-looping#check-misconfiguration-causing-app-crash | 확인 항목 #check-misconfiguration-causing-app-crash 에 대응하는 check 노드가 없습니다 — 런북에 도구가 없어 사람이 확인하는 단계 _(하향: R2-manual-check, R1-unverified)_ |
| info | missing_check | CHECK_NODE_MISSING | rb.kube-pod-crash-looping#check-missing-files-configmaps-secrets | 확인 항목 #check-missing-files-configmaps-secrets 에 대응하는 check 노드가 없습니다 — 런북에 도구가 없어 사람이 확인하는 단계 _(하향: R2-manual-check, R1-unverified)_ |
| info | missing_check | CHECK_NODE_MISSING | rb.kube-pod-crash-looping#check-read-only-filesystem | 확인 항목 #check-read-only-filesystem 에 대응하는 check 노드가 없습니다 — 런북에 도구가 없어 사람이 확인하는 단계 _(하향: R2-manual-check, R1-unverified)_ |
| info | missing_check | CHECK_NODE_MISSING | rb.kube-pod-crash-looping#check-wrong-user-permissions | 확인 항목 #check-wrong-user-permissions 에 대응하는 check 노드가 없습니다 — 런북에 도구가 없어 사람이 확인하는 단계 _(하향: R2-manual-check, R1-unverified)_ |
| info | missing_check | CHECK_NODE_MISSING | rb.kube-pod-crash-looping#check-lack-special-capabilities-securitycontext | 확인 항목 #check-lack-special-capabilities-securitycontext 에 대응하는 check 노드가 없습니다 — 런북에 도구가 없어 사람이 확인하는 단계 _(하향: R2-manual-check, R1-unverified)_ |
| info | missing_check | CHECK_NODE_MISSING | rb.kube-pod-crash-looping#check-app-executed-different-directory | 확인 항목 #check-app-executed-different-directory 에 대응하는 check 노드가 없습니다 — 런북에 도구가 없어 사람이 확인하는 단계 _(하향: R2-manual-check, R1-unverified)_ |

## 3. 누락 사례 (카드 필수 시험)

### 3.1 분기 삭제 — sk.pod-restart 에서 #branch-oom-leak 엣지(와 그 분기로만 가던 act 노드) 제거

- 기대 검출: BRANCH_EDGE_MISSING, ACT_NODE_MISSING → 검출 2/2

#### 일관성 검사 — `rb.pod-restart` ↔ `sk.pod-restart@1.0.0`

- 결과: **FAIL** — 오류 2, 경고 0, 정보 0
- 대응: 확인 순서 14/14, 원인별 분기 9/10, 조치 5/6, 복구 확인 2/2, 출처 없는 노드(환각 후보) 0/24
- 분류별: missing_branch 1, action_mismatch 1

| 심각도 | 분류 | 코드 | 위치(런북 앵커 · 노드 · 엣지) | 이유 |
|---|---|---|---|---|
| error | missing_branch | BRANCH_EDGE_MISSING | rb.pod-restart#branch-oom-leak | 분기 #branch-oom-leak 를 구현하는 엣지가 없습니다(엣지 ref 또는 대상 노드 from 으로 찾지 못함) |
| error | action_mismatch | ACT_NODE_MISSING | rb.pod-restart#act-notify-developer | 런북 조치 #act-notify-developer(`notify.developer`)에 대응하는 act 노드가 없습니다 |

### 3.2 출처 없는 노드 — sk.http-5xx 의 decide_cause 앞에 from 없는 노드·없는 앵커 노드 삽입

- 기대 검출: NODE_FROM_MISSING, NODE_ANCHOR_UNKNOWN → 검출 2/2

#### 일관성 검사 — `rb.http-5xx` ↔ `sk.http-5xx@1.0.0`

- 결과: **FAIL** — 오류 2, 경고 0, 정보 0
- 대응: 확인 순서 9/9, 원인별 분기 6/6, 조치 3/3, 복구 확인 1/1, 출처 없는 노드(환각 후보) 2/20
- 분류별: hallucination 2

| 심각도 | 분류 | 코드 | 위치(런북 앵커 · 노드 · 엣지) | 이유 |
|---|---|---|---|---|
| error | hallucination | NODE_FROM_MISSING | node:check_node_restart | 노드 check_node_restart(check) 에 from(런북 출처)이 없습니다 — 원문 근거 없는 단계(환각 후보) |
| error | hallucination | NODE_ANCHOR_UNKNOWN | node:check_cpu_saturation | 노드 check_cpu_saturation(check) 의 from 앵커 #check-cpu-saturation 가 런북에 없습니다 — 원문 근거 없는 단계(환각 후보) |

## 4. 연결

- C-7: `create_app` 의 `app.state.consistency_hook` = `make_consistency_hook(registries)`, `sero convert` 기본 사용(`--no-consistency` 로 끔) → `consistency.json` + 검토 항목.
- C-9: `attach_lifecycle` — 런북 변경 시 새 리비전과 비교해 `status.json.source_changed.consistency`, 검토 시 최신 런북과 비교해 검토 기록 `consistency` 필드에 첨부, error 가 있으면 승인 거부(`CONSISTENCY_FAILED`, 설정 `consistency.block_approve`).
- 원천 변경 표시 해제: `POST /skills/{id}/{version}/recheck`(ok 인 재검사) 또는 새 버전 활성화로 교체될 때 — `status.json.source_changed_history` 에 보존.
