# C-2 재현 검토표 — 자원 사용량 (`rb.resource-usage` / `sk.resource-usage`)

> 생성: `.venv/bin/python -m sero.executor.report --out-dir docs/reviews` — 수정 금지(테스트가 재생성 결과와 일치를 확인한다).
> 조건: 카탈로그 시드 지식 저장소(스킬 active@default), 시뮬레이터 seed 42·warmup 1800s, 장애 주입 후 시나리오 `observe_after` 시점에 알럿 수신 → D-2 선택 → D-3 실행. 실행 모드 policy-auto 요청(default 프로파일 상한 approve·노드 상한으로 approve 강등, 샌드박스 승인 관문이 자동 승인), 복구 판정 = 스킬 verify(불변식 `stable_for` 동안 OK 유지 + 사후 조건).

정답 시나리오 3건 중 3건 일치, 관련 사례 1건 중 1건 일치.

| 시나리오 | 주입 원인 | 방문 경로 | 선택 분기 | 조치 | 불변식 결과 | 상태/결과 | 정답 일치 |
|---|---|---|---|---|---|---|---|
| sc.cpu-throttling | cpu_limit_low → `cpu_limit_too_low` | check_memory → check_cpu → check_traffic → check_latency → check_errors → check_restarts → check_limits → check_hpa → check_deploy → decide_cause → act_update_cpu_limit → verify_recovery → rec_done | `#branch-config-limit` (cpu_limit_too_low) | `pr.update_resources`(service=product-catalog, cpu_limit_m=240.0, cpu_request_m=50.0) [approve] 실행 | success: inv.latency.p95=OK, inv.service.availability=OK, inv.pod.no-restart-loop=OK; 사후 `error_ratio_5m < params.error_ratio_max`=True, `restarts_10m == 0`=True (관찰 10분) | closed/recovered | 일치 |
| sc.hpa-maxed | hpa_maxed → `hpa_max_reached` | check_memory → check_cpu → check_traffic → check_latency → check_errors → check_restarts → check_limits → check_hpa → check_deploy → decide_cause → act_scale_out → verify_recovery → rec_done | `#branch-traffic-proportional` (hpa_max_reached) | `pr.scale_out`(service=frontend, replicas=4) [approve] 실행 | success: inv.latency.p95=OK, inv.service.availability=OK, inv.pod.no-restart-loop=OK; 사후 `error_ratio_5m < params.error_ratio_max`=True, `restarts_10m == 0`=True (관찰 13분) | closed/recovered | 일치 |
| sc.resource-noise | resource_noise → `alert_noise` | check_memory → check_cpu → check_traffic → check_latency → check_errors → check_restarts → check_limits → check_hpa → check_deploy → decide_cause → act_tune_alert → verify_recovery → rec_done | `#branch-noise` (alert_noise) | `alert.tune`(alert=SeroContainerMemoryHigh, service=checkout, threshold=0.9) [approve] 실행 | success: inv.latency.p95=OK, inv.service.availability=OK, inv.pod.no-restart-loop=OK; 사후 `error_ratio_5m < params.error_ratio_max`=True, `restarts_10m == 0`=True (관찰 10분) | closed/recovered | 일치 |
| sc.oom-leak (관련) | memory_leak → `memory_leak_suspected` | check_memory → check_cpu → check_traffic → check_latency → check_errors → check_restarts → check_limits → check_hpa → check_deploy → decide_cause → act_notify_developer → verify_recovery → rec_done | `#branch-app-behavior` (memory_leak_suspected) | `notify.developer`(service=recommendation, reason=app_memory_growth) [approve] 실행 | success: inv.latency.p95=OK, inv.service.availability=OK, inv.pod.no-restart-loop=OK; 사후 `error_ratio_5m < params.error_ratio_max`=True, `restarts_10m == 0`=True (관찰 19분) | closed/recovered | 일치 |

## 분기 구분

- 정답 시나리오 3건이 서로 다른 분기 3개로 갔다: `#branch-config-limit`, `#branch-noise`, `#branch-traffic-proportional`.

## 관련 사례

- sc.oom-leak: 정답 런북은 `rb.pod-restart` 이지만 같은 장애를 이 런북 관점에서 추적하면 `#branch-app-behavior` 로 가야 한다(D-2 선택 없이 `sk.resource-usage` 직접 실행) — 일치.

## 진단 출력 예시 (sc.cpu-throttling)

D-3 진단 출력(계약 5, `schemas/diagnosis.schema.json`). `evt:` 링크는 이 실행의 B-12 이벤트 ID.

