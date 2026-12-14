
## 본문 <!-- body -->

## 무엇을 하나

이 영역은 알럿을 받은 에이전트가 따를 절차를 사람이 읽는 런북(`rb.*`)과 기계가 실행하는 스킬(`sk.*`)로 나눠 관리한다. 런북이 근거 절차의 원본이고, 스킬의 `skill.yaml`이 실행 그래프의 단일 출처다. 두 문서는 `from` 앵커와 `ref`로 이어지고, 어긋남은 일관성 검사가 잡는다. 저장은 `VersionedStore`로만 하며, 스킬은 버전 단위로 검토·활성화한다.

| 구성 요소 | 역할 | 저장소·식별자 |
|---|---|---|
| 카탈로그 런북·스킬 4쌍 | Alert 1~4 대응 절차와 실행 그래프. `rb.pod-restart`·`sk.pod-restart`(C-1), `rb.resource-usage`·`sk.resource-usage`(C-2), `rb.http-5xx`·`sk.http-5xx`(C-3), `rb.deploy-failure`·`sk.deploy-failure`(C-4) | `catalog/runbooks`, `catalog/skills/<id>/{skill.yaml,SKILL.md}` |
| 런북 서비스(C-5) | 등록·수정·조회·검색·이력·검증. 삭제 없이 `status: deprecated`로 폐기 | `runbooks/<runbook-id>.md`, `RunbookService`, `/runbooks` |
| 시드 | 카탈로그를 멱등 적재하고 reviewed→active까지 올림 | `sero seed`, `seed_catalog`, `activate_seeded` |
| 스킬 생명주기(C-9) | 상태 전이·등급 판정·불변 버전·활성 포인터·원천 변경 표시 | `SkillLifecycle`, `status.json`, `pointers/active.yaml`, `/skills` |
| 일관성 검사(C-10) | 런북 키 라인과 스킬 노드·엣지 비교 | `check_consistency`, `sero consistency`, `POST /consistency` |
| 궤적 규격 검사(C-10) | 호출 기록이 v1 규격을 지켰는지 검사 | `check_trajectory`, `calls_from_events` |
| 테스트베드 런북 v2 | order-api 재시작 대응 수동 절차(RB-ORDER-001) | `docs/runbooks/order-api-pod-restarting-v2.md` |

## 흐름

런북이 먼저 저장소에 올라가고, 스킬은 그 런북을 가리키며 버전으로 쌓인다. 런북이 바뀌면 연결된 스킬에 표시가 붙고, 재검사로 풀린다. 승인 전에 일관성 검사가 게이트로 한 번 더 막는다.

1. 런북을 `RunbookService`로 등록·수정한다. 사유와 근거를 리비전 meta에 남겨 이력 API가 돌려주려는 것이다.
2. 스킬을 `register_version`으로 항상 `draft`로 저장한다. 같은 버전의 내용을 고정하려는 것이다.
3. 카탈로그는 `sero seed`로 적재한다. 두 번 돌려도 새 리비전이 없게 하려는 것이다.
4. 런북이 바뀌면 `on_change` 훅이 연결된 비폐기 스킬 버전에 `source_changed`를 표시하고 일관성 검사를 함께 기록한다. 낡은 스킬이 조용히 활성으로 남지 않게 하려는 것이다.
5. 검토자가 `review`로 `approve`한다. 자격·replay·스키마 검사와 일관성 게이트를 통과해야 `reviewed`가 된다. 안전 경계를 사람이 확인하려는 것이다.
6. `activate`로 활성 포인터를 옮긴다. 실행기는 `get_active`/`list_active`만 읽는다. 검토 전 버전이 실행되지 않게 하려는 것이다.
7. `recheck`로 최신 런북과 다시 비교하고 `ok`이면 `source_changed`를 해제한다. 이력은 `source_changed_history`에 남긴다. 해제를 사람이 하게 하려는 것이다.

