# 실행·시연 순서 (G-10)

> 전제: [install.md](../guide-install/) 를 마치고 `scripts/check.sh` 가 PASS. 명령은 저장소 루트에서 실행한다.
> 모든 출력은 **2026-10-09 작성자 머신에서 실제로 실행한 결과 발췌**다(시뮬레이터, seed 42, LLM offline). 사건 ID 끝 6자리와 해시는 실행마다 다르다.
> 실클러스터(A-2)에서는 실행해 보지 않았다 — 실환경 전환 시 이 문서의 "기대 출력"을 다시 채워야 한다.

| 순서 | 내용 | 카드 | 소요 시간(실측) |
|---|---|---|---|
| 0 | 시연 전 초기화·확인 | G-10 | `reset.sh --yes` 3.5초, `check.sh` 7초 |
| 1 | G-1 첫 시나리오 — CLI 버전 | D-2, D-3, E(스텁), E-9(스텁) | 시나리오당 2초 |
| 2 | 진단 과정 타임라인(trace.py) | B-12(스텁), D-3 | 1초 |
| 3 | G-1 첫 시나리오 — 시각화 버전 | C-5~C-10, D-2, D-3 | 기본 속도에서 약 35초(+사람 승인 시간) |
| 4 | "같은 장애, 다른 프로파일" | D-2, D-4(스텁), C-9 | API 로 3.5초 |
| 5 | 개선 루프 데모 | F-5~F-8, G-8 | API 로 6초 |
| 6 | 시연 백업 | G-10 | — |

## 0. 시연 전 준비

```bash
scripts/reset.sh --yes        # flag·시나리오 확인 → 시각화 작업 공간 → 이벤트 DB·KG·지식 저장소 초기화 → seed → 선택 확인
scripts/check.sh              # 마지막 줄 "결과: PASS"
mkdir -p data/demo-out             # 시연 기록 보관(아래 7절) — 원하면 다른 경로
```
`reset.sh` 마지막 기대 출력:
```
==> [4/4] 재시연 가능 상태 확인 (seed → 활성 스킬 → 스킬 선택)
    합계: 생성 8, 갱신 0, 건너뜀 0, 실패 0
    [SELECTED] sk.pod-restart@1.0.0 (profile default, 점수 3)
```

## 1. G-1 첫 시나리오(Alert 1 — Pod 반복 재시작) — CLI 버전

`sero run` 은 시나리오 주입(A-8 스텁) → 알럿 → 스킬 선택(D-2) → 조사(D-3) → 조치(E 스텁) → 복구 확인(불변식 stable_for)을 한 번에 돈다.
기본으로는 카탈로그를 seed 한 **임시** 지식 저장소를 쓰고, `--events-db` 를 주면 이벤트를 남긴다(없으면 메모리 — trace.py 로 볼 수 없음).

### 1-1. 잘못된 배포(bad-deploy-crash) — 승인 모드, 승인

```bash
.venv/bin/sero run --scenario bad-deploy-crash --mode approve --approver auto --events-db data/demo-out/demo.db
```
기대 출력(종료 코드 0, 약 2초):
```
사건 inc-bad-deploy-crash-df4f67  시나리오 sc.bad-deploy-crash
  스킬 sk.pod-restart@1.0.0  모드 approve→approve
  상태 closed  결과 recovered
  경로 check_termination → check_deploy → check_memory → check_traffic → check_resources → check_probe → check_deps → decide_cause → act_rollback → verify_recovery → rec_done
  분기 rb.pod-restart#branch-bad-deploy (cause=bad_deploy)
  원인 bad_deploy [confirmed/current] 근거 3 반대 5
  조치 pr.rollback {'service': 'payment'} → 성공 (git revert df674f07 PR 머지·sync)
  복구 확인 success — inv.pod.no-restart-loop=OK, inv.service.availability=OK (관찰 1020s)
```
볼 것: 런북 분기 `branch-bad-deploy` 로 들어감, 조치는 `pr.rollback`(GitOps PR 이름, 시뮬레이터가 같은 이름으로 실행), 불변식 2개가 10분(가상 시간) 유지.

### 1-2. 메모리 누수(oom-leak) — 승인 거절 vs 자동

