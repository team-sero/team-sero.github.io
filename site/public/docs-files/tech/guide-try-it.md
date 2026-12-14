# 직접 해 보기 — 기능별 CLI·API (Phase 1~25)

> 같은 흐름을 **화면**으로 보려면 §9 `sero viz`([viz.md](../guide-viz/)). 설치는 [install.md](../guide-install/), 시연 순서는 [demo.md](../guide-demo/).
> 모든 명령은 저장소 루트에서 실행한다(작성자 경로 `~/sero-agent`).

## 0. 준비 — 실험용 저장소 분리 (권장)

실험 데이터가 `data/`를 더럽히지 않도록 임시 위치를 쓴다.

```bash
cd ~/sero-agent
export SERO_STORE_PATH=/tmp/sero-try/knowledge   # 런북·스킬 지식 저장소(자체 git repo로 생성됨)
export SERO_DB_PATH=/tmp/sero-try/sero.db        # 사건·이벤트 DB
alias sero=.venv/bin/sero
```

처음부터 다시 하려면 `rm -rf /tmp/sero-try`.

---

## 1. 카탈로그 적재 — 런북 4종·스킬 4종 등록 후 활성화 (C-5, C-9)

```bash
sero seed
```
기대 출력: `[ACTIVATED] C-9 sk.pod-restart@1.0.0 active: default` 등 4줄, `합계: 생성 8 … 실패 0`

지식 저장소가 실제 git인지 확인:
```bash
git -C $SERO_STORE_PATH log --oneline | head     # seed 커밋들
cat $SERO_STORE_PATH/pointers/active.yaml         # 활성 포인터 (스킬 → 버전)
```

## 2. 오픈소스 런북 업로드 → C-6 형식으로 정규화 (C-7 import)

```bash
sero convert catalog/seeds/upstream/kube-prometheus/KubePodCrashLooping.md --import --out /tmp/sero-try/imp
less /tmp/sero-try/imp/rb.kube-pod-crash-looping.md
```
확인할 것: 영문 Meaning/Impact/Diagnosis/Mitigation → `## 의미 / 확인 순서 / 원인별 분기 / 조치 …`,
도구로 매핑된 항목의 `- 도구:` 줄, 원문에 없던 절의 **(미확인)** 표시, 출력 끝의 검토 항목 목록.

다른 오픈소스 런북도 같은 방식: `catalog/seeds/upstream/kube-prometheus/*.md` (9종)

## 3. 런북 → 스킬·흐름 추출 (C-7 변환 + C-10 일관성)

```bash
# 우리 형식 런북(C-1) → 스킬
sero convert catalog/runbooks/rb.pod-restart.md --out /tmp/sero-try/c1
cat /tmp/sero-try/c1/sk.pod-restart/skill.yaml        # 노드(check/decide/act/verify)·엣지(when 조건)

# 2번에서 정규화한 오픈소스 런북 → 스킬
sero convert /tmp/sero-try/imp/rb.kube-pod-crash-looping.md --out /tmp/sero-try/imp-skill
```
확인할 것: `노드 N, 엣지 M, 검증 오류 0`, `C-10 일관성: OK`, 오픈소스 쪽은 검토 항목이 많음(분기·복구 기준이 원문에 없어서).

런북과 스킬의 대응을 따로 검사:
```bash
sero consistency catalog/runbooks/rb.pod-restart.md catalog/skills/sk.pod-restart
```

## 4. 장애 주입 → 스킬 선택 → 자가 진단 → 조치 → 복구 확인 (D-2, D-3)

시나리오 14종: `ls scenarios/` (oom-leak, oom-traffic-spike, low-memory-limit, bad-deploy-crash, probe-failure,
dependency-wait, cpu-throttling, resource-noise, hpa-maxed, flag-5xx, deploy-5xx, downstream-5xx, image-pull-backoff, quota-exceeded)

```bash
# 자동 모드: 원인 확정 → 조치 실행 → 불변식 10분 유지 확인 → closed
# (--events-db 를 주어야 아래 trace.py 로 볼 수 있다 — 없으면 이벤트는 메모리에만)
sero run --scenario flag-5xx --mode policy-auto --events-db $SERO_DB_PATH

# 승인 모드 + 승인자가 거절: 조치안만 만들고 실행하지 않음 → handed_off
sero run --scenario oom-leak --mode approve --approver reject --events-db $SERO_DB_PATH

# 승인 모드 + 승인
sero run --scenario bad-deploy-crash --mode approve --approver auto --events-db $SERO_DB_PATH
```

### 진단 과정(원인을 좁혀 가는 과정) 보기

