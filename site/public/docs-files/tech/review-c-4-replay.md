# C-4 재현 검토표 — 배포 실패 (`rb.deploy-failure` / `sk.deploy-failure`)

> 생성: `.venv/bin/python -m sero.executor.report --out-dir docs/reviews` — 수정 금지(테스트가 재생성 결과와 일치를 확인한다).
> 조건: 카탈로그 시드 지식 저장소(스킬 active@default), 시뮬레이터 seed 42·warmup 1800s, 장애 주입 후 시나리오 `observe_after` 시점에 알럿 수신 → D-2 선택 → D-3 실행. 실행 모드 policy-auto 요청(default 프로파일 상한 approve·노드 상한으로 approve 강등, 샌드박스 승인 관문이 자동 승인), 복구 판정 = 스킬 verify(불변식 `stable_for` 동안 OK 유지 + 사후 조건).

정답 시나리오 2건 중 2건 일치, 관련 사례 1건 중 1건 일치.

| 시나리오 | 주입 원인 | 방문 경로 | 선택 분기 | 조치 | 불변식 결과 | 상태/결과 | 정답 일치 |
|---|---|---|---|---|---|---|---|
| sc.image-pull-backoff | image_pull_error → `image_pull_failure` | check_conditions → check_events → check_quota → check_new_pods → check_argocd → check_revision_diff → check_deploy → check_code_diff → check_commit → check_pr → check_code_match → decide_cause → act_argocd_rollback → act_git_revert → verify_recovery → rec_done | `#branch-new-revision` (image_pull_failure) | `argocd.rollback_revision`(service=ad, revision=5cff91fcd02044bdd4ca145afe7b61c8bb2f1e51) [approve] 실행<br>`pr.rollback`(service=ad, commit=d6daa1be80c08f06ca5d06959771c1dcf9e2254d) [approve] 실행 | success: inv.deploy.replicas-available=OK, inv.service.availability=OK; 사후 `rollout_complete == true`=True, `new_rs_ready == replicas`=True (관찰 10분) | closed/recovered | 일치 |
| sc.quota-exceeded | quota_exceeded → `quota_exceeded` | check_conditions → check_events → check_quota → check_new_pods → check_argocd → check_revision_diff → check_deploy → check_code_diff → check_commit → check_pr → check_code_match → decide_cause → act_notify_quota → verify_recovery → rec_done | `#branch-cluster-cause` (quota_exceeded) | `notify.oncall`(service=recommendation, reason=quota_exceeded) [approve] 실행 | success: inv.deploy.replicas-available=OK, inv.service.availability=OK; 사후 `rollout_complete == true`=True, `new_rs_ready == replicas`=True (관찰 15분) | closed/recovered | 일치 |
| sc.bad-deploy-crash (관련) | bad_deploy_crash → `bad_deploy` | check_conditions → check_events → check_quota → check_new_pods → check_argocd → check_revision_diff → check_deploy → check_code_diff → check_commit → check_pr → check_code_match → decide_cause → act_argocd_rollback → act_git_revert → verify_recovery → rec_done | `#branch-new-revision` (bad_deploy) | `argocd.rollback_revision`(service=payment, revision=e7aa0b66330f5ee174eab8d5b2433cdd1d0b1495) [approve] 실행<br>`pr.rollback`(service=payment, commit=df674f07638be4be0a46879fda3d7314407cfa19) [approve] 실행 | success: inv.deploy.replicas-available=OK, inv.service.availability=OK; 사후 `rollout_complete == true`=True, `new_rs_ready == replicas`=True (관찰 10분) | closed/recovered | 일치 |

## 분기 구분

- 정답 시나리오 2건이 서로 다른 분기 2개로 갔다: `#branch-cluster-cause`, `#branch-new-revision`.

## 관련 사례

- sc.bad-deploy-crash: 정답 런북은 `rb.pod-restart` 이지만 같은 장애를 이 런북 관점에서 추적하면 `#branch-new-revision` 로 가야 한다(D-2 선택 없이 `sk.deploy-failure` 직접 실행) — 일치.

## 진단 출력 예시 (sc.image-pull-backoff)

D-3 진단 출력(계약 5, `schemas/diagnosis.schema.json`). `evt:` 링크는 이 실행의 B-12 이벤트 ID.