```bash
.venv/bin/sero run --scenario oom-leak --mode approve --approver reject --events-db data/demo-out/demo.db   # 종료 코드 3
.venv/bin/sero run --scenario oom-leak --mode policy-auto --events-db data/demo-out/demo.db                # 종료 코드 0
```
기대 출력 핵심:
```
  상태 handed_off  결과 rejected
  분기 rb.pod-restart#branch-oom-leak (cause=memory_leak_suspected)
  조치안(미실행) notify.developer {'service': 'recommendation', 'reason': 'memory_leak_suspected', ...} mode=approve
---
  모드 policy-auto→policy-auto
  상태 closed  결과 recovered
  조치 notify.developer {...} → 성공 (developer 에게 전달 (TCK-0001))
  복구 확인 success — inv.pod.no-restart-loop=OK, inv.service.availability=OK (관찰 1140s)
```
볼 것: 누수는 limit 상향이 아니라 **개발자 전달**(`notify.developer`, 정책 `pol.notify` 로 policy-auto 허용). 거절하면 실행하지 않고 handed_off.
참고: 다른 시나리오 14종은 `ls scenarios/` — 예 `flag-5xx`(C-3, `pr.update_config` flag off), `deploy-5xx`, `probe-failure`.

## 2. 진단 과정 보기 (터미널 타임라인)

```bash
SERO_DB_PATH=data/demo-out/demo.db .venv/bin/python scripts/trace.py --list     # 사건 목록
SERO_DB_PATH=data/demo-out/demo.db .venv/bin/python scripts/trace.py > data/demo-out/trace-oom-leak.txt   # 가장 최근 사건
```
기대 출력(발췌, 76줄):
```
=== 사건 inc-oom-leak-5bb7be — 이벤트 91건 ===
🎯 스킬 선택  sk.pod-restart@1.0.0 선택 — 일치 조건 alert=KubePodCrashLooping, service=*, profile=default (점수 3)
▶ [check] check_memory   (출처 rb.pod-restart#check-memory)
   🔧 prom.memory_trend ok=True → {'mem_trend': 'rising', 'mem_slope': 40.96, 'mem_usage_ratio': 0.991}
   🧠 가설: ?memory_leak_suspected  ?traffic_spike  ✘memory_limit_too_low  ✘bad_deploy  ...
▶ [check] check_traffic   (출처 rb.pod-restart#check-traffic)
   🔧 prom.request_rate ok=True → {'traffic_trend': 'flat', 'traffic_ratio': 0.993}
   🧠 가설: ✔memory_leak_suspected  ✘traffic_spike  ✘memory_limit_too_low  ✘bad_deploy  ...
▶ [decide] decide_cause   (출처 rb.pod-restart#section-branches)
   ⚖  last_reason == 'OOMKilled' and mem_trend == 'rising' and traffic_trend not in ['spike', 'rising'] and deployed_recently == false  ⇒ True
   ⚖  last_reason == 'OOMKilled' and traffic_trend in ['spike', 'rising']  ⇒ False
```

## 3. G-1 첫 시나리오 — 시각화 버전

```bash
.venv/bin/sero viz            # http://127.0.0.1:8000/viz/ (다른 포트: --port 8100)
```
화면 조작(상세는 [viz.md](../guide-viz/) §3 추천 시연 순서):
1. 상단 모드 `approve`, 속도 250~400ms → **새 세션 시작**
2. (선택) ① 업로드 → ② 스킬·흐름 — 오픈소스 런북 `kube-prometheus / KubePodCrashLooping` 업로드·변환으로 C-7/C-10 흐름 보여 주기
3. ③ 장애 주입·진단 — 시나리오 `sc.bad-deploy-crash` 주입 → **조사 시작**: 스킬 그래프 노드가 차례로 켜지고(node.entered),
   분기 엣지가 True/False/UNKNOWN 색으로 평가되고, 오른쪽 가설 보드에서 `bad_deploy` 만 ✔ 로 남는다
4. ④ 승인·조치 — 승인 카드(`pr.rollback {'service': 'payment'}`, 해시 앞 12자, 위험도·되돌리기 방법) → **승인**
5. ⑤ 복구 확인 — 불변식 띠가 VIOLATED → OK 로 바뀌고 stable_for 10분(가상) 막대가 찬다 → 워크플로우 바 "복구 확인" 초록

