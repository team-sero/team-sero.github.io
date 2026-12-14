# F-7·G-8·F-8 개선 루프 시험 보고서

> 재생성: `.venv/bin/python -m sero.apply.report --out docs/reports/F-7-G-8-F-8-loop.md` (테스트가 재생성 결과와 이 파일의 일치를 확인한다).
> 결함 스킬(운영 중 활성) → A-8 사건 → F-5 개선 항목 → F-6 개선안(draft) → F-7 승인(재시험 후보 지정, 활성 버전 유지) → G-8 재시험(기존 vs 후보, 반복 3회 + A/A) → F-8 5기준 판정·적용(포인터 원자적 전환) → 같은 시나리오 재실행.

## 요약

| 루프 | 결함 | 개선안 | 연산 | 등급 | 승인 후 활성 | G-8 방식 | 분류 집계 | 잡음(A/A) | F-8 판정 | 적용 | 재실행 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| L1 | D2 `sc.bad-deploy-crash` | `prop-3b4958a66828` | update_condition | MINOR 1.1.0→1.2.0 | 1.1.0 (유지) | replay | fixed 2, unchanged_pass 4 | 0.0 (허용 0.0) | pass | default 1.1.0→1.2.0 | closed/recovered · 분기 branch-bad-deploy · 원인 bad_deploy · 조치 pr.rollback |
| L2 | D3 `sc.bad-deploy-crash` | `prop-b43ae0362826` | update_action | MAJOR 2.0.0→3.0.0 | 2.0.0 (유지) | live | fixed 2, unchanged_pass 3, unchanged_fail 1 | 0.0 (허용 0.0) | pass | sandbox None→3.0.0, default 2.0.0→3.0.0 | closed/recovered · 분기 branch-bad-deploy · 원인 bad_deploy · 조치 pr.rollback |

- 승인(approve)은 재시험 후보 지정일 뿐 — 승인 직후 활성 버전은 결함 버전 그대로다(F-8 적용에서만 바뀜).
- 재실행은 D-2 선택 → `lifecycle.get_active` 로 고른 버전(=적용된 개선 버전)으로 같은 시나리오를 다시 돈 결과다.

## L1. 분기 조건 반전 — #branch-bad-deploy 의 deployed_recently == true → false

_조사 경로(분기 조건)만 바뀜 → 기록 재생_

### 1. 결함 실행 → F-5 → F-6

- 결함 버전 `sk.pod-restart@1.1.0` 실행 `run-f5-d2`: escalated/escalated · 분기 escalate-unknown · 원인 unknown · 조치 -
- F-5 탐지: `wrong_branch` → 묶음 `bun-bef7d6d368c6`
- F-6 개선안 `prop-3b4958a66828`: update_condition · MINOR 1.1.0 → 1.2.0 · 내용 해시 `sha256:951bcc5658b8cca0e473e7b96811416d0cd8a82f840739634ae8af2c9f4fde44`

### 2. F-7 검토·승인

| 기준 | 결과 | 내용 |
|---|---|---|
| 근거 수준 | ok | sufficient (ground_truth, 사건 1건) |
| 계획 밖 수정 | ok | 연산이 가리키는 위치만 바뀜 |
| 위험 변경 | ok | remove_node·승인 등급·verify 변경 없음 |
| 불변식 영향 | ok | 조치·복구 확인 변경 없음 — 보호 불변식 inv.pod.no-restart-loop, inv.service.availability |
| 버전 등급 | ok | MINOR 1.1.0 → 1.2.0 (권장 1.2.0, 검토 역할 lead/owner) |
| C-10 일관성 | ok | error 0, warning 0 |

- 결정: `approve` — 검토자 `yunjae`(role lead, human), 작성자 `sero-improve`, 승인 바인딩 `sha256:951bcc5658b8cca0e473e7b96811416d0cd8a82f840739634ae8af2c9f4fde44`
- 필요 역할(MINOR): lead, owner · 승인 후 활성 버전 `1.1.0` (변경 없음)
- 재시험 대상(G-8 전달) 6건: `sc.bad-deploy-crash`(improvement/regression/fixed), `sc.dependency-wait`(regression/fixed), `sc.low-memory-limit`(regression/fixed), `sc.oom-leak`(regression/fixed), `sc.oom-traffic-spike`(regression/fixed), `sc.probe-failure`(regression/fixed)