```json
{
  "incident_id": "inc-cpu-throttling",
  "skill_id": "sk.resource-usage",
  "skill_version": "1.0.0",
  "causes": [
    {
      "cause": "cpu_limit_too_low",
      "summary": "rb.resource-usage#branch-config-limit: traffic_trend not in ['spike', 'rising'] and mem_trend not in ['rising', 'elevated'] and (latency_ratio >= params.latency_ratio_max or error_ratio_5m >= params.error_ratio_max or restarts_10m > 0) and memory_limit_to_baseline >= params.min_limit_to_baseline and throttle_ratio_5m >= params.throttle_ratio_max and demand_to_limit > 1",
      "evidence_links": [
        "evt:evt-run-cpu-throttling-0061",
        "evt:evt-run-cpu-throttling-0015",
        "evt:evt-run-cpu-throttling-0003",
        "evt:evt-run-cpu-throttling-0021",
        "evt:evt-run-cpu-throttling-0027",
        "evt:evt-run-cpu-throttling-0033",
        "evt:evt-run-cpu-throttling-0039",
        "evt:evt-run-cpu-throttling-0009",
        "evt:evt-run-cpu-throttling-0091"
      ],
      "counter_evidence": [
        "evt:evt-run-cpu-throttling-0056",
        "evt:evt-run-cpu-throttling-0057",
        "evt:evt-run-cpu-throttling-0058",
        "evt:evt-run-cpu-throttling-0059",
        "evt:evt-run-cpu-throttling-0060",
        "evt:evt-run-cpu-throttling-0062",
        "evt:evt-run-cpu-throttling-0063",
        "evt:evt-run-cpu-throttling-0064"
      ],
      "status": "remediated",
      "source": "current",
      "branch": "rb.resource-usage#branch-config-limit",
      "entities": [
        {
          "kind": "Deployment",
          "name": "product-catalog",
          "namespace": "otel-demo",
          "system": "product-catalog",
          "evidence_links": [
            "evt:evt-run-cpu-throttling-0033"
          ]
        },
        {
          "kind": "Pod",
          "name": "product-catalog-5d13f9bcd-813e0",
          "namespace": "otel-demo",
          "system": "product-catalog",
          "evidence_links": [
            "evt:evt-run-cpu-throttling-0033"
          ]
        },
        {
          "kind": "Pod",
          "name": "product-catalog-5d13f9bcd-8809b",
          "namespace": "otel-demo",
          "system": "product-catalog",
          "evidence_links": [
            "evt:evt-run-cpu-throttling-0033"
          ]
        }
      ],
      "vocab_match": true
    }
  ],
  "proposals": [
    {
      "action": "pr.update_resources",
      "args": {
        "service": "product-catalog",
        "cpu_limit_m": 240.0,
        "cpu_request_m": 50.0
      },
      "approval_hash": "sha256:1c436c760440a52fc63019125953a11fe555a9c15437de43e76f72f88fc6edcb",
      "mode": "approve",
      "target": "otel-demo/product-catalog",
      "args_hash": "sha256:ed1f9e58898f11072ce9c38f43c7bedc11fea595d75d54fc0cbfe9b583534679",
      "tool_chain": [
        "evt:evt-run-cpu-throttling-0003",
        "evt:evt-run-cpu-throttling-0009",
        "evt:evt-run-cpu-throttling-0015",
        "evt:evt-run-cpu-throttling-0021",
        "evt:evt-run-cpu-throttling-0027",
        "evt:evt-run-cpu-throttling-0033",
        "evt:evt-run-cpu-throttling-0039",
        "evt:evt-run-cpu-throttling-0045",
        "evt:evt-run-cpu-throttling-0051"
      ],
      "node_id": "act_update_cpu_limit",
      "reason": "policy-auto → approve (노드 max_autonomy=approve, 조치 허용=approve, 프로파일 default max_mode=approve)",
      "cause": "cpu_limit_too_low"
    }
  ],
  "summary": "[자원 사용량 원인·영향 조사] 원인 cpu_limit_too_low(remediated) — 근거 9건, 반대 근거 8건. 조치안: pr.update_resources(approve). 복구 확인: success (불변식 3개가 10m 동안 OK 유지 + 사후 조건 2개 참). 상태 closed / 결과 recovered.",
  "path": [
    "check_memory",
    "check_cpu",
    "check_traffic",
    "check_latency",
    "check_errors",
    "check_restarts",
    "check_limits",
    "check_hpa",
    "check_deploy",
    "decide_cause",
    "act_update_cpu_limit",
    "verify_recovery",
    "rec_done"
  ],
  "run_id": "run-cpu-throttling",
  "created_at": "2026-10-07T00:55:00Z",
  "status": "resolved",
  "closure": "remediated",
  "schema_version": 2,
  "vocab_version": "sha256:5cd30e291a649c60432267660cabe81b2dd94c7c3a95eeaddc3b1d6af3a48f18",
  "escalation": null
}
```