같은 흐름을 API 로 실행해 잰 시간(기본 속도 250ms/이벤트, verify 600ms/관찰): 주입 4.3초 → 승인 대기 도달 0.6초(서버 기준 —
화면은 이벤트 중계 속도만큼 늦게 표시) → 승인 후 종료 27.6초, **합계 약 33초 + 사람이 승인하는 시간**, 이벤트 135건, 결과 `closed/recovered`.
화면 클릭 자체는 Phase 16 에서 헤드리스 Chrome 으로 점검했고, 이번 Phase 에서는 같은 API 호출로만 다시 확인했다(화면 직접 조작은 미확인).

## 4. "같은 장애, 다른 프로파일" 시연

같은 장애(`bad-deploy-crash`)를 사건 프로파일만 바꿔 넣는다. 스킬 선택(D-2)은 **활성 포인터의 프로파일 = 사건 프로파일** 이고
`applies_when.profile` 에 포함될 때만 스킬을 고른다. seed 직후에는 4개 스킬이 모두 `default` 에만 활성이다.

| 경우 | 결과(실측) |
|---|---|
| A. `default` | `sk.pod-restart@1.0.0` 선택 → `branch-bad-deploy` → `pr.rollback` → closed/recovered |
| B. `sandbox` (활성 스킬 없음) | 선택 없음 `PROFILE_MISMATCH` → D-4 탐색 스텁(읽기 도구만) 후보 `bad_deploy 0.8`, `pod_crash 0.4`(inferred) → **조치 없이 developer 에게 전달** |
| C. `sandbox` 에 스킬 활성화 후 | `sk.pod-restart@1.1.0`(sandbox) 선택 → A 와 같은 분기·조치 → closed/recovered |

**화면에서**: ③ 탭의 "알럿 profile 덮어쓰기" 칸에 `sandbox` 를 넣고 주입 → 조사(B). C 는 ① 업로드에 `profile: [default, sandbox]` 로 고친
런북 사본을 올리고 → 등록 → 변환 → ② 검토(lead, replay 면제)·활성화 프로파일 `sandbox` → ③ 주입(profile `sandbox`) → 조사.