```json
{
  "incident_id": "inc-image-pull-backoff",
  "skill_id": "sk.deploy-failure",
  "skill_version": "1.0.0",
  "causes": [
    {
      "cause": "image_pull_failure",
      "summary": "rb.deploy-failure#branch-new-revision: progress_deadline_exceeded == true and quota_exceeded == false and ns_quota_exceeded == false and failed_create == 0 and 'FailedScheduling' not in event_reasons and new_rs_ready < new_rs_desired and ready_replicas > new_rs_ready and deployed_recently == true and defect_commit_sha == last_deploy_sha and defect_pr_number > 0 and image_pull_failures > 0",
      "evidence_links": [
        "evt:evt-run-image-pull-backoff-0068",
        "evt:evt-run-image-pull-backoff-0003",
        "evt:evt-run-image-pull-backoff-0009",
        "evt:evt-run-image-pull-backoff-0015",
        "evt:evt-run-image-pull-backoff-0039",
        "evt:evt-run-image-pull-backoff-0051",
        "evt:evt-run-image-pull-backoff-0057",
        "evt:evt-run-image-pull-backoff-0102",
        "evt:evt-run-image-pull-backoff-0103"
      ],
      "counter_evidence": [
        "evt:evt-run-image-pull-backoff-0069",
        "evt:evt-run-image-pull-backoff-0070",
        "evt:evt-run-image-pull-backoff-0071"
      ],
      "status": "remediated",
      "source": "current",
      "branch": "rb.deploy-failure#branch-new-revision",
      "entities": [
        {
          "kind": "Deployment",
          "name": "ad",
          "namespace": "otel-demo",
          "system": "ad",
          "evidence_links": [
            "evt:evt-run-image-pull-backoff-0021"
          ]
        },
        {
          "kind": "Pod",
          "name": "ad-c44976ba8-5a40f",
          "namespace": "otel-demo",
          "system": "ad",
          "evidence_links": [
            "evt:evt-run-image-pull-backoff-0021"
          ]
        },
        {
          "kind": "Pod",
          "name": "ad-c44976ba8-7f998",
          "namespace": "otel-demo",
          "system": "ad",
          "evidence_links": [
            "evt:evt-run-image-pull-backoff-0021"
          ]
        },
        {
          "kind": "Pod",
          "name": "ad-c44976ba8-a25c7",
          "namespace": "otel-demo",
          "system": "ad",
          "evidence_links": [
            "evt:evt-run-image-pull-backoff-0021"
          ]
        },
        {
          "kind": "Pod",
          "name": "ad-fe6ecd7c1-66a02",
          "namespace": "otel-demo",
          "system": "ad",
          "evidence_links": [
            "evt:evt-run-image-pull-backoff-0021"
          ]
        },
        {
          "kind": "Pod",
          "name": "ad-fe6ecd7c1-c7c49",
          "namespace": "otel-demo",
          "system": "ad",
          "evidence_links": [
            "evt:evt-run-image-pull-backoff-0021"
          ]
        }
      ],
      "vocab_match": true
    }
  ],
  "proposals": [
    {
      "action": "argocd.rollback_revision",
      "args": {
        "service": "ad",
        "revision": "5cff91fcd02044bdd4ca145afe7b61c8bb2f1e51"
      },
      "approval_hash": "sha256:b1a95a001f541cda3466119dbfbdd8edf02dfddeae53fadf53cf269e8d5d9e9f",
      "mode": "approve",
      "target": "otel-demo/ad",
      "args_hash": "sha256:a03f70a4ce7659e9f4f446ea347a0e27770cc3c0696cbd2aeb82cf1a515bc9e2",
      "tool_chain": [
        "evt:evt-run-image-pull-backoff-0003",
        "evt:evt-run-image-pull-backoff-0009",
        "evt:evt-run-image-pull-backoff-0015",
        "evt:evt-run-image-pull-backoff-0021",
        "evt:evt-run-image-pull-backoff-0027",
        "evt:evt-run-image-pull-backoff-0033",
        "evt:evt-run-image-pull-backoff-0039",
        "evt:evt-run-image-pull-backoff-0045",
        "evt:evt-run-image-pull-backoff-0051",
        "evt:evt-run-image-pull-backoff-0057",
        "evt:evt-run-image-pull-backoff-0063"
      ],
      "node_id": "act_argocd_rollback",
      "reason": "policy-auto → approve (노드 max_autonomy=approve, 조치 허용=approve, 프로파일 default max_mode=approve)",
      "cause": "image_pull_failure"
    },
    {
      "action": "pr.rollback",
      "args": {
        "service": "ad",
        "commit": "d6daa1be80c08f06ca5d06959771c1dcf9e2254d"
      },
      "approval_hash": "sha256:5711146500056e2b636b49aae0ba7a458be1bb909965fb86c7f39711e33c4fe0",
      "mode": "approve",
      "target": "otel-demo/ad",
      "args_hash": "sha256:0542ff0d419166a91402f2d3c9fab39898adc121c245907ec226512a17178073",
      "tool_chain": [
        "evt:evt-run-image-pull-backoff-0003",
        "evt:evt-run-image-pull-backoff-0009",
        "evt:evt-run-image-pull-backoff-0015",
        "evt:evt-run-image-pull-backoff-0021",
        "evt:evt-run-image-pull-backoff-0027",
        "evt:evt-run-image-pull-backoff-0033",
        "evt:evt-run-image-pull-backoff-0039",
        "evt:evt-run-image-pull-backoff-0045",
        "evt:evt-run-image-pull-backoff-0051",
        "evt:evt-run-image-pull-backoff-0057",
        "evt:evt-run-image-pull-backoff-0063"
      ],
      "node_id": "act_git_revert",
      "reason": "policy-auto → approve (노드 max_autonomy=approve, 조치 허용=approve, 프로파일 default max_mode=approve)",
      "cause": "image_pull_failure"
    }
  ],
  "summary": "[배포 실패 원인·복원 조사] 원인 image_pull_failure(remediated) — 근거 9건, 반대 근거 3건. 조치안: argocd.rollback_revision(approve), pr.rollback(approve). 복구 확인: success (불변식 2개가 10m 동안 OK 유지 + 사후 조건 2개 참). 상태 closed / 결과 recovered.",
  "path": [
    "check_conditions",
    "check_events",
    "check_quota",
    "check_new_pods",
    "check_argocd",
    "check_revision_diff",
    "check_deploy",
    "check_code_diff",
    "check_commit",
    "check_pr",
    "check_code_match",
    "decide_cause",
    "act_argocd_rollback",
    "act_git_revert",
    "verify_recovery",
    "rec_done"
  ],
  "run_id": "run-image-pull-backoff",
  "created_at": "2026-10-07T00:55:00Z",
  "status": "resolved",
  "closure": "remediated",
  "schema_version": 2,
  "vocab_version": "sha256:5cd30e291a649c60432267660cabe81b2dd94c7c3a95eeaddc3b1d6af3a48f18",
  "escalation": null
}
```
