# C-3 재현 검토표 — HTTP 5xx 증가 (`rb.http-5xx` / `sk.http-5xx`)

> 생성: `.venv/bin/python -m sero.executor.report --out-dir docs/reviews` — 수정 금지(테스트가 재생성 결과와 일치를 확인한다).
> 조건: 카탈로그 시드 지식 저장소(스킬 active@default), 시뮬레이터 seed 42·warmup 1800s, 장애 주입 후 시나리오 `observe_after` 시점에 알럿 수신 → D-2 선택 → D-3 실행. 실행 모드 policy-auto 요청(default 프로파일 상한 approve·노드 상한으로 approve 강등, 샌드박스 승인 관문이 자동 승인), 복구 판정 = 스킬 verify(불변식 `stable_for` 동안 OK 유지 + 사후 조건).

정답 시나리오 3건 중 3건 일치.

| 시나리오 | 주입 원인 | 방문 경로 | 선택 분기 | 조치 | 불변식 결과 | 상태/결과 | 정답 일치 |
|---|---|---|---|---|---|---|---|
| sc.deploy-5xx | bad_deploy_errors → `bad_deploy_errors` | check_error_rate → check_deploy → check_flags → check_error_traces → check_logs → check_downstream → check_concurrent_alerts → check_neighbors → check_node_pressure → decide_cause → act_rollback → verify_recovery → rec_done | `#branch-deploy` (bad_deploy_errors) | `pr.rollback`(service=cart) [approve] 실행 | success: inv.service.availability=OK; 사후 `error_ratio_5m < params.error_ratio_max`=True, `max_neighbor_error < params.error_ratio_max`=True, `firing_total == 0`=True (관찰 16분) | closed/recovered | 일치 |
| sc.downstream-5xx | downstream_errors → `downstream_failure` | check_error_rate → check_deploy → check_flags → check_error_traces → check_logs → check_downstream → check_concurrent_alerts → check_neighbors → check_node_pressure → decide_cause → act_delegate_downstream → verify_recovery → rec_done | `#branch-downstream` (downstream_failure) | `notify.oncall`(service=frontend, reason=downstream_failure) [approve] 실행 | success: inv.service.availability=OK; 사후 `error_ratio_5m < params.error_ratio_max`=True, `max_neighbor_error < params.error_ratio_max`=True, `firing_total == 0`=True (관찰 19분) | closed/recovered | 일치 |
| sc.flag-5xx | flag_failure → `flag_change` | check_error_rate → check_deploy → check_flags → check_error_traces → check_logs → check_downstream → check_concurrent_alerts → check_neighbors → check_node_pressure → decide_cause → act_flag_off → verify_recovery → rec_done | `#branch-config-flag` (flag_change) | `pr.update_config`(flag=paymentFailure, variant=off) [approve] 실행 | success: inv.service.availability=OK; 사후 `error_ratio_5m < params.error_ratio_max`=True, `max_neighbor_error < params.error_ratio_max`=True, `firing_total == 0`=True (관찰 14분) | closed/recovered | 일치 |

## 분기 구분

- 정답 시나리오 3건이 서로 다른 분기 3개로 갔다: `#branch-config-flag`, `#branch-deploy`, `#branch-downstream`.

## 진단 출력 예시 (sc.deploy-5xx)

D-3 진단 출력(계약 5, `schemas/diagnosis.schema.json`). `evt:` 링크는 이 실행의 B-12 이벤트 ID.

```json
{
  "incident_id": "inc-deploy-5xx",
  "skill_id": "sk.http-5xx",
  "skill_version": "1.0.0",
  "causes": [
    {
      "cause": "bad_deploy_errors",
      "summary": "rb.http-5xx#branch-deploy: deployed_recently == true and origin_is_self == true and not (known(flag_changes) and flag_changes > 0 and minutes_since_flag_change <= params.change_window_min) and not (known(error_origins) and len(error_origins) > 1)",
      "evidence_links": [
        "evt:evt-run-deploy-5xx-0058",
        "evt:evt-run-deploy-5xx-0009",
        "evt:evt-run-deploy-5xx-0021",
        "evt:evt-run-deploy-5xx-0015",
        "evt:evt-run-deploy-5xx-0039",
        "evt:evt-run-deploy-5xx-0096"
      ],
      "counter_evidence": [
        "evt:evt-run-deploy-5xx-0056",
        "evt:evt-run-deploy-5xx-0057",
        "evt:evt-run-deploy-5xx-0059",
        "evt:evt-run-deploy-5xx-0060"
      ],
      "status": "remediated",
      "source": "current",
      "branch": "rb.http-5xx#branch-deploy",
      "entities": [
        {
          "kind": "Deployment",
          "name": "cart",
          "namespace": "otel-demo",
          "system": "cart",
          "evidence_links": []
        }
      ],
      "vocab_match": true
    }
  ],
  "proposals": [
    {
      "action": "pr.rollback",
      "args": {
        "service": "cart"
      },
      "approval_hash": "sha256:876eae8fc6c1558e9c89342a7cceb9bd24303cbaae2a7d47a9a778192ac2f79a",
      "mode": "approve",
      "target": "otel-demo/cart",
      "args_hash": "sha256:1066a5aeebf0caa3f86e374d414bfeab188190b5491d178f569f9bcf998077a4",
      "tool_chain": [
        "evt:evt-run-deploy-5xx-0003",
        "evt:evt-run-deploy-5xx-0009",
        "evt:evt-run-deploy-5xx-0015",
        "evt:evt-run-deploy-5xx-0021",
        "evt:evt-run-deploy-5xx-0027",
        "evt:evt-run-deploy-5xx-0033",
        "evt:evt-run-deploy-5xx-0039",
        "evt:evt-run-deploy-5xx-0045",
        "evt:evt-run-deploy-5xx-0051"
      ],
      "node_id": "act_rollback",
      "reason": "policy-auto → approve (노드 max_autonomy=approve, 조치 허용=approve, 프로파일 default max_mode=approve)",
      "cause": "bad_deploy_errors"
    }
  ],
  "summary": "[5xx 증가 원인 조사] 원인 bad_deploy_errors(remediated) — 근거 6건, 반대 근거 4건. 조치안: pr.rollback(approve). 복구 확인: success (불변식 1개가 10m 동안 OK 유지 + 사후 조건 3개 참). 상태 closed / 결과 recovered.",
  "path": [
    "check_error_rate",
    "check_deploy",
    "check_flags",
    "check_error_traces",
    "check_logs",
    "check_downstream",
    "check_concurrent_alerts",
    "check_neighbors",
    "check_node_pressure",
    "decide_cause",
    "act_rollback",
    "verify_recovery",
    "rec_done"
  ],
  "run_id": "run-deploy-5xx",
  "created_at": "2026-10-07T01:01:00Z",
  "status": "resolved",
  "closure": "remediated",
  "schema_version": 2,
  "vocab_version": "sha256:5cd30e291a649c60432267660cabe81b2dd94c7c3a95eeaddc3b1d6af3a48f18",
  "escalation": null
}
```