**명령으로**(화면이 부르는 같은 API — 아래 블록 전체를 실제로 실행해 확인함, 약 3.5초). 서버를 새 작업 공간으로 띄운다:
```bash
.venv/bin/sero viz --reset &          # 다른 터미널에서 띄워도 됨. 끝나면 kill %1
B=http://127.0.0.1:8000/viz
J='content-type: application/json'
new_session() {   # 이벤트 지연 0(즉시), policy-auto 세션
  curl -s -XPOST $B/sessions -H "$J" -d '{"speed":0,"verify_speed":0,"mode":"policy-auto"}' \
    | python3 -c 'import json,sys; print(json.load(sys.stdin)["session_id"])'
}
run_case() {      # run_case <세션> <프로파일> — bad-deploy-crash 주입 → 조사(policy-auto) → 요약
  curl -s -XPOST $B/sessions/$1/inject -H "$J" \
    -d "{\"scenario_id\":\"bad-deploy-crash\",\"profile\":\"$2\",\"wait\":true}" >/dev/null
  curl -s -XPOST $B/sessions/$1/investigate -H "$J" -d '{"mode":"policy-auto","wait":true}' >/dev/null
  curl -s $B/sessions/$1 | python3 -c '
import json, sys
s = json.load(sys.stdin); sel = s.get("selection") or {}; run = s.get("run") or {}; ex = s.get("explore") or {}
print("선택:", sel.get("selected") or "없음", "|", (sel.get("reason") or "")[:90])
if run: print("실행:", run.get("state"), run.get("outcome"), "| 분기", (run.get("branch") or {}).get("ref"),
              "| 조치", [(a["action"], "mode=" + a["mode"]) for a in run.get("executed") or []])
if ex: print("D-4 탐색(스텁):", [(c["cause"], c["status"]) for c in ex.get("candidates") or []], "| 단계", s["stages"]["explore"])'
  curl -s "$B/sessions/$1/events?limit=5000" | python3 -c '
import json, sys
for e in json.load(sys.stdin)["events"]:
    if e["type"] in ("action.approved", "action.executed", "action.verified", "explore.escalated"): print("  ", e["title"])'
}

S1=$(new_session); run_case $S1 default          # A
S2=$(new_session); run_case $S2 sandbox          # B

S3=$(new_session)                                # C: sandbox 에도 적용되는 런북으로 등록·변환·검토·활성화
python3 -c 'import json; t=open("catalog/runbooks/rb.pod-restart.md", encoding="utf-8").read()
print(json.dumps({"text": t.replace("profile: [default]", "profile: [default, sandbox]", 1), "name": "rb.pod-restart"}))' \
  | curl -s -XPOST $B/sessions/$S3/upload -H "$J" -d @- >/dev/null
curl -s -XPOST $B/sessions/$S3/register -H "$J" -d '{"author":"demo-author"}' >/dev/null
curl -s -XPOST $B/sessions/$S3/convert  -H "$J" -d '{}' | python3 -c 'import json,sys; d=json.load(sys.stdin); print("변환:", d["skill_id"], d["version"])'
curl -s -XPOST $B/sessions/$S3/review   -H "$J" -d '{"reviewer":"demo-lead","role":"lead","decision":"approve","reason":"시연","replay_waiver":true}' >/dev/null
curl -s -XPOST $B/sessions/$S3/activate -H "$J" -d '{"profile":"sandbox"}' | python3 -c 'import json,sys; d=json.load(sys.stdin); print("활성화:", d["ok"], d.get("profile"))'
run_case $S3 sandbox
```
기대 출력:
```
선택: {'skill_id': 'sk.pod-restart', 'version': '1.0.0', 'profile': 'default'} | sk.pod-restart@1.0.0 선택 — 일치 조건 ...
실행: closed recovered | 분기 rb.pod-restart#branch-bad-deploy | 조치 [('pr.rollback', 'mode=approve')]
   승인 by viz-auto-approver (human)
   실행 pr.rollback → 성공: git revert df674f07 PR 머지·sync
   복구 확인 success — 불변식 2개가 10m 동안 OK 유지 + 사후 조건 1개 참
선택: 없음 | PROFILE_MISMATCH: 알럿에 맞는 활성 스킬이 프로파일 'sandbox' 에는 없습니다 — 스킬 밖 조사 에이전트(...)
D-4 탐색(스텁): [('bad_deploy', 'inferred'), ('pod_crash', 'inferred')] | 단계 done
   전달 → developer (스킬 없음 — 탐색 결과 가장 유력한 후보 bad_deploy(점수 0.8), 조치 없이 사람에게 전달)
변환: sk.pod-restart 1.1.0
활성화: True sandbox
선택: {'skill_id': 'sk.pod-restart', 'version': '1.1.0', 'profile': 'sandbox'} | sk.pod-restart@1.1.0 선택 — 일치 조건 ...
실행: closed recovered | 분기 rb.pod-restart#branch-bad-deploy | 조치 [('pr.rollback', 'mode=approve')]
   ...
```
주의(실측으로 확인한 한계):
- **프로파일이 자율도(policy-auto 허용 범위)를 바꾸지는 않는다.** `catalog/profiles.yaml` 의 `sandbox.autonomy.max_mode: policy-auto` 는
  현재 어떤 코드도 읽지 않는다. 조치 모드는 세션/CLI 모드 + 노드 `max_autonomy` + 조치 정책(`catalog/actions.yaml policies`)으로만 정해지고,
  `pr.rollback` 은 정책이 없어 두 프로파일 모두 `approve` 로 강등된다. 위에서 승인한 주체 `viz-auto-approver` 는 시각화의 V-2 설정
  (`auto_approve_downgraded=true`)이다 — 사람 승인 카드를 보이려면 세션 생성 body 에 `"auto_approve_downgraded": false` 를 넣는다(실행 확인함).
  ([REVIEW_CHECKLIST](../review-checklist/) V-6)
- C 를 한 작업 공간에서 두 번 하면 `1.1.0` 이 이미 있어 다음 버전이 된다. 5절(개선 루프)도 `sk.pod-restart@1.1.0` 을 만들기 때문에
  **C 다음에 바로 5절을 하면 `SKILL_VERSION_EXISTS`(409)로 실패한다** — 사이에 작업 공간 초기화(화면 버튼 또는 아래 명령)를 한다.
- 프로파일 이름 오타(`--profile nope` 등)도 B 와 같은 PROFILE_MISMATCH 경로로 간다(D-2 시연용).

CLI 만으로는 선택 단계까지만 볼 수 있다(`sero run` 에는 프로파일 옵션이 없음):
```bash
.venv/bin/sero select --alert KubePodCrashLooping --service payment --profile sandbox    # 종료 코드 2, PROFILE_MISMATCH
```