| 경우 | 결과 | 이유 |
|---|---|---|
| 승인 시 일관성 `ok is False`이고 게이트 켬 | `CONSISTENCY_FAILED`로 거부 | 불일치 스킬 승인을 막기 위해 |
| 원천 런북이 저장소에 없음 | `ok=None`, `skipped=True` | 비교 대상이 없어서 |
| 런북 파싱 실패 | `ok=False` | 비교할 수 없어서 |
| 작성자가 본인 스킬을 승인 | `SELF_APPROVAL` 거부 | 자기 승인 방지 |
| 같은 버전에 다른 내용 저장 | `ImmutableVersionError`(409, `SKILL_VERSION_EXISTS`) | 같은 버전은 같은 내용이어야 해서 |
| `draft`·`deprecated` 버전 활성화 | 거부(`NOT_REVIEWED` 등) | `reviewed`·`active`만 가능해서 |
| `on_change` 콜백 예외 | 로그만 남기고 저장 유지 | 훅 실패가 저장을 막으면 안 돼서 |

## 규칙·한도

런북·스킬은 카드별로 v1·[P0]·[P1] 범위만 구현했고 [P2]·[P3]는 미착수다. 승인 등급은 `approve`와 `policy-auto`가 섞여 있으며, PR·롤백 계열은 승인 해시 승인 후에만 실행한다.

### 카탈로그 런북·스킬

| 항목 | 값 | 이유·근거 |
|---|---|---|
| 스킬 공통 한도 (`sk.http-5xx`, `sk.deploy-failure`) | `max_steps` 30, `max_tool_calls` 20, `timeout_s` 120, `token_budget` 20000, `max_node_visits` 2 | `skill.yaml` |
| C-1 짧은 재시작 | 조치 없음. `check_recurrence`→`verify_self_recovery`(closure `no_action`) | 스스로 회복하면 조치 대상이 아님 |
| C-1 증설 | 현재의 2배, 상한 4. 노드·quota·DB 사전 확인 | 성언 런북 v2 3-A·4-A |
| C-1 복구 확인 | 11분 유지 | 10분 재시작 알럿 구간을 넘기려고 |
| C-1 임계 | `transient_max_restarts=3`, `transient_max_mem_ratio=0.5`, `transient_max_cpu_ratio=0.8` | 팀 합의 전 값 |
| C-1 메모리 누수 의심 | `pr.update_resources` 제안 안 함, 개발자 전달 | limit 상향은 OOM 시점만 늦춤 |
| C-2 CPU 용량 부족 | 레플리카 = `ceil(현재 × max(CPU, 메모리) ÷ 0.6)`, 상한 4, 승인 대기 | MVP 최대 4. 요청량 지표가 생기면 식을 바꿈(P-3) |
| C-2 노이즈 분기 | `known(latency_ratio) and known(error_ratio_5m)` 가드 | unknown을 영향 없음으로 읽지 않게(P-4) |
| C-3 `SeroHigh5xxRate` | 5분 오류율 > 5%, 최소 요청 수 이상 | 런북 본문 기준. 알럿 정의와의 일치는 미확인 (⚠확인 필요) |
| C-3 파라미터 | `change_window_min=30`, `error_ratio_max=0.01`, 복구 유지 10m | 제안값 |
| C-3 원인 분기 | 배타 신호. 배포·flag 변경 겹침은 `#branch-unknown` | MVP 단순 분기. 다중 원인은 P2 |
| C-3 하위 서비스 원인 | 롤백 없이 `notify.oncall` 위임(`policy-auto`, `pol.notify-oncall`) | 이 서비스에 조치할 대상이 없음 |
| C-4 복원 | 새 리비전만 문제일 때 `argocd.rollback_revision`→`pr.rollback`(둘 다 `approve`) | Argo CD 롤백 뒤 OutOfSync를 Git으로 맞춤 |
| C-4 클러스터 원인 | 복원 없이 `notify.oncall`(`pol.notify-oncall`) | 되돌려도 해결 안 됨 |
| C-4 복구 확인 | `rollout_complete == true`, `new_rs_ready == replicas`, 10m 유지 | 명령 성공만으로 복구 판정 안 함 |
| C-4 원인 코드 | `image_pull_failure`, `bad_deploy`는 같은 `act_argocd_rollback`으로 감 | 조치가 같은 이유는 본문에 없음 (⚠확인 필요) |

### 런북 서비스·시드

