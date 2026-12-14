# C-1 재현 검토표 — Pod 반복 재시작 (`rb.pod-restart` / `sk.pod-restart`)

> 생성: `.venv/bin/python -m sero.executor.report --out-dir docs/reviews` — 수정 금지(테스트가 재생성 결과와 일치를 확인한다).
> 조건: 카탈로그 시드 지식 저장소(스킬 active@default), 시뮬레이터 seed 42·warmup 1800s, 장애 주입 후 시나리오 `observe_after` 시점에 알럿 수신 → D-2 선택 → D-3 실행. 실행 모드 policy-auto 요청(default 프로파일 상한 approve·노드 상한으로 approve 강등, 샌드박스 승인 관문이 자동 승인), 복구 판정 = 스킬 verify(불변식 `stable_for` 동안 OK 유지 + 사후 조건).

정답 시나리오 6건 중 6건 일치.

| 시나리오 | 주입 원인 | 방문 경로 | 선택 분기 | 조치 | 불변식 결과 | 상태/결과 | 정답 일치 |
|---|---|---|---|---|---|---|---|
| sc.bad-deploy-crash | bad_deploy_crash → `bad_deploy` | check_termination → check_deploy → check_memory → check_cpu → check_logs → check_traffic → check_resources → check_probe → check_deps → decide_cause → act_rollback → verify_recovery → rec_done | `#branch-bad-deploy` (bad_deploy) | `pr.rollback`(service=payment) [approve] 실행 | success: inv.pod.no-restart-loop=OK, inv.service.availability=OK; 사후 `restarts_10m == 0`=True, `not (known(waiting_reason) and waiting_reason == 'CreateContainerConfigError')`=True (관찰 18분) | closed/recovered | 일치 |
| sc.dependency-wait | dependency_down → `dependency_unavailable` | check_termination → check_deploy → check_memory → check_cpu → check_logs → check_traffic → check_resources → check_probe → check_deps → decide_cause → act_delegate_dependency → verify_recovery → rec_done | `#branch-dependency-wait` (dependency_unavailable) | `notify.oncall`(service=recommendation, reason=dependency_unavailable) [approve] 실행 | success: inv.pod.no-restart-loop=OK, inv.service.availability=OK; 사후 `restarts_10m == 0`=True, `not (known(waiting_reason) and waiting_reason == 'CreateContainerConfigError')`=True (관찰 25분) | closed/recovered | 일치 |
| sc.low-memory-limit | low_memory_limit → `memory_limit_too_low` | check_termination → check_deploy → check_memory → check_cpu → check_logs → check_traffic → check_resources → check_probe → check_deps → decide_cause → act_update_resources → verify_recovery → rec_done | `#branch-low-limit` (memory_limit_too_low) | `pr.update_resources`(service=cart, memory_limit_mi=384) [approve] 실행 | success: inv.pod.no-restart-loop=OK, inv.service.availability=OK; 사후 `restarts_10m == 0`=True, `not (known(waiting_reason) and waiting_reason == 'CreateContainerConfigError')`=True (관찰 21분) | closed/recovered | 일치 |
| sc.oom-leak | memory_leak → `memory_leak_suspected` | check_termination → check_deploy → check_memory → check_cpu → check_logs → check_traffic → check_resources → check_probe → check_deps → decide_cause → act_notify_developer → verify_recovery → rec_done | `#branch-oom-leak` (memory_leak_suspected) | `notify.developer`(service=recommendation, reason=memory_leak_suspected) [approve] 실행 | success: inv.pod.no-restart-loop=OK, inv.service.availability=OK; 사후 `restarts_10m == 0`=True, `not (known(waiting_reason) and waiting_reason == 'CreateContainerConfigError')`=True (관찰 20분) | closed/recovered | 일치 |
| sc.oom-traffic-spike | traffic_spike → `traffic_spike` | check_termination → check_deploy → check_memory → check_cpu → check_logs → check_traffic → check_resources → check_probe → check_deps → decide_cause → check_replicas → check_node_capacity → check_quota → check_db → act_scale_out → verify_recovery | `#branch-oom-traffic` (traffic_spike) | `pr.scale_out`(service=checkout, replicas=4) [approve] 실행 | failure: inv.pod.no-restart-loop=VIOLATED, inv.service.availability=VIOLATED; 사후  (관찰 41분) | escalated/not_recovered | 일치 |
| sc.probe-failure | probe_failure → `probe_misconfigured` | check_termination → check_deploy → check_memory → check_cpu → check_logs → check_traffic → check_resources → check_probe → check_deps → decide_cause → act_rollback → verify_recovery → rec_done | `#branch-probe-failure` (probe_misconfigured) | `pr.rollback`(service=ad) [approve] 실행 | success: inv.pod.no-restart-loop=OK, inv.service.availability=OK; 사후 `restarts_10m == 0`=True, `not (known(waiting_reason) and waiting_reason == 'CreateContainerConfigError')`=True (관찰 21분) | closed/recovered | 일치 |

## 분기 구분

- 정답 시나리오 6건이 서로 다른 분기 6개로 갔다: `#branch-bad-deploy`, `#branch-dependency-wait`, `#branch-low-limit`, `#branch-oom-leak`, `#branch-oom-traffic`, `#branch-probe-failure`.

### 메모리 부족(OOMKilled)과 다른 종료 원인

| 종료 사유(last_reason) | 시나리오 | 분기 |
|---|---|---|
| Error | sc.bad-deploy-crash | `#branch-bad-deploy` |
| Error | sc.dependency-wait | `#branch-dependency-wait` |
| Error | sc.probe-failure | `#branch-probe-failure` |
| OOMKilled | sc.low-memory-limit | `#branch-low-limit` |
| OOMKilled | sc.oom-leak | `#branch-oom-leak` |
| OOMKilled | sc.oom-traffic-spike | `#branch-oom-traffic` |