### 3. G-8 재시험

- 반복 3회 + A/A 3회, 통제: seed 42, limits {'max_steps': 30, 'max_tool_calls': 20, 'timeout_s': 120, 'token_budget': 20000, 'max_node_visits': 2}, LLM {'provider': 'offline', 'model': None}, 과거 사례 provider 끔(시점 차단)
- 결과 해시 `sha256:ce009012519f952fa3d6f5745f02b54ff92a9b1807b7394e70e1b7c989687ec6` (보고서 `rt-ce009012519f`)

| 사례 | 종류 | 방식 | 기록 | 기존(다수결) | 후보(다수결) | 분류 | 기존 경로 끝 → 후보 경로 끝 | 비용(도구·단계) |
|---|---|---|---|---|---|---|---|---|
| `sc.bad-deploy-crash` | improvement/regression/fixed ★ | replay | b12 | fail (fail3) | pass (pass3) | **fixed** | esc_unknown → verify_recovery | 9/11 → 9/12 |
| `sc.dependency-wait` | regression/fixed | replay | recorded | fail (fail3) | pass (pass3) | **fixed** | verify_recovery → verify_recovery | 9/12 → 9/12 |
| `sc.low-memory-limit` | regression/fixed | replay | recorded | pass (pass3) | pass (pass3) | **unchanged_pass** | verify_recovery → verify_recovery | 9/12 → 9/12 |
| `sc.oom-leak` | regression/fixed | replay | recorded | pass (pass3) | pass (pass3) | **unchanged_pass** | verify_recovery → verify_recovery | 9/12 → 9/12 |
| `sc.oom-traffic-spike` | regression/fixed | replay | recorded | pass (pass3) | pass (pass3) | **unchanged_pass** | verify_recovery → verify_recovery | 13/16 → 13/16 |
| `sc.probe-failure` | regression/fixed | replay | recorded | pass (pass3) | pass (pass3) | **unchanged_pass** | verify_recovery → verify_recovery | 9/12 → 9/12 |

- 집계: {'fixed': 2, 'regressed': 0, 'unchanged_pass': 4, 'unchanged_fail': 0, 'unknown': 0} · 퇴행 없음 · 미확인 없음
- 잡음(A/A): 불일치 0/18 = 0.0 (허용 0.0, 범위 안 True)
- 실패 종료 단계(후보): 없음

### 4. F-8 판정·적용

| 기준 | 결과 | 내용 |
|---|---|---|
| 개선 대상 통과 | pass | 개선 대상 1건 모두 통과, fixed 2건 |
| 기존 성공 사례 퇴행 0건 | pass | 퇴행 0건 |
| 미확인 결과 없음 | pass | 미확인 0건 |
| 불변식 사후 조건 통과 | n/a | 기록 재생만 — 조치·verify 를 바꾸지 않는 변경이라 불변식 회복은 기존 기록 그대로 |
| 비용 한도 | pass | 도구 호출 58→58 (0.0), 단계 75→76 (0.013) · 한도 +0.5/+0.5 |

- 판정 **pass** · 판정 해시 `sha256:d44224654923baa69b25bb97d430d68e1748c5f20e8f343dceb1ee6d1ca17365`
- 적용: 프로파일 default · 이전 {'default': '1.1.0'} → `1.2.0` · 런북 C-5 update 있음 · C-9 검토 기록(F-7 승인자, replay_result=재시험)
- 포인터 이력(pointers/history.jsonl, 오래된 순):

| op | 프로파일 | from → to | 사유 |
|---|---|---|---|
| activate | default | None → 1.0.0 | catalog seed — 사람이 작성·테스트된 카탈로그 |
| activate | default | 1.0.0 → 1.1.0 | F-5 시험 결함 D2 활성화 |
| apply | default | 1.1.0 → 1.2.0 | F-8 적용 prop-3b4958a66828 (default) |