| 항목 | 값 | 이유·근거 |
|---|---|---|
| 저장 접근 | `VersionedStore`로만 | 백엔드 교체 가능 |
| 등록·수정 | `reason`·`evidence` 필수 | 이력에 사유를 남기려고 |
| lint | `strict_lint` 기본 False. 별칭은 `LINT_ALERT_ALIAS` 경고만 | 별칭은 `vocab.yaml` 한 곳에서 관리 |
| 폐기 | 삭제 없이 `status: deprecated`로 update | 이력 보존 목적으로 보이나 이유는 명시되지 않음 (⚠확인 필요) |
| 오류 코드 `AUTHOR_REQUIRED`, `REASON_REQUIRED` | 필수 입력 누락 시 | 입력에 근거가 없는 식별자 (⚠확인 필요) |
| 시드 결과 | `created`·`updated`·`skipped`·`failed`. 한 건 실패가 나머지를 막지 않음 | 멱등 적재 |
| 시드 활성 교체 | 이미 활성인 버전의 origin이 `catalog`이고 새 버전이 더 높을 때만 | API로 바꾼 활성을 되돌리지 않으려고 |

### 스킬 생명주기

| 항목 | 값 | 이유·근거 |
|---|---|---|
| 상태 | `draft`→`reviewed`→`active`→`deprecated`. 그 외 전이는 `TransitionError`(409) | `deprecated`는 종착 |
| 상태 저장 | `status.json`. `skill.yaml`의 `status`는 읽지 않음 | `skill.yaml`을 버전마다 불변으로 두려고 |
| 강제 draft origin | `generated`, `improvement`. replay 면제 불가 | 자동 생성물은 사람 검토 필수 |
| 필수 검토 | MAJOR=lead+replay+schema, MINOR=lead·owner+replay+schema, PATCH=lead·owner·reviewer+schema | 등급 규칙은 카드 C-9 기준이며 카드 본문은 확인되지 않음 (⚠확인 필요) |
| 등급 | 공백만 다른 조건식·쿼리는 PATCH, 그 외 쿼리 변경은 MINOR | 동일 의미 판정이 불가능해 보수적으로 |
| profile 이름 | `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`, 1개 이상 | 포인터 키 형식 |
| replay 기본 정책 `upload_replay_reason` | 원천 런북에 `imported_from` 또는 `- 분기 출처:`가 있으면 pass+`result_hash` 필요, 면제 불가 | 이유는 코드 주석(체크리스트 V-5)뿐 (⚠확인 필요) |
| 시드 승인 | reviewer `catalog-seed`, replay waived, ref `tests/test_catalog.py` | 사람이 쓰고 테스트로 분기를 고정한 카탈로그. 방식은 B-7 대기 |
| 반복 승격 | 성공 ≥ `threshold`(3), 실패 ≤ `max_failures`(0)이면 `policy-auto` 후보 제안만 | 적용은 MAJOR 검토를 거침 |
| API | `/skills`, `/skills/{skill_id}/versions`, `/skills/{skill_id}/history`, `/skills/{skill_id}/{version}`, `/skills/{skill_id}/{version}/review`, `/skills/{skill_id}/{version}/activate`, `/skills/{skill_id}/{version}/deprecate`, `/skills/{skill_id}/{version}/recheck` | 경로 일부는 입력에 그대로 나오지 않음 (⚠확인 필요) |

### 일관성 검사