```bash
.venv/bin/python scripts/trace.py           # 가장 최근 사건
.venv/bin/python scripts/trace.py --list    # 사건 목록 → 특정 id 지정 가능
```
보이는 것:
- `▶ [check] …` 확인 단계와 런북 출처 앵커
- `🔧` 도구 호출 결과(실제 값)
- `🧠 가설:` 후보 원인이 ✔(지지)/✘(반박)/?(불명)으로 좁혀지는 과정
- `⚖` 분기 조건식과 평가 결과(True/False/UNKNOWN)
- `📝 조치안 → 👤 승인/거절 → ⚙ 실행`
- `📈 불변식` 상태가 VIOLATED → AT_RISK → OK로 바뀌고 10분 유지되는 과정, `✅ 복구 확인`

## 5. 스킬 선택만 따로 (D-2)

```bash
sero select --alert KubePodCrashLooping --service checkoutservice   # 서비스 별칭 정규화 → sk.pod-restart
sero select --alert UnknownAlert --service cart                     # NO_ALERT_MATCH → 후속 경로(explore/generate)
sero select --alert KubePodCrashLooping --service cart --profile sandbox   # PROFILE_MISMATCH
```

## 6. 런북이 없는 장애 → 런북 초안 생성 (C-8)

```bash
sero generate --alert KubePodNotReady --service cart
```
확인할 것: 항목마다 `- 출처:`(evt/doc/skill), 근거 없는 항목의 (미확인), 결과는 항상 draft(실행 불가).
4번에서 사건을 여러 번 돌린 뒤 생성하면 사건 기록이 근거로 들어간다.

## 7. API 서버로 보기

```bash
sero serve --port 8000
# 브라우저: http://127.0.0.1:8000/docs  (Swagger UI — 모든 엔드포인트를 화면에서 호출 가능)
```
주요 엔드포인트: `GET /runbooks`, `POST /convert/import`, `POST /convert`, `GET /skills`, `GET /skills/active`,
`POST /select`, `POST /runs {"scenario_id":"oom-leak","mode":"approve"}`, `GET /runs/{incident_id}/events`

## 8. 테스트 전체

```bash
.venv/bin/python -m pytest -q
.venv/bin/ruff check .
```

---

## 9. 시각화 화면 (`sero viz`, Phase 15~16)

```bash
sero viz                      # http://127.0.0.1:8000/viz/  (격리 작업 공간 data/viz — 실제 data/knowledge·DB 는 안 바뀜)
sero viz --reset --port 8100  # 작업 공간을 새로 만들고 다른 포트로
```
업로드(C-7) → 등록(C-5) → 변환(C-7/C-10) → 분기 초안·편집 → sandbox 재시험(G-8) → 검토·활성화(C-9) → 장애 주입(A-8 스텁) → 조사(D-2/D-3, 그래프 순회·가설 보드) →
승인/자동 조치(E 스텁) → 복구 확인(불변식 차트) → 개선 루프(F-5~F-8, G-8) → KG(F-1)를 한 화면에서 본다.
화면 구성·패널별 개념은 [viz.md](../guide-viz/), 시연 대본(기대 출력·소요 시간)은 [demo.md](../guide-demo/) 3~5절.

---

## 10. Scoutflo 런북 가져오기 → 분기 초안 → 스킬 (2차: C-7)

```bash
F="catalog/seeds/upstream/scoutflo/03-Pods/KubePodCrashLooping-pod.md"      # 번들된 Scoutflo 시드 232편 중 하나 (자동 감지, --format scoutflo 도 가능)
sero convert "$F" --import --out /tmp/sero-try/scoutflo     # 확인 순서·원인 가설로 정규화 (검증 오류 0, 검토 항목 다수)
sero branches show "$F"                                     # 분기·조건식 상태 — 이 시점엔 조치 0, 전부 escalate-cause-handoff
sero branches draft "$F" --drafter pattern --out /tmp/sero-try/scoutflo/drafted.md -q   # 조치·승인 등급·복구 기준 초안 (llm|chain 은 LLM 필요)
sero convert /tmp/sero-try/scoutflo/drafted.md --out /tmp/sero-try/scoutflo/skill       # 초안 → 스킬 (C-10 일관성 OK)
```
저장소 런북에는 `sero branches draft <런북 ID> --save --author 이름`, 편집 JSON 은 `sero branches apply <ID> --edits edits.json --author 이름 --reason 사유`.
API: `GET/PUT /branches/{id}`, `POST /branches/{id}/draft|validate`. 추출률 리포트: `.venv/bin/python -m sero.convert.scoutflo_report --out /tmp/r.md`
(저장소 기록본 [reports/scoutflo-import.md](../report-scoutflo-import/), [reports/scoutflo-branches.md](../report-scoutflo-branches/)).

## 11. sandbox 재시험 → 활성화 (2차: C-9·G-8)