## 5. 개선 루프 데모 (F-5 → F-6 → F-7 → G-8 → F-8)

화면: ⑥ 개선 루프 탭 → 결함 `D2`(분기 조건 반전) → **데모 실행**. 명령(실제 실행 6초, 서버는 4절과 같은 것):
```bash
curl -s -XPOST $B/workspace/reset >/dev/null           # 4절 C 의 1.1.0 과 겹치지 않게
S=$(curl -s -XPOST $B/sessions -H "$J" -d '{"speed":0,"verify_speed":0}' | python3 -c 'import json,sys; print(json.load(sys.stdin)["session_id"])')
curl -s -XPOST $B/sessions/$S/improve/demo -H "$J" -d '{"defect":"D2","repeats":3,"wait":true}' \
  | python3 -c 'import json,sys; d=json.load(sys.stdin); print("ok:", d.get("ok"), d.get("error") or "")'
curl -s "$B/sessions/$S/events?limit=5000" | python3 -c '
import json, sys
for e in json.load(sys.stdin)["events"]:
    if e["type"].startswith("improve."): print(e["type"], "|", e["title"])'
```
기대 출력:
```
ok: True
improve.defect | 결함 D2 활성화 — sk.pod-restart@1.1.0
improve.extract | F-5 개선 항목 1건, 묶음 1개 — 유형 wrong_branch
improve.propose | F-6 개선안 prop-2d989edbd204 (draft) 1.1.0 → 1.2.0
improve.decide | F-7 검토 approve → approved
improve.retest | G-8 재시험(repeats=3) — 요약 {'fixed': 3, 'regressed': 0, 'unchanged_pass': 3, 'unchanged_fail': 0, 'unknown': 0}
improve.judge | F-8 판정 pass
improve.apply | F-8 적용 — sk.pod-restart default:1.1.0 → 1.2.0 (default)
improve.rerun | 개선 버전 재실행 — closed/recovered (sk@1.2.0)
```
결함 D1~D5 의 의미와 CLI 단계별 명령(`sero improve extract|propose`, `sero review decide`, `sero retest`, `sero apply`)은
[reports/F-7-G-8-F-8-loop.md](../report-f-7-g-8-f-8-loop/), [reports/F-5-F-6-defects.md](../report-f-5-f-6-defects/) 참고.

## 6. 업로드 런북으로 진단 (2차 플랜 Phase 3)

업로드한 오픈소스 런북(Scoutflo `03-Pods/KubePodCrashLooping-pod.md`)에서 만든 스킬이 **그 스킬로** 진단·조치·복구 확인까지 한다.
C-9 규칙은 그대로다 — 업로드·초안 출처 스킬은 등급과 무관하게 실제 재시험 통과 결과가 있어야 승인되고(면제 불가), 작성자(`viz-importer`)·
편집자(`minji`)와 다른 검토자(`jiwoo`, lead)가 승인한다. 활성화는 sandbox 프로파일(기본), 진단은 D-2 정상 선택 경로(직접 지정 아님).

**화면에서**([viz.md](../guide-viz/) 3절): ① scoutflo 시드 업로드 → 등록 → 변환 → ② 분기 편집기 "패턴 초안" → (필요하면 행 편집 → 저장) →
"sandbox 재시험" → 사례 카드 5개 통과 → "검토·활성화(sandbox)" → ③ `bad-deploy-crash` 주입 → 조사(프로파일 `sandbox`).
화면 클릭 순서는 헤드리스 Chrome(CDP)으로 한 번 실행해 확인했다(스크립트 오류 0건, 선택 카드 "업로드 스킬 — 정상 D-2 선택").