| 항목 | 값 | 이유·근거 |
|---|---|---|
| 입력 | 런북 키 라인만. 자연어는 해석하지 않음 | 같은 입력에 같은 결과 |
| 분류 | `missing_check`, `missing_branch`, `action_mismatch`, `approval_mismatch`, `missing_verify`, `hallucination`, `tool_mismatch`, `condition_mismatch` | `CATEGORIES` |
| `ok` | error 0건 | 판정 기준 |
| 런북 id 불일치 | `RUNBOOK_MISMATCH` 하나만 내고 끝 | 비교가 무의미해서 |
| 하향 | `R1-unverified`, `R2-manual-check`, `R3-orphan-action`은 한 단계 하향 | 런북이 스스로 미확인·자동화 불가로 표시한 항목은 사람 검토 대상 |
| `approval_mismatch` | (미확인)이어도 하향 안 함 | 승인 등급은 안전 경계 |
| 런북에 승인 등급 없음 | 조치 레지스트리 기본값과 비교, warning | 비교 기준 대체 |
| `CONDITION_REFINED` | 같은 `ref`에 원인이 다른 엣지가 여럿이면 info | 사람이 만든 정답 쌍이 원인별로 나눔 |
| 궤적 위반 | `out_of_spec_tool`, `missing_meta`, start·namespace·range, `server_rule` | 보낸 호출만 검사. 막힌 호출은 blocked로만 셈 |
| 궤적 시간 규칙 | `strict_time=False`, start·namespace·range만 위반 처리 | 이유가 주석에 없음 (⚠확인 필요) |
| `CATEGORY_REVIEW_KIND` | `hallucination`과 `missing_branch`가 모두 `missing_anchor`로 매핑 | 스키마를 보지 못했고 이유 불명 (⚠확인 필요) |

## 다른 영역과의 관계

런북·스킬은 선택(D)·실행(D)·검증 영역의 입력이 된다. 계약은 주로 이벤트·API·설정이다.

| 영역 | 이어지는 계약(API·이벤트·설정·알럿) | 영향 |
|---|---|---|
| D-2 스킬 선택 | `POST /select`, `get_active`/`list_active`, 알럿 `SeroHigh5xxRate` 등 | 활성 포인터가 가리키는 스킬만 선택 후보 |
| D-3 실행기 | `skill.yaml` 그래프, `approval.level`, 승인 해시(`action, args_hash, target, tool_chain`) | 조치는 승인 대기 제안으로 남음 |
| C-7 변환 | `make_consistency_hook`, `sero convert --no-consistency` | 변환 결과에 일관성 결과·`review_items` 첨부. C-7 병합 전이라 계약이 전제 상태 (⚠확인 필요) |
| 설정 | `consistency.block_approve`, `consistency_gate` | 켜져 있으면 error 있는 스킬 승인 불가 (⚠확인 필요) |
| 사건·이벤트 | `action.verified`, `action.requested`, `action.executed`, `diagnosis.created`, `mcp.called`, `mcp.result` | 반복 승격 후보와 궤적 검사 입력 |
| 도구 레지스트리 | `prom.error_rate`, `deploy.history`, `flagd.history`, `k8s.get_deployment`, `argocd.app_status`, `pr.rollback`, `notify.oncall` | 스킬 노드가 쓰는 도구와 런북 도구가 일치해야 함 |
| G-8 MVP 판정 | `docs/reports/G-8-mvp.md`, 카탈로그 시나리오 | 오답 조치 0, 규격 위반 0으로 판정 |
| 문서·리뷰 | `docs/reports/C-10-consistency.md`, `docs/runbooks/order-api-pod-restarting-v2.md` | 일관성 보고서와 수동 런북 v2 |

## 미합의·확인 필요

