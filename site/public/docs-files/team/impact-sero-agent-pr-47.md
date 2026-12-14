
## 요약 <!-- summary -->

PR #47 은 C-1~C-5·C-9·C-10·D-2·D-3·G-8a 의 [P2] 후속이다. 경계를 넘는 계약 변경은 다음과 같다. (1) deploy.history 도구의 창과 출력(선택 인자 alert_started_at, 출력 deployed_after_alert, 새 창 after_alert). (2) 스킬 계약인 skill.yaml/SKILL.md 와 sk.http-5xx·sk.deploy-failure·sk.pod-restart·sk.resource-usage 의 분기 조건. (3) 조치 인자 계산식과 상한 초과 시 인계(capacity_shortfall). (4) 신규 도구 repo.*·alerts.firing·deps.neighbor_status·k8s.get_pod_nodes. (5) 스키마 필드(skill 노드 cap, diagnosis Proposal capped). (6) 신규 catalog/roles.yaml·guardrails.yaml. (7) 런북 owner 구조(문자열 → default/services). (8) POST /webhooks/grafana 의 labels·annotations 비객체 입력이 500 대신 422. (9) 이 PR 의 Phase 문서 전체를 근거로 삼지 못했다. diff 는 파일 앞부분만 있어 sero/*.py·schemas·tests 의 실제 코드 변경은 확인하지 못했다.

## 영향 후보 <!-- candidates -->

**`deploy.history 도구 창·출력 (alert_started_at, deployed_after_alert, 창 after_alert)`**
- 변경 경로: catalog/tools.yaml · catalog/recipes.yaml → C-1·C-2·C-3·C-4 skill.yaml 의 check_deploy 노드(args alert_started_at=$inputs.starts_at) → 분기 조건 deployed_recently
- 입출력 계약: 입력 선택 인자 alert_started_at 추가. 출력 deployed_after_alert 추가. deploy 창 끝이 min(지금, 알럿 시작)으로 바뀐다. 알럿 뒤 배포는 deployed_recently=false 이고 deployed_after_alert 로만 기록한다. 계약상 변경 없음이라 적었으나 deployed_recently 의 의미는 실제로 달라진다.
- 제공: catalog/tools.yaml, catalog/recipes.yaml, sero/testbed/recipes.py, 시뮬레이터·실환경 deploy.history 어댑터 / 소비: sk.pod-restart, sk.resource-usage, sk.http-5xx, sk.deploy-failure, raw/sero-agent/specs/catalog__runbooks, raw/sero-agent/specs/catalog__skills

**`sk.http-5xx 분기 조건·노드·복구 조건 변경`**
- 변경 경로: rb.http-5xx → sk.http-5xx skill.yaml(decide_cause 엣지) → 실행기 → diagnosis/closure
- 입출력 계약: 배타 가정 삭제. 신규 check 3종(check_concurrent_alerts, check_neighbors, check_node_pressure), 신규 escalate 2종(esc_multi_cause, esc_cascade), 신규 cause(multiple_causes, cascading_failure). verify 사후조건에 max_neighbor_error<params.error_ratio_max 와 firing_total==0 추가.
- 제공: catalog/skills/sk.http-5xx/skill.yaml, catalog/runbooks/rb.http-5xx.md / 소비: sero/executor/engine.py, sero/consistency (C-10), sero/replay/mvp (G-8), docs/reviews/C-3-replay.md, sero/selection

**`sk.deploy-failure 분기·조치 인자 변경 (코드 추적, FailedCreate 분류)`**
- 변경 경로: rb.deploy-failure → sk.deploy-failure skill.yaml → act_git_revert(pr.rollback)
- 입출력 계약: check 4종(repo.*) 추가. branch-new-revision 조건에 defect_commit_sha==last_deploy_sha 와 defect_pr_number>0 추가. pr.rollback 인자에 commit=$defect_commit_sha 추가. branch-cluster-cause 에서 failed_create>0 제거(비쿼터 FailedCreate 는 unknown 으로 인계). 기존 raw 스펙의 '알려진 한계'(FailedCreate→capacity)가 해소됨.
- 제공: catalog/skills/sk.deploy-failure/skill.yaml, catalog/runbooks/rb.deploy-failure.md / 소비: sero/executor/engine.py, pr.rollback 조치·승인 해시(args_hash), sero/consistency, sk.http-5xx follow_up