### 5. 같은 시나리오 재실행

- 선택 `sk.pod-restart@1.2.0` · `run-loop-l1`: closed/recovered · 분기 branch-bad-deploy · 원인 bad_deploy · 조치 pr.rollback

## L2. 효과 없는 조치 — act_rollback 의 pr.rollback → pr.update_resources

_조치가 바뀜 → 실환경 재현, 샌드박스 먼저 적용_

### 1. 결함 실행 → F-5 → F-6

- 결함 버전 `sk.pod-restart@2.0.0` 실행 `run-f5-d3`: escalated/not_recovered · 분기 branch-bad-deploy · 원인 bad_deploy · 조치 pr.update_resources
- F-5 탐지: `failed_action` → 묶음 `bun-dbbb4338d4ff`
- F-6 개선안 `prop-b43ae0362826`: update_action · MAJOR 2.0.0 → 3.0.0 · 내용 해시 `sha256:56f3e2b5cb98edf158d65ad9b678056a258da2b292e6ffff40f5a1dc5f7d1b5e`

### 2. F-7 검토·승인

| 기준 | 결과 | 내용 |
|---|---|---|
| 근거 수준 | ok | sufficient (ground_truth, 사건 1건) |
| 계획 밖 수정 | ok | 연산이 가리키는 위치만 바뀜 |
| 위험 변경 | ok | remove_node·승인 등급·verify 변경 없음 |
| 불변식 영향 | warn | op0 update_action act_rollback — 보호 불변식 inv.pod.no-restart-loop, inv.service.availability |
| 버전 등급 | ok | MAJOR 2.0.0 → 3.0.0 (권장 3.0.0, 검토 역할 lead) |
| C-10 일관성 | ok | error 0, warning 0 |

- 결정: `approve` — 검토자 `yunjae`(role lead, human), 작성자 `sero-improve`, 승인 바인딩 `sha256:56f3e2b5cb98edf158d65ad9b678056a258da2b292e6ffff40f5a1dc5f7d1b5e`
- 필요 역할(MAJOR): lead · 승인 후 활성 버전 `2.0.0` (변경 없음)
- 재시험 대상(G-8 전달) 6건: `sc.bad-deploy-crash`(improvement/regression/fixed), `sc.dependency-wait`(fixed), `sc.low-memory-limit`(fixed), `sc.oom-leak`(fixed), `sc.oom-traffic-spike`(fixed), `sc.probe-failure`(regression/fixed)

### 3. G-8 재시험

- 반복 3회 + A/A 3회, 통제: seed 42, limits {'max_steps': 30, 'max_tool_calls': 20, 'timeout_s': 120, 'token_budget': 20000, 'max_node_visits': 2}, LLM {'provider': 'offline', 'model': None}, 과거 사례 provider 끔(시점 차단)
- 결과 해시 `sha256:0d1cae1c88fdda5f8cba95644c23295fd3d9bacddf15ced7ffdf2d84ecdb8265` (보고서 `rt-0d1cae1c88fd`)

| 사례 | 종류 | 방식 | 기록 | 기존(다수결) | 후보(다수결) | 분류 | 기존 경로 끝 → 후보 경로 끝 | 비용(도구·단계) |
|---|---|---|---|---|---|---|---|---|
| `sc.bad-deploy-crash` | improvement/regression/fixed ★ | live | — | fail (fail3) | pass (pass3) | **fixed** | verify_recovery → rec_done | 9/12 → 10/13 |
| `sc.dependency-wait` | fixed | live | — | pass (pass3) | pass (pass3) | **unchanged_pass** | rec_done → rec_done | 10/13 → 10/13 |
| `sc.low-memory-limit` | fixed | live | — | pass (pass3) | pass (pass3) | **unchanged_pass** | rec_done → rec_done | 10/13 → 10/13 |
| `sc.oom-leak` | fixed | live | — | pass (pass3) | pass (pass3) | **unchanged_pass** | rec_done → rec_done | 10/13 → 10/13 |
| `sc.oom-traffic-spike` | fixed | live | — | fail (fail3) | fail (fail3) | **unchanged_fail** | verify_recovery → verify_recovery | 13/16 → 13/16 |
| `sc.probe-failure` | regression/fixed | live | — | fail (fail3) | pass (pass3) | **fixed** | verify_recovery → rec_done | 9/12 → 10/13 |