**명령으로**(화면이 부르는 같은 API — 아래 블록 전체를 실제로 실행해 확인함, 약 5.5초. 서버는 `sero viz --reset` 으로 새 작업 공간):
```bash
B=http://127.0.0.1:8000/viz
J='content-type: application/json'
S=$(curl -s -XPOST $B/sessions -H "$J" -d '{"speed":0,"verify_speed":0,"mode":"policy-auto"}' | python3 -c 'import json,sys; print(json.load(sys.stdin)["session_id"])')
curl -s -XPOST $B/sessions/$S/upload -H "$J" -d '{"seed_path":"scoutflo/03-Pods/KubePodCrashLooping-pod.md"}' | python3 -c 'import json,sys; d=json.load(sys.stdin); print("업로드:", d["format"], d["runbook_id"], "검토 항목", d["summary"]["review_items"])'
curl -s -XPOST $B/sessions/$S/register -H "$J" -d '{}' >/dev/null
curl -s -XPOST $B/sessions/$S/convert  -H "$J" -d '{}' | python3 -c 'import json,sys; d=json.load(sys.stdin); print("변환:", d["skill_id"], d["version"])'
curl -s -XPOST $B/sessions/$S/draft    -H "$J" -d '{"drafter":"pattern"}' | python3 -c 'import json,sys; d=json.load(sys.stdin); print("분기 초안:", d["summary"], "→", d["conversion"]["version"])'
curl -s -XPUT  $B/sessions/$S/branches -H "$J" -d '{"branches":[{"anchor":"branch-bad-deploy","condition":"minutes_since_last_deploy <= params.deploy_window_min and restarts_10m > 0"}],"author":"minji","reason":"배포 직후 재시작이 있을 때만"}' \
  | python3 -c 'import json,sys; d=json.load(sys.stdin); print("편집:", d["changed"], "→", d["conversion"]["version"], "C-10 ok", d["check"]["consistency"]["ok"])'
curl -s -XPOST $B/sessions/$S/review   -H "$J" -d '{"reviewer":"jiwoo","role":"lead","replay_waiver":true}' | python3 -c 'import json,sys; d=json.load(sys.stdin); print("재시험 전 검토:", d["ok"], d["error"]["code"])'
curl -s -XPOST $B/sessions/$S/qualify  -H "$J" -d '{"wait":true}' | python3 -c '
import json,sys; r=json.load(sys.stdin)["result"]
print("재시험:", r["status"], r["skill_id"]+"@"+r["version"], "| profile 보정", r["profile_change"]["current"], "→", r["profile_change"]["proposed"])
for c in r["cases"]: print("  ", c["kind"], c["case_id"], "| 기대", c["expected_cause"], c["expected_action"], "| 결과", c["cause"], c["actions"], c["state"], "|", c["verdict"])
print("   판정:", {k["id"]: k["status"] for k in r["criteria"]}, "| result_hash", r["report"]["result_hash"][:19])'
curl -s -XPOST $B/sessions/$S/review   -H "$J" -d '{"reviewer":"jiwoo","role":"lead","reason":"재시험 통과"}' | python3 -c 'import json,sys; d=json.load(sys.stdin); print("검토:", d["ok"], d["state"], d["replay_source"], d["replay_result"]["report_id"])'
curl -s -XPOST $B/sessions/$S/activate -H "$J" -d '{}' | python3 -c 'import json,sys; d=json.load(sys.stdin); print("활성화:", d["ok"], d["profile"], d["pointers"], "경고", d["warnings"])'
for P in sandbox default; do
curl -s -XPOST $B/sessions/$S/inject -H "$J" -d "{\"scenario_id\":\"bad-deploy-crash\",\"profile\":\"$P\",\"wait\":true}" >/dev/null
curl -s -XPOST $B/sessions/$S/investigate -H "$J" -d "{\"mode\":\"policy-auto\",\"profile\":\"$P\",\"wait\":true}" >/dev/null
curl -s $B/sessions/$S | python3 -c '
import json,sys; s=json.load(sys.stdin); r=s["run"]
print("조사(" + s["investigate_profile"] + "):", s["selection"]["selected"], s["skill_source"]["source"], "|", r["branch"]["ref"].split("#")[1], [a["action"] for a in r["executed"]], r["state"], r["outcome"])'
done
```
실제 출력:
```
업로드: scoutflo rb.scoutflo-kube-pod-crash-looping-pod 검토 항목 23
변환: sk.scoutflo-kube-pod-crash-looping-pod 0.1.0
분기 초안: {'branches': 7, 'actions': 7, 'conditions': 0, 'verify': True, 'remaining': 0, 'review_items': 8, 'by_drafter': {'pattern': 7}} → 0.2.0
편집: ['branch-bad-deploy'] → 0.3.0 C-10 ok True
재시험 전 검토: False REPLAY_REQUIRED
재시험: pass sk.scoutflo-kube-pod-crash-looping-pod@0.4.0 | profile 보정 ['default'] → ['default', 'sandbox']
   target bad-deploy-crash | 기대 bad_deploy pr.rollback | 결과 bad_deploy ['pr.rollback'] closed | pass
   target aux-node-pressure | 기대 node_pressure notify.oncall | 결과 node_pressure ['notify.oncall'] closed | pass
   off_target dependency-wait | 기대 dependency_unavailable notify.oncall | 결과 app_crash ['notify.developer'] escalated | pass
   off_target cpu-throttling | 기대 cpu_limit_too_low pr.update_resources | 결과 unknown [] escalated | pass
   normal normal | 기대 None None | 결과 unknown [] escalated | pass
   판정: {'targets': 'pass', 'no_regression': 'pass', 'no_unknown': 'pass', 'invariants': 'pass', 'cost': 'n/a', 'forbidden': 'pass'} | result_hash sha256:16a7ec7716d8
검토: True reviewed sandbox_qualify rt-16a7ec7716d8
활성화: True sandbox {'sandbox': '0.4.0'} 경고 []
조사(sandbox): {'skill_id': 'sk.scoutflo-kube-pod-crash-looping-pod', 'version': '0.4.0', 'profile': 'sandbox'} uploaded | branch-bad-deploy ['pr.rollback'] closed recovered
조사(default): {'skill_id': 'sk.pod-restart', 'version': '1.0.0', 'profile': 'default'} selected | branch-bad-deploy ['pr.rollback'] closed recovered
```
읽는 법:
- 버전 0.1.0(가져오기) → 0.2.0(패턴 초안) → 0.3.0(사람 편집) → 0.4.0(재시험 시작 때 런북 profile 에 sandbox 추가 후 재변환). 재시험·검토·활성화는 0.4.0.
- `dependency-wait` 오탐 사례는 원인을 `app_crash` 로 잘못 짚지만 조치가 알림(`notify.developer`)뿐이라 "엉뚱한 조치 없음"으로 통과한다 —
  재시험은 오탐 사례에서 **해를 끼치지 않는지**만 본다(원인 정확도는 정답 사례에서 본다).