**`scale-out 조치 인자·상한 초과 처리 (act 노드 cap, Proposal.capped, capacity_shortfall)`**
- 변경 경로: sk.pod-restart·sk.resource-usage act_scale_out*/act_raise_hpa_max → executor/pipeline → diagnosis Proposal → 승인/인계
- 입출력 계약: replicas 식: ceil(현재×부하 비율×여유율). 상한(max_replicas=4) 초과 시 상한까지 깎은 제안만 하고 실행·승인 요청 없이 capacity_shortfall 로 인계. scale_factor 파라미터 삭제, target_utilization·headroom 도입. 승인 해시에 묶이는 args 값이 달라질 수 있다.
- 제공: skill.yaml 4종, schemas/skill.schema.json, schemas/diagnosis.schema.json, sero/executor/engine.py, sero/executor/pipeline.py / 소비: pr.scale_out 승인 게이트, sero/formats/diagnosis.py, docs/reviews/C-1-replay.md, docs/reviews/C-2-replay.md, sero/replay/mvp

**`pod-restart 신규 분기·출력 (CreateContainerConfigError, pods_replaced)`**
- 변경 경로: sk.pod-restart skill.yaml → check_recurrence out [restarts_since_alert, pods_replaced] → verify_self_recovery
- 입출력 계약: 분기 branch-config-ref-after-deploy / branch-config-ref-missing 추가. verify_self_recovery 사후조건에 pods_replaced==0 추가. verify 사후조건에 waiting_reason 조건 추가. 알럿 당시 파드가 교체됐으면 no_action 으로 닫지 않는다. 출력 키 pods_replaced 의 생산자(k8s.get_pod_status 어댑터)는 diff 앞부분에 없어 확인하지 못했다.
- 제공: catalog/skills/sk.pod-restart/skill.yaml, catalog/runbooks/rb.pod-restart.md, k8s.get_pod_status 레시피·어댑터 / 소비: eval/mvp/answers.yaml 의 restart 사례(closure no_action), sero/replay/mvp (G-8), scripts/testbed/judge.py