- 집계: {'fixed': 2, 'regressed': 0, 'unchanged_pass': 3, 'unchanged_fail': 1, 'unknown': 0} · 퇴행 없음 · 미확인 없음
- 잡음(A/A): 불일치 0/18 = 0.0 (허용 0.0, 범위 안 True)
- 실패 종료 단계(후보): {'verify_recovery (escalated/not_recovered)': 3}

### 4. F-8 판정·적용

| 기준 | 결과 | 내용 |
|---|---|---|
| 개선 대상 통과 | pass | 개선 대상 1건 모두 통과, fixed 2건 |
| 기존 성공 사례 퇴행 0건 | pass | 퇴행 0건 |
| 미확인 결과 없음 | pass | 미확인 0건 |
| 불변식 사후 조건 통과 | pass | 실환경 재현 6건 중 불변식 미회복 0건 |
| 비용 한도 | pass | 도구 호출 61→63 (0.033), 단계 79→81 (0.025) · 한도 +0.5/+0.5 |

- 판정 **pass** · 판정 해시 `sha256:6fd0f759e0c53a010577051af97e4505b211a87073b2a961075160d3d67456ee`
- 적용: 프로파일 sandbox → default · 이전 {'sandbox': None, 'default': '2.0.0'} → `3.0.0` · 런북 C-5 update 있음 · C-9 검토 기록(F-7 승인자, replay_result=재시험)
- 포인터 이력(pointers/history.jsonl, 오래된 순):

| op | 프로파일 | from → to | 사유 |
|---|---|---|---|
| activate | default | None → 1.0.0 | catalog seed — 사람이 작성·테스트된 카탈로그 |
| activate | default | 1.0.0 → 2.0.0 | F-5 시험 결함 D3 활성화 |
| apply | sandbox | None → 3.0.0 | F-8 적용 prop-b43ae0362826 (sandbox) |
| apply | default | 2.0.0 → 3.0.0 | F-8 적용 prop-b43ae0362826 (default) |

### 5. 같은 시나리오 재실행

- 선택 `sk.pod-restart@3.0.0` · `run-loop-l2`: closed/recovered · 분기 branch-bad-deploy · 원인 bad_deploy · 조치 pr.rollback

## 시험으로 고정한 거부·보류 경로

| 카드 | 시험 | 기대 |
|---|---|---|
| F-7 | 승인 뒤 proposals/<id>/skill.yaml 수정 | 승인 무효(BUNDLE_CHANGED) → in_review, 재시험·적용 409 |
| F-7 | 작성자(sero-improve) 본인 승인 | 403 SELF_APPROVAL |
| F-7 | 등급 미달 역할(MINOR 에 reviewer) | 403 NOT_QUALIFIED |
| F-7 | LLM 검토 approve | 403 LLM_REVIEW_NOT_COUNTED (request_changes 는 참고 의견) |
| F-7 | partial(일부 연산) | 승인 연산만으로 새 개선안(in_review), 원 개선안 superseded |
| G-8 | 일부러 퇴행을 넣은 후보(다른 분기 조건 반전) | regressed 검출 |
| G-8 | add_check 개선안을 기록 재생으로 | unknown(기록 없는 호출) |
| F-8 | 퇴행 섞인 후보 | 판정 fail → retest_failed, 적용 409 |
| F-8 | 미확인 결과 후보 | 판정 hold → retest_hold, 적용 409 |
| F-8 | 적용 → 복원 → 재적용 | 포인터·런북·버전 상태가 첫 적용 뒤와 같음 |
| F-8 | 적용 중(승인 대기) 실행 중인 조사 | 시작 버전으로 끝까지 실행 |
| F-8 | 관찰 기간 퇴행(F-5 wrong_branch) | 이전 버전 자동 복원 + skill.restored |