- 같은 작업 공간에서 4절 C(카탈로그 런북 사본을 sandbox 에 활성화)를 이어서 하면 `sk.pod-restart@1.1.0` 활성화 응답에
  `AMBIGUOUS` 경고(sandbox 에 같은 알럿 스킬 둘)가 붙고, 이후 sandbox 사건은 D-2 가 고르지 않는다 — 작업 공간을 초기화하고 하나만 시연한다.
- 재시험 실패(예: `branch-bad-deploy` 조건식을 `minutes_since_last_deploy > 100000` 으로 바꾸면 정답 사례가 `app_crash`·`notify.developer` 로 감)면
  단계 `qualify` 가 실패하고 검토는 `REPLAY_REQUIRED`(실패 결과를 그대로 넘김), 활성화는 `NOT_REVIEWED` 다.

## 7. 시연 백업 (녹화·기록)

- **녹화(권장, 아직 녹화본 없음 — 팀 작업 필요)**: 3절 화면 시연을 1280px 이상 창에서 속도 400ms 로 녹화(OBS·`gnome-screencast` 등).
  화면 상단에 세션 ID·모드가 보이게 두고, 승인 카드·불변식 차트·가설 보드가 모두 나오도록 ③→④→⑤ 탭 자동 전환을 켠다.
- **이벤트 기록**: CLI 는 `--events-db data/demo-out/demo.db` 로 SQLite 에 남는다(B-12 스텁 형식). 시각화는 세션 이벤트를 JSON 으로 저장:
  ```bash
  curl -s "$B/sessions/$S/events?limit=100000" > data/demo-out/viz-$S-events.json
  curl -s "$B/sessions/$S" > data/demo-out/viz-$S-state.json
  ```
  시각화 작업 공간(`data/viz/` — 지식 저장소 git 이력 + `viz.db`)을 통째로 복사해 두면 세션 결과까지 남는다(서버를 끈 뒤 복사).
- **트레이스(타임라인) 기록**: `SERO_DB_PATH=data/demo-out/demo.db .venv/bin/python scripts/trace.py <incident_id> > data/demo-out/trace-<id>.txt`
  (실환경의 OTel 트레이스 백업은 A-2 이후 — 지금은 이벤트의 `trace{skill_id, skill_version, node_id}` 속성이 그 역할).
- 시연이 끝나면 `scripts/reset.sh --yes` 로 처음 상태로 돌린다.