**`런북 frontmatter owner 구조 변경 및 skill.escalate.service_owners`**
- 변경 경로: catalog/runbooks/*.md owner → sero/formats/runbook.py·schemas/runbook.schema.json → sero/runbooks 서비스·lint
- 입출력 계약: owner: 문자열 → {default, services{}} 객체. skill.yaml escalate 에 service_owners 추가. 팀 이름은 임시값. 옛 문자열 owner 의 수용 여부는 diff 로 확인하지 못했다.
- 제공: catalog/runbooks/*.md, schemas/runbook.schema.json, sero/formats/runbook.py, sero/formats/skill.py / 소비: sero/runbooks (C-5 등록·조회·lint), sero/consistency/hooks.py, sero/lifecycle (시드 활성화), escalate 담당 라우팅

**`신규 도구 등록: repo.*, alerts.firing, deps.neighbor_status, k8s.get_pod_nodes (access/load 필드 추가)`**
- 변경 경로: catalog/tools.yaml · catalog/recipes.yaml → schemas/tools.schema.json → 스킬 check 노드 / roles.yaml
- 입출력 계약: 모든 도구에 access(read|write)·load(low|medium|high) 필드 추가. 신규 읽기 도구 출력 키(code_*·defect_*·firing_total·error_origins·max_neighbor_error 등)가 분기·복구 조건에서 참조된다. 실환경 repo.* 어댑터는 미구현이라 명시 오류가 난다. k8s.get_pod_nodes 는 recipes.yaml 에 available 로 등록.
- 제공: catalog/tools.yaml, catalog/recipes.yaml, schemas/tools.schema.json, sero/contracts/tools.py / 소비: sero/executor/engine.py, sero/testbed/recipes.py, catalog/roles.yaml(collector·verifier 허용 도구), raw/sero-agent/specs/catalog(context.yaml 의 probe 도구 등록 전제)

**`POST /webhooks/grafana 의 labels·annotations 비객체 입력 처리 (500 → 422)`**
- 변경 경로: sero/api/routers/incident_groups.py → sero/testbed/webhook.py(parse_webhook) → IncidentBook
- 입출력 계약: 비객체 labels·annotations/values 는 AttributeError 500 대신 422 INVALID_WEBHOOK. raw 스펙의 '알려진 한계' 해소. 다른 입력 형태의 동작은 diff 로 확인하지 못했다.
- 제공: sero/api/routers/incident_groups.py, sero/testbed/webhook.py / 소비: k8s/tools alert-receiver 를 거친 Grafana 웹훅 송신측, table:testbed_incidents · event:incident.created 처리

**`신규 설정 계약 catalog/roles.yaml, catalog/guardrails.yaml 및 승격·일관성 훅`**
- 변경 경로: catalog/roles.yaml·guardrails.yaml → sero/formats/roles.py·guardrails.py → sero/agent/roles.py·role_agents.py·multi.py, sero/runbooks 등록 lint, sero/lifecycle/agent_promotion.py, sero/consistency/skill_md.py·skill_trajectory.py
- 입출력 계약: 역할별 허용 도구 목록, 위험 명령 정규식(block|warn). 위험 명령 런북은 등록 거부 또는 draft+차단. 에이전트 궤적 승격은 draft 로만 들어온다. SKILL.md↔skill.yaml 일관성과 실행 궤적↔스킬 그래프 비교 신설. 이 부분의 코드 diff 는 앞부분에 없어 확인하지 못했다.
- 제공: catalog/roles.yaml, catalog/guardrails.yaml, sero/consistency/*, sero/lifecycle/agent_promotion.py / 소비: sero/agent (D-3 다중 에이전트), sero/runbooks (C-5), sero/lifecycle (C-9), raw/sero-agent/specs/sero__lifecycle, raw/sero-agent/specs/sero__consistency

## 모듈 영향 <!-- modules -->

| 모듈 | 관계 | 영향 | 확인 포인트 |
|---|---|---|---|
| `raw/sero-agent/specs/catalog__skills` | sk.http-5xx·sk.deploy-failure 스킬 그래프를 직접 변경 | **직접 변경** | 분기·노드 목록, 알려진 한계(auto_sync 분기 없음)·tests/test_catalog.py 의 시나리오 고정(sc.deploy-5xx, sc.flag-5xx, sc.downstream-5xx, sc.image-pull-backoff 등)이 새 조건에서도 정답 분기 하나만 참인지 |
| `raw/sero-agent/specs/catalog__runbooks` | rb.http-5xx·rb.deploy-failure 런북 직접 변경(분기·owner·조치 인자) | **직접 변경** | 스펙의 분기 표·확인 순서·미확인 항목과 새 본문이 일치하는지, 런북 모음에서 같은 도구(deploy.history)를 쓰는 rb.pod-restart·rb.resource-usage 도 같은 규칙으로 정렬됐는지 |
| `raw/sero-agent/specs/sero__consistency` | C-10 변경 직접 반영 (SKILL.md↔skill.yaml, 실행 궤적↔스킬 그래프, skill_md.py·skill_trajectory.py 신설) | **직접 변경** | check_consistency 의 새 런북 파싱(owner 객체, 신규 앵커), check_trajectory 의 v1 도구 목록, run_id 필터 알려진 결함(값 없는 호출 포함) 동작이 그대로인지 |
| `raw/sero-agent/specs/sero__lifecycle` | SKILL.md 버전 묶음·결정적 last_updated·에이전트 궤적 승격 추가 | **직접 변경** | classify_change 가 새 필드(cap, SKILL.md last_updated)를 PATCH/MINOR/MAJOR 로 어떻게 분류하는지, 승격이 draft 고정(FORCED_DRAFT_ORIGINS)과 promotion_candidates 와 충돌하지 않는지 |
| `raw/sero-agent/specs/sero__selection` | D-2 LLM 스킬 후보(확정 금지)·사건 묶기 변경, 스킬 applies_when 소비 | **직접 변경** | skill.selected·skill.no_match 이벤트 payload 가 달라졌는지, 후보 제시가 확정으로 올라가지 않는지, schemas/selection.schema.json 과 docs/reviews/D-2-selection.md 재생성 일치(test_report_file_matches_regenerated) |
| `raw/sero-agent/specs/sero__api` | POST /webhooks/grafana·POST /select 입력 검증 변경 | **직접 변경** | labels·annotations·values 비객체 입력의 422 INVALID_WEBHOOK 응답, 스펙의 '알려진 한계' 삭제, POST /select 의 사건 묶기 응답 형태 변경 여부 |
| `raw/sero-agent/specs/sero__testbed` | parse_webhook·IncidentBook 입력 방어(c149504)와 사건 묶기 | **직접 변경** | table:testbed_incidents 와 incident.created·incident.member_added 이벤트 형태가 유지되는지, 다른 서비스 알럿 묶기가 구성원 모델을 바꾸지 않는지 |
| `raw/sero-agent/specs/sero__replay` | G-8 MVP 판정이 스킬 결과·조치 인자·closure 를 소비(eval/mvp/answers.yaml) | **직접 영향** | cpu 정답 replicas 3·cpu-hot 4 가 새 식에서 유지되는지(PR 본문은 기본 시나리오 필요량 3, 상한 4 안이라 동작 그대로), 상한 초과 시 capacity_shortfall 인계가 escalated/오답 조치로 판정되지 않는지, restart no_action 판정에 pods_replaced 가 영향 없는지 |
| `raw/sero-agent/specs/docs__reports` | docs/reports/G-8-mvp.md·json 은 스킬 동작 변화에 따라 재생성 대상 | **직접 영향** | python -m sero.replay.mvp 재생성 결과(14행·오답 0·규격 위반 0)와 현 보고서의 일치. docs/reports/C-10-consistency.md 도 재생성 필요한지 |
| `raw/sero-agent/specs/scripts__testbed` | judge.py 가 answers.yaml·load_answers 로 실측 summary.json 을 채점 | **직접 영향** | 실측 CPU 사건에서 deployed_recently 창 변경과 새 인계 사유가 decisive 기록 해석(cause/closure)에 영향 없는지 |
| `raw/sero-agent/specs/eval__mvp` | 정답 표 answers.yaml 은 이 PR 에서 안 바뀌었으나 판정 대상 동작이 바뀜 | **간접** | cpu-hot(0.95)·cpu-long 변형의 허용 인자 범위가 새 부하 비례 식과 어긋나지 않는지 |
| `raw/sero-agent/specs/docs__reviews` | C-1~C-4 재현표와 D-2 선택 시험표가 스킬·선택 결과를 소비 | **직접 영향** | docs/reviews/C-1~C-4-replay.md 가 변경된 분기·조치에 맞게 갱신됐는지, D-2-selection.md 재생성 일치 |
| `raw/sero-agent/specs/catalog` | context.yaml 의 probe 도구가 catalog/tools.yaml 에 등록돼 있어야 함 | **직접 영향** | 신규 도구(repo.*, alerts.firing, deps.neighbor_status)에 대응하는 context 항목 추가 필요 여부, tools.yaml 의 access·load 필드 추가가 context 검증을 깨지 않는지 |
| `raw/sero-agent/specs/sero__runbooks` | owner 구조 변경·위험 명령 lint 차단·seed_skills 가 직접 영향 | **직접 영향** | seed_catalog/seed_runbooks 가 새 owner 객체와 guardrails 를 받아들이는지, 시드된 4개 런북이 lint severity=error 로 거부되지 않는지, activate_seeded 와 SKILL.md 버전 묶음 동작 |
| `raw/sero-agent/specs/docs__cards` | 카드 문서 일괄 갱신(생성 파일) | **간접** | tools/sync_kanban.py 로 생성했는지(개별 수정 금지 규칙). index.json 등 생성물 정합 |
| `raw/sero-agent/specs/root` | SERO_Kanban_71_Cards.md 갱신 | **간접** | docs/cards/ 와 같은 내용인지(sync_kanban.py 로 함께 갱신) |
| `raw/sero-testbed/specs/k8s__tools` | alert-receiver 가 Grafana 웹훅을 sero-agent 로 전달 | **간접** | 웹훅 본문 형태는 안 바뀌고 입력 방어만 강화됐는지, 알럿 OrderApiCpuHigh·OrderApiPodRestarting 의 정규 이름 연결이 유지되는지 |
| `raw/sero-testbed/specs/k8s__observability` | k8s.get_pod_nodes 레시피가 kube_pod_info 의 node 라벨을 소비 | **간접** | baemin 네임스페이스에서 kube_pod_info 수집 여부와 node 라벨이 Mimir 에 있는지(PR 본문은 2026-10-25 실측이라 적었으나 이 스펙에는 kube_pod_info 언급 없음) |
| `raw/sero-agent/specs/tests` | 신규·변경 시험이 새 동작을 고정 | **간접** | tests/test_catalog.py 시나리오 고정과 새 회귀 시험이 수정 전 코드에서 실패함을 확인했다는 PR 본문 주장(재현 필요) |

## 공통·헬퍼 변경 <!-- helpers -->

- deploy.history 창 계산: deploy 창 끝이 min(지금, 알럿 시작)이 되고 after_alert 창 신설. 모든 '최근 배포' 분기에 영향
- 레시피 reduce 확장: label_values(k8s.get_pod_nodes), exists·count_items 를 deployed_after_alert 에 재사용
- act 노드 cap 처리와 Proposal.capped: 상한 초과 시 깎은 값 제안 + 필요량·부족분 표시 + capacity_shortfall 인계(sero/executor/engine.py·pipeline.py)
- sero/formats/guardrails.py check_text·check_action: 명령 문자열과 조치 인자 문자열 값 중첩 포함 검사
- sero/formats/skill_md.py·sero/consistency/skill_md.py: SKILL.md 에이전트 형식 파싱·앵커 대조
- sero/consistency/__init__.py·hooks.py 공개 함수 집합 변화 가능(check_trajectory 등 시그니처는 diff 로 확인 못함)
- sero/lifecycle/agent_promotion.py·states.py: 승격 제안의 draft 고정과 last_updated 결정성

## 스펙 문서 불일치 <!-- drift -->

- `raw/sero-agent/specs/catalog__skills` — sk.http-5xx: 분기 4개(branch-deploy·config-flag·downstream·unknown)만 서술 → branch-multi-cause·branch-cascade 추가. 조건식(flag_changes==0 등 배타 가정 삭제), 흐름 끝에 check_concurrent_alerts·check_neighbors·check_node_pressure, esc_multi_cause·esc_cascade, verify 사후조건 3개, escalate.service_owners 반영 필요. sk.deploy-failure: 흐름에 check_code_diff·check_commit·check_pr·check_code_match 추가, new-revision 조건에 defect_commit_sha·defect_pr_number, act_git_revert 인자 commit, cluster-cause 에서 failed_create 제거, '알려진 한계'의 failed_create→capacity 항목 해소(비쿼터 FailedCreate 는 unknown). sk.pod-restart·sk.resource-usage 는 이 스펙에 없어 신규 기술 필요(scale 식·cap·config-ref 분기·hpa_maxed==false 노이즈 가드). 변경 이력에 이 PR 추가.
- `raw/sero-agent/specs/catalog__runbooks` — rb.http-5xx: owner 'team-sre'/'team-sero/sre' 문자열 → owner.default+services, 확인 순서 7~9 추가, 분기 표 배타 서술 삭제와 multi-cause·cascade 추가, 복구 확인에 이웃 오류율·발화 알럿 0건, '미확인'의 '다중 원인 처리·복구 확인 확장·동시 발화 알럿 확인 미착수(P2)' 삭제. rb.deploy-failure: 확인 순서 8~11(repo.*), branch-new-revision 근거에 defect 신호, cluster-cause 근거에서 failed_create 제거, 조치 절 복원 조건 분리(Argo CD만/git revert만), act-git-revert 인자에 commit, 확인 순서 7 deploy.history 인자 alert_started_at, '남은 작업(P2)' 항목 삭제(P3 만 남음). rb.pod-restart·rb.resource-usage 도 같은 변경(스펙 미수록).
- `raw/sero-agent/specs/sero__api` — '알려진 한계'(labels·annotations 비객체 → 500)를 삭제하고 422 INVALID_WEBHOOK 로 기술. POST /select 응답에 LLM 후보·사건 묶기 필드가 추가됐다면 반영(diff 로 확인 못함).
- `raw/sero-agent/specs/sero__consistency` — SKILL.md↔skill.yaml 일관성 검사(skill_md.py)와 실행 궤적↔스킬 그래프 비교(skill_trajectory.py: 필수 check 누락·순서 위반·인용 근거 실재 여부) 추가. 공개 함수 목록 갱신. 현 스펙의 '런북 키 라인만 읽는다'가 owner 객체·신규 앵커에서도 유지되는지 재확인.
- `raw/sero-agent/specs/sero__lifecycle` — SKILL.md 와 skill.yaml 의 한 버전 단위 묶음(last_updated 결정적, 검토 기록 연결), 에이전트 궤적 반복 승격(agent_promotion.py)이 draft 로 들어오고 재시험 전 활성화되지 않는 규칙 추가. grade 분류에 act 노드 cap 변경이 어느 등급인지 명시 필요.
- `raw/sero-agent/specs/sero__selection` — D-2: LLM 스킬 후보(조건 매칭 결과 없을 때만, 확정 금지)와 사건 묶기(같은 시간 창 이웃 서비스 알럿)를 선택 결과·이벤트 payload 에 반영. schemas/selection.schema.json 변경 사실 기술.
- `raw/sero-agent/specs/sero__testbed` — webhook 처리 입력 방어 변화와 사건 묶기가 incident.* 이벤트·testbed_incidents 구성원 모델에 주는 영향 기술(diff 미확인 부분은 확인 후).
- `raw/sero-agent/specs/docs__reviews` — D-2-selection.md 재생성본과 C-1~C-4-replay.md 가 이 PR 에서 변경됨. 현 스펙은 D-2-selection.md 만 기술하므로 C-1~C-4 재현표 항목 추가 필요.
- `raw/sero-agent/specs/docs__reports` — G-8-mvp.md 현 결과(14행 모두 통과, CPU 제안 replicas 3·cpu-hot 4, 재시작 no_action) 가 새 식에서 유지되는지 재생성 후 갱신. C-10-consistency.md 도 변경됐다(기존 스펙은 '바뀌지 않음').
- `raw/sero-agent/specs/catalog` — catalog 디렉터리 스펙은 context.yaml 만 다룬다. 신규 catalog/roles.yaml·guardrails.yaml, tools.yaml 의 access·load·optional_args·신규 도구, recipes.yaml 의 deploys_after_alert·k8s.get_pod_nodes 를 추가 기술해야 한다.
- `raw/sero-agent/specs/docs__cards` — 카드 md 와 index.json 이 [P2] 체크로 갱신됨. '2026-10-12 스냅샷' 서술이 달라질 수 있음.
- `raw/sero-agent/specs/root` — SERO_Kanban_71_Cards.md 최신화 날짜가 2026-10-23 으로 변경(기존 스펙은 2026-10-12 스냅샷). docs/REVIEW_CHECKLIST.md 에 V2-T16~T21 추가.
- `raw/sero-agent/specs/docs` — 신규 docs/config.md·docs/playbook.md·docs/formats/agent-formats.md·docs/testbed.md 변경. docs 스펙은 AI_REVIEW_SETUP 중심이라 스펙 범위를 넓혀야 한다. 파일 내용은 diff 앞부분에 없어 확인하지 못했다.

## 리뷰어 확인 필요 <!-- questions -->

- [ ] deploy.history 창 변경(알럿 시작 기준)으로 C-1~C-4 '최근 배포' 분기가 실제 테스트베드 어노테이션 시각·알럿 startsAt 형식과 맞는가(시간대·ms/초 단위)
- [ ] 상한 초과 증설이 승인 요청 없이 제안+capacity_shortfall 인계로 바뀌었는데, 승인 UI·알림 수신자가 이 새 인계 사유를 처리하는가
- [ ] pr.rollback 인자 commit 추가로 승인 해시(args_hash)가 달라지는데 기존 승인 대기 건·F-7 검토 바인딩에 영향이 없는가
- [ ] 런북 owner 가 문자열에서 객체로 바뀌었다. schemas/runbook.schema.json·C-5 등록 API·C-10 검사가 옛 문자열 owner 도 계속 받는지, 이미 저장된 런북 리비전은 어떻게 되는가
- [ ] 재시작 자연 회복 분기에 pods_replaced 가 추가됐다. 실환경 k8s.get_pod_status 어댑터가 이 키를 내는지, 못 내면 no_action 종결이 항상 막히는 것은 아닌지
- [ ] repo.* 도구가 실환경 어댑터 없이 명시 오류를 내므로, 실환경에서 branch-new-revision 이 항상 unknown 으로 가서 롤백이 안 나가는 것이 의도인가
- [ ] 신규 도구 4종 이상이 recipes.yaml 에는 available 인데 context.yaml 에는 항목이 없다. D-2 컨텍스트 조회 불가로 스킬이 선택 거부되지 않는가
- [ ] schemas/skill.schema.json cap·diagnosis Proposal capped 는 선택 필드지만, 외부 소비자(김성언 B-12 저장·D-9)가 additionalProperties 를 거부하는 검증을 하는가
- [ ] k8s.get_pod_nodes 의 node 라벨이 실제 Mimir 에 있는지(PR 은 2026-10-25 실측이라 적음, 이 스펙에는 kube_pod_info 수집 언급 없음)와 k8s-monitoring includeMetrics 설정이 필요한지
- [ ] AI 리뷰 재요청이 HTTP 400 으로 실패해 로컬 시험으로 대체했다. 큰 PR 이라 사람 리뷰어가 sero/*.py 코드(이 diff 에서 잘린 부분)를 직접 확인했는가

## 근거(SSOT) <!-- basis -->

- 바뀐 스펙 모듈: `raw/sero-agent/specs/catalog`, `raw/sero-agent/specs/catalog__runbooks`, `raw/sero-agent/specs/catalog__skills`, `raw/sero-agent/specs/docs`, `raw/sero-agent/specs/docs__cards`, `raw/sero-agent/specs/docs__reports`, `raw/sero-agent/specs/docs__reviews`, `raw/sero-agent/specs/root`, `raw/sero-agent/specs/sero__api`, `raw/sero-agent/specs/sero__consistency`, `raw/sero-agent/specs/sero__lifecycle`
- 바뀐 줄의 계약(결정적): `BASE_URL`, `IncidentBook`, `SkillLifecycle`, `argocd.app_status`, `attach_lifecycle`, `catalog/tools.yaml`, `check_consistency`, `check_trajectory`, `docs/reports/G-8-mvp.json`, `docs/reports/G-8-mvp.md`, `docs/reviews/D-2-selection.md`, `error_rate`, `eval/mvp/answers.yaml`, `incident.created`, `k8s.get_deployment`, `load_answers`, `namespaces`, `orders`, `prom.error_rate`, `promotion_candidates`, `rb.deploy-failure`, `rb.http-5xx`, `scripts/testbed/judge.py`, `select_skill`, `sero-order-api`, `setup`, `sk.deploy-failure`, `sk.http-5xx`, `skill.no_match`, `skill.selected`, `startup`, `testbed_incidents`
- 모델 claude-sonnet-5-5 · 토큰 in 184,383 / out 10,584