- 코드가 존재하는 일관성 훅(`recheck`, `consistency_gate`, `source_changed_history`)은 변경 파일 밖에 있어 동작을 추정했다. 이 PR 이전에 있었는지 확인이 필요하다. (⚠확인 필요)
- `check_trajectory`는 `sero/run_id`가 없는 호출을 거르지 않는 알려진 결함이 있다. 고칠 시점은 미정이며, run_id가 다른 호출을 `continue`로 제외하는 것이 의도인지도 확인이 필요하다. (⚠확인 필요)
- `POST /consistency`의 최신 버전이 `versions()[-1]`이라는 정렬 가정과 404/422 코드 구분의 근거가 없다. (⚠확인 필요)
- 요청 body의 `role`을 `role_map`에 없는 검토자에게 그대로 쓰는 폴백은 B-4 결정 대기다. 지금은 바뀌지 않았다.
- `sero seed`의 자동 reviewed·active 유지 여부는 B-7 결정 대기다. `catalog-seed=lead`가 seed 밖 API 요청에서도 쓰일 수 있는지도 미확인이다.
- 반복 승격은 PR 본문에 P2 미착수로 적혔지만 `promotion.py`와 `promotion_candidates`가 이미 있다. 어디까지 구현됐는지 어긋난다. 코드를 따른다.
- C-6 형식 정의, C-7 `sero.convert`, C-8 신규 생성의 구체 계약은 이번 raw에 없다. C-8은 raw에 없음.
- C-1: 런북 미확인 절의 `scale_factor=3`과 `skill.yaml`의 `scale_factor=2`가 어긋난다. 더 최근 raw와 코드 기준은 2이나 확정은 아니다. 배포 직후 OOMKilled를 원인 불명으로 둔다는 미확인 문구도 `#branch-oom-after-deploy`(롤백)와 충돌한다. `pods_replaced` 추가는 P2로 미뤘다.
- C-2: 사전 확인 도구 오류가 `on_error`로 `act_scale_out_cpu`에 닿는 문제는 설계대로라 변경하지 않았다. 조치 제안 직후에도 `verify_recovery`가 열리는 문제는 P2다.
- C-3: 배포·flag 변경을 `error_started_at`과 대조하지 않아 알럿 뒤 배포로 롤백이 제안될 수 있다. P2에서 처리한다. `verify_recovery`가 `inv.checkout.availability`를 확인하는지는 불명이다. (⚠확인 필요)
- C-3: 런북이 '공개자료 기반 재구성'이라는 점에 대한 팀 동의가 없다.
- C-4: `check_argocd`가 `auto_sync`를 조회하지만 롤백 진입 조건에 쓰지 않는다. `failed_create > 0`은 원인 구분 없이 `cluster_capacity_shortage`로 분류된다. 둘 다 미반영이다.
- C-4: `decide_cause`의 `from rb.deploy-failure#section-branches` 앵커가 런북에 없다. `rb.http-5xx#section-branches`도 같다. 일관성 검사의 `hallucination`으로 잡힐 수 있다. (⚠확인 필요)
- C-4: `KubeDeploymentGenerationMismatch`는 observedGeneration 출력이 없어 다루지 못한다(B-3). 롤백→git revert→자동 sync 재개 순서는 팀 합의 전이다.
- 테스트베드 런북 v2는 직접 `kubectl` 변경 명령(`kubectl scale`, `kubectl rollout undo`, `kubectl rollout restart`, `kubectl delete pods`)을 쓴다. C-1의 GitOps PR 절차와 어느 쪽이 기준인지, 승인 시점과 실행 직전 상태를 어떻게 대조할지 미정이다. (⚠확인 필요)
- 런북 v2의 5-B 11분 기준과 3-A의 'DB 연결 여유' 판단 기준은 근거가 약하다. (⚠확인 필요)
- 일부 raw의 PR 본문은 '카탈로그·서비스 코드 변경 없음'이라 쓰지만 diff는 `catalog/` 파일을 추가한다. 본문을 따르지 않고 diff를 따랐다.
- PR #45(D-3)는 입력 초과로 추출되지 않아 `docs/reviews/C-1-replay.md`~`C-4-replay.md`의 내용은 반영하지 못했다.

## 확인 필요 <!-- questions -->

- C-6 형식 정의, C-7 변환, C-8 신규 생성에 대한 raw 가 거의 없다. 현재 구현 상태는 어디까지인가?
- C-7 이 병합되지 않은 상태에서 C-10 의 변환 훅과 `--no-consistency` 는 어떤 계약을 전제하는가?
- `sero/run_id` 없는 호출을 통과시키는 `check_trajectory` 결함을 어느 카드에서 고칠 것인가?
- 반복 승격(P2)은 PR 본문에 미착수라 적혔으나 `promotion.py` 가 있다. 실제 범위는?
- C-1 런북 `scale_factor` 가 3 인지 2 인지(미확인 절 vs `skill.yaml`), 어긋난 문구를 정리할 것인가?
- `skill.yaml` 의 `decide_cause` 앵커(`#section-branches`)가 런북에 없다. 일관성 검사가 이를 `hallucination` 으로 잡는가?
- PR #45 의 `docs/reviews/C-1-replay.md`~`C-4-replay.md` 는 추출되지 않았다. 내용 확인이 필요하다.