화면 ①~② 에서 Scoutflo 런북을 올린 뒤 분기 초안·재시험·활성화 순서로 진행하는 것이 가장 쉽다([demo.md](../guide-demo/) 6절).
API 로는 `POST /qualify/{스킬ID}/{버전}`(자동 재시험) → `POST /qualify/{스킬ID}/{버전}/activate`. 업로드 출처 스킬은 재시험 결과(replay) 없이는 활성화되지 않는다.

## 12. 선택 기능 (2차: 기본 꺼짐)

| 기능 | 켜는 법 | 문서 |
|---|---|---|
| OpenTelemetry 스팬 | `pip install -e '.[otel]'` → `SERO_TELEMETRY_EXPORTER=console sero run --scenario flag-5xx --mode policy-auto` | [config.md §3](../guide-config/#3-opentelemetry-스팬-d-3-extra-otel) |
| 실제 텍스트 임베딩 | `pip install -e '.[embed]'` → `SERO_EMBEDDING_PROVIDER=local sero cases --alert KubePodCrashLooping --service cart --json` | [config.md §4](../guide-config/#4-텍스트-임베딩-f-2-사례-탐색-extra-embed) |
| 실제 LLM | `pip install -e '.[llm]'` + 키 → `.venv/bin/python scripts/llm_smoke.py` | [llm-real.md](../guide-llm-real/) |
| 실환경 | docker 등 설치 → `scripts/realenv/*` → `SERO_ENV_MODE=real` | [realenv.md](../guide-realenv/) |

키·모델·클러스터가 아직 없으면 위 네 가지는 "대기" 상태다. 준비 순서는 [config.md §6](../guide-config/#6-준비되면-할-일-실검증-대기-항목).

---

## 의도 대비 현재 상태 (Phase 17 기준, 2차 Phase 3 반영)

| 요청하신 흐름 | 지금 되는 것 | 아직 안 되는 것 / 주의 |
|---|---|---|
| 오픈소스 런북 업로드 | CLI `--import`, API `POST /convert/import`, 화면 ① 업로드(파일·드래그·시드·허용 URL), 원문↔정규화 좌우 대응 | 허용 URL 호스트 4곳만(V-3) |
| 스킬 및 흐름 추출 | 변환·검증·일관성 검사, 화면 ② 스킬 그래프(노드 ↔ 런북 구간 하이라이트). Scoutflo 런북은 Diagnosis → 원인별 분기 조건식, 화면 ② **분기 편집기**(패턴/LLM 초안 → 조건식·조치·승인 등급 편집 → 재변환·C-10) → **sandbox 재시험** → 검토·활성화(sandbox) → 업로드 스킬이 직접 진단([demo.md](../guide-demo/) 6절) | kube-prometheus 원문은 여전히 분기 조건이 없어 `else` 하나. 패턴 사전으로 조건식이 만들어지는 분기는 약 48%(나머지는 사람 편집), LLM 초안은 실제 키로 미검증 |
| 장애 주입 | 시나리오 14종(시뮬레이터), 화면 ③ 서비스 맵·지표 | 실제 k8s 클러스터(A-2, 김재걸 카드) |
| 스스로 진단 + 추적 과정 표시 | 이벤트 전부 기록, `scripts/trace.py` 타임라인, 화면 ③ 그래프 순회 애니메이션·가설 보드·조사 타임라인 | 스킬이 없을 때의 탐색(D-4)은 결정적 규칙 **스텁** |
| 사용자 승인 / 자동 모드 | CLI `--mode`/`--approver auto\|reject`, 화면 ④ 승인 카드(승인·거절·인자 수정, 해시 바인딩) | 프로파일별 자율도(`profiles.yaml autonomy`)는 미적용(V-6), 시각화 policy-auto 의 강등 조치 자동 승인(V-2) |
| 장애 처리·복구 확인 | 조치 실행(시뮬레이터) + 불변식 stable_for 관찰, 화면 ⑤ 불변식 차트 | 실제 GitOps PR·ArgoCD 실행(E 카드) |
| 개선 루프(F) | F-1~F-8, G-8 CLI·API, 화면 ⑥ 결함 D1~D5 데모·단계별 실행, ⑦ KG | GitHub PR 연동(자리만), 관찰 기간 퇴행 감지는 호출식 |
| 설치·시연(G-10) | `scripts/{setup,check,reset}.sh`, [install](../guide-install/)·[demo](../guide-demo/)·[troubleshooting](../guide-troubleshooting/)·[reproduction](../guide-reproduction/) | 다른 팀원의 새 환경 재현, 녹화본, 실환경 버전 고정표 |

알려진 한계: [troubleshooting.md §5](../guide-troubleshooting/#5-알려진-한계-동작은-하지만-결과-해석에-주의) — F-039, V-5, V-6, V-2.