- OOMKilled 분기 ['branch-low-limit', 'branch-oom-leak', 'branch-oom-traffic'] 와 그 밖의 종료 사유 분기 ['branch-bad-deploy', 'branch-dependency-wait', 'branch-probe-failure'] 의 교집합: 없음 → 메모리 부족과 다른 원인은 서로 다른 분기로 간다.
- 메모리 누수(sc.oom-leak)에서 실행한 조치: `notify.developer` — 메모리 limit 상향(`pr.update_resources`)을 실행한 시나리오: sc.low-memory-limit.

## 진단 출력 예시 (sc.oom-leak)

D-3 진단 출력(계약 5, `schemas/diagnosis.schema.json`). `evt:` 링크는 이 실행의 B-12 이벤트 ID.

```json
{
  "incident_id": "inc-oom-leak",
  "skill_id": "sk.pod-restart",
  "skill_version": "1.0.0",
  "causes": [
    {
      "cause": "memory_leak_suspected",
      "summary": "rb.pod-restart#branch-oom-leak: last_reason == 'OOMKilled' and mem_trend == 'rising' and traffic_trend not in ['spike', 'rising'] and deployed_recently == false",
      "evidence_links": [
        "evt:evt-run-oom-leak-0056",
        "evt:evt-run-oom-leak-0003",
        "evt:evt-run-oom-leak-0015",
        "evt:evt-run-oom-leak-0033",
        "evt:evt-run-oom-leak-0009",
        "evt:evt-run-oom-leak-0100"
      ],
      "counter_evidence": [
        "evt:evt-run-oom-leak-0057",
        "evt:evt-run-oom-leak-0058",
        "evt:evt-run-oom-leak-0059",
        "evt:evt-run-oom-leak-0060",
        "evt:evt-run-oom-leak-0061",
        "evt:evt-run-oom-leak-0062",
        "evt:evt-run-oom-leak-0063",
        "evt:evt-run-oom-leak-0064",
        "evt:evt-run-oom-leak-0065"
      ],
      "status": "remediated",
      "source": "current",
      "branch": "rb.pod-restart#branch-oom-leak",
      "entities": [
        {
          "kind": "Deployment",
          "name": "recommendation",
          "namespace": "otel-demo",
          "system": "recommendation",
          "evidence_links": [
            "evt:evt-run-oom-leak-0003"
          ]
        },
        {
          "kind": "Pod",
          "name": "recommendation-f273c4aae-6619d",
          "namespace": "otel-demo",
          "system": "recommendation",
          "evidence_links": [
            "evt:evt-run-oom-leak-0003"
          ]
        },
        {
          "kind": "Pod",
          "name": "recommendation-f273c4aae-95f39",
          "namespace": "otel-demo",
          "system": "recommendation",
          "evidence_links": [
            "evt:evt-run-oom-leak-0003"
          ]
        }
      ],
      "vocab_match": true
    }
  ],
  "proposals": [
    {
      "action": "notify.developer",
      "args": {
        "service": "recommendation",
        "reason": "memory_leak_suspected",
        "summary": "recommendation: 요청 평탄 + 메모리 점진 상승(40.96 Mi/분) + OOMKilled — limit 상향 대신 누수 확인 요청",
        "evidence": 40.96
      },
      "approval_hash": "sha256:a5376416acb89f365ec80fd355c1e340bb9a11011e287c3588167b9692d14a50",
      "mode": "approve",
      "target": "otel-demo/recommendation",
      "args_hash": "sha256:f64e019298395ee76db99c1a85c2a819b4da771978d892c6c51c02cd19fa3449",
      "tool_chain": [
        "evt:evt-run-oom-leak-0003",
        "evt:evt-run-oom-leak-0009",
        "evt:evt-run-oom-leak-0015",
        "evt:evt-run-oom-leak-0021",
        "evt:evt-run-oom-leak-0027",
        "evt:evt-run-oom-leak-0033",
        "evt:evt-run-oom-leak-0039",
        "evt:evt-run-oom-leak-0045",
        "evt:evt-run-oom-leak-0051"
      ],
      "node_id": "act_notify_developer",
      "policy": "pol.notify",
      "reason": "policy-auto → approve (노드 max_autonomy=policy-auto, 조치 허용=policy-auto, 프로파일 default max_mode=approve)",
      "cause": "memory_leak_suspected"
    }
  ],
  "summary": "[Pod 반복 재시작 조사] 원인 memory_leak_suspected(remediated) — 근거 6건, 반대 근거 9건. 조치안: notify.developer(approve). 복구 확인: success (불변식 2개가 11m 동안 OK 유지 + 사후 조건 2개 참). 상태 closed / 결과 recovered.",
  "path": [
    "check_termination",
    "check_deploy",
    "check_memory",
    "check_cpu",
    "check_logs",
    "check_traffic",
    "check_resources",
    "check_probe",
    "check_deps",
    "decide_cause",
    "act_notify_developer",
    "verify_recovery",
    "rec_done"
  ],
  "run_id": "run-oom-leak",
  "created_at": "2026-10-07T01:05:00Z",
  "status": "resolved",
  "closure": "remediated",
  "schema_version": 2,
  "vocab_version": "sha256:5cd30e291a649c60432267660cabe81b2dd94c7c3a95eeaddc3b1d6af3a48f18",
  "escalation": null
}
```
