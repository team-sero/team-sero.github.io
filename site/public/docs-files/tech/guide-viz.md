# 워크플로우 시각화 화면 사용 가이드 (Phase 15 백엔드 + Phase 16 화면 + 2차 Phase 3 업로드 런북 진단 경로)

오픈소스 런북 업로드 → 스킬·흐름 추출 → 장애 주입 → 스스로 진단(원인 추적·분기 탐색) → 승인/자동 조치 → 복구 확인 → 개선 루프까지,
**개발 중인 각 카드가 어떤 순서로 무엇을 만드는지** 한 화면에서 보는 도구다(MVP 화면 아님).

## 1. 실행

```bash
.venv/bin/sero viz                     # http://127.0.0.1:8000/viz/  (API 문서 /docs)
.venv/bin/sero viz --port 8100 --speed 400   # 이벤트 사이 지연 400ms(기본 250)
.venv/bin/sero viz --reset             # 격리 작업 공간(data/viz)을 초기 상태로 다시 만들고 실행
.venv/bin/sero viz --prepare-only      # 작업 공간만 준비(서버 없음)
```

- 모든 동작은 **격리 작업 공간**(`config.viz.workspace`, 기본 `data/viz/`)에서만 일어난다 — 실제 `data/` 지식 저장소·DB는 바뀌지 않는다.
- 빌드 도구·npm 없음. 정적 파일은 `sero/viz/static/`(바닐라 JS, ES2019 이하), 그래프 라이브러리는 `static/vendor/`에
  벤더링(cytoscape 3.30.2, dagre 0.8.5, cytoscape-dagre 2.5.0 — `vendor/README.md`). 인터넷 없이 동작한다.
- 정적 파일은 `Cache-Control: no-cache` 로 내려간다 — JS/CSS 를 고치면 새로고침만으로 반영된다.

## 2. 화면 구성

```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│ S.E.R.O  [새 세션 시작] 모드[approve▼] 속도[──●──]250ms  □정답 숨김 ☑탭 자동 전환                    │
│          [일시정지] [한 단계] [작업 공간 초기화] [가이드]                                              │
├──────────────────────────────────────────────────────────────────────────────────────────────┤
│ 워크플로우 바: [업로드 C-7]→[등록 C-5]→[변환 C-7/C-10]→[분기·재시험 C-7/G-8]→[검토·활성화 C-9]→[장애 주입]→│
│               [조사 D-2/D-3]→[승인·조치 E(스텁)]→[복구 확인 E-9]→[개선 F-5~F-8]   (상태색)              │
│ 세션 vs-…  mode  speed  SSE 연결  작업 중  오류 …                                                   │
├────────────────────────────────────────────────────────────┬─────────────────────────────────┤
│ [① 업로드][② 스킬·흐름][③ 장애 주입·진단][④ 승인·조치]       │ 가설 보드(요약)                      │
│ [⑤ 복구 확인][⑥ 개선 루프][⑦ KG]                             │  ✔ bad_deploy        지지           │
│ ┌────────────────────────────────────────────────────────┐ │  ↪ unknown           대체(else)     │
│ │ 현재 단계 패널 (탭 ①~⑦)                                   │ │  ✘ memory_leak…      반박           │
│ │  · 그래프(cytoscape+dagre) │ 상세·런북 원문 구간           │ ├─────────────────────────────────┤
│ │  · 카드·표·차트                                           │ │ 조사 타임라인 (필터, 스냅샷 숨김)       │
│ └────────────────────────────────────────────────────────┘ │  12 [D-3] [check] … 진입             │
│                                                            │  13 [D-3] 도구 결과 … ⚠              │
│                                                            │  (클릭 → data JSON 펼침)             │
└────────────────────────────────────────────────────────────┴─────────────────────────────────┘
```

- 1280px 이상: 왼쪽 패널 + 오른쪽 고정 열(가설 보드 요약·타임라인). 약 1180px 미만: 세로 배치. 다크/라이트는 OS 설정을 따른다.
- **워크플로우 바** 칩 상태색: 대기(회색) · 진행 중(파랑, 펄스) · 승인 대기(노랑, 펄스) · 완료(초록) · 실패(빨강) · 건너뜀(점선).
  칩을 누르면 해당 탭으로 이동. "탭 자동 전환"을 켜 두면 진행 단계에 맞춰 탭이 바뀐다(승인 대기 → ④, 불변식 관찰 시작 → ⑤).
- **속도**는 새 세션을 만들 때 적용된다(이벤트 중계 지연, 0 = 즉시). **일시정지**는 화면 중계만 멈춘다(실행기는 가상 시간으로 계속,
  승인 대기는 예외). 일시정지 중 **한 단계**는 이벤트 1건만 내보낸다.
- **정답 숨김**: 시나리오 정답 레이블(원인·기대 조치)을 카탈로그·세션 이벤트·화면에서 뺀다(새 세션부터).
- 새로고침해도 마지막 세션을 `localStorage` 의 세션 ID 로 찾아 `state()` + 이벤트 전체 재생으로 복원한다. SSE 가 끊기면
  `?since=<마지막 seq>` 로 다시 붙고, 이름을 모르는 이벤트 type 이나 빠진 seq 는 `/events?since=` 폴링으로 메운다.

## 3. 추천 시연 순서 — 업로드한 런북이 직접 진단 (2차 플랜 Phase 3)

업로드한 오픈소스 런북(Scoutflo)에서 만든 스킬이 **C-9 규칙을 우회하지 않고**(면제·자기 승인 없이 실제 재시험 결과로) 활성화되어
그 스킬이 장애를 진단·조치·복구 확인하는 흐름. API 로 같은 순서를 실행한 결과는 [demo.md](../guide-demo/) 6절.

1. **세션 시작** — 모드 `approve`(승인 카드를 보려면) 또는 `policy-auto`.
2. **① 업로드** — 시드 `scoutflo / 03-Pods / KubePodCrashLooping-pod` → "업로드 + 정규화" → 등록 → 변환.
   Playbook → 확인 순서(도구 매핑), Diagnosis 문단 → 원인별 분기(조건식). 이때 분기마다 조치가 없어 임시 전달(`escalate-cause-handoff`).
3. **② 분기 편집기** — "패턴 초안"(원인 → 조치 규칙 표, 결정적) 또는 "LLM 초안"(JSON 스키마 강제·검증·강등, offline 이면 변화 없음).
   표의 행 = 분기 1개: 원인 · 조건식 입력(출력 키·`params.*`·`inputs.*` 자동완성, 아래에 그 키를 내는 확인 노드) · 조건 상태 배지
   (평가 가능 / 모르는 이름 / 문법 오류 / 비어 있음) · 조치 드롭다운(레지스트리) + 인자 JSON · 승인 등급 · 출처(`rule:`·`human:`, `(초안)`) ·
   **원문 Diagnosis 문단 인용**(근거). 금지 조합(예: 누수 → limit 상향)은 행에 빨간 글씨, 저장하면 422 로 거부된다.
   편집자·사유를 넣고 "검증(미리보기)" → "저장 → 재변환": C-5 런북 키 라인 반영 → 새 draft 버전 + C-10 결과 + 그래프 갱신.
4. **② sandbox 재시험** — "sandbox 재시험": 런북 frontmatter `profile` 에 sandbox 가 없으면 먼저 추가(사유 기록, 재변환)하고,
   사례 카드가 차례로 통과/실패로 바뀐다 — **정답 사례**(분기 원인과 같은 정답 원인의 시나리오 + 2차 Phase 1 보조 장애),
   **오탐 확인 2건**(분기에 없는 원인: 같은 알럿 1 + 다른 알럿 1 — 알림 외 엉뚱한 조치가 없어야 함), **정상 상태 1건**(무주입 — 조치 없어야 함).
   카드: 시나리오·주입, 기대 원인/조치, 결과 원인/조치, 불변식, 상태, 통과/실패. 아래에 F-8 판정 6기준(정답 통과·오탐 무해·미확인 없음·
   불변식·비용 n/a·금지 조합)과 C-9 로 넘어갈 `replay_result`(보고서 ID·result_hash·verdict_hash).
5. **검토·활성화(sandbox)** — 통과하면 버튼이 켜진다. 검토자(작성자 `viz-importer`·편집자와 다른 사람, 역할 lead) → C-9 검토(approve,
   replay_result = 재시험 결과) → sandbox 활성화. 재시험이 실패했거나 재변환으로 버전이 바뀌면 활성화되지 않는다(`REPLAY_REQUIRED`/`NOT_REVIEWED`).
   아래 "검토·활성화(수동)" 폼으로 default 를 고르면 같은 알럿의 기존 default 스킬과 **D-2 동률(AMBIGUOUS) 경고**가 붙는다.
6. **③ 장애 주입·진단** — `bad-deploy-crash` 주입 → 조사 카드의 **프로파일 `sandbox`** → "조사 시작". 스킬 선택 카드에
   "업로드 스킬 — 정상 D-2 선택", 그래프 순회 제목에 "· 업로드 스킬" — 순회하는 그래프가 업로드 스킬이다(직접 지정 아님).
   `bad_deploy` 분기 → `pr.rollback` → ④ 승인(approve 모드) → ⑤ 불변식 회복. 같은 사건을 프로파일 `default` 로 조사하면 기존 카탈로그
   스킬(`sk.pod-restart`)이 선택된다.

### 3-1. 기존 시연 순서(시드 스킬로 진단)

1. **세션 시작** — 모드 `approve`, 속도 250~400ms, "새 세션 시작".
2. **① 런북 업로드** — 시드 `kube-prometheus / KubePodCrashLooping` → "업로드 + 정규화".
   원문(왼쪽) ↔ C-6 결과(오른쪽)가 같은 색으로 대응 절을 보여 준다(위 범례를 누르면 양쪽이 그 위치로 이동). 주황 줄 = `(미확인)`.
   검토 항목(심각도 색)의 앵커를 누르면 결과의 해당 줄로 이동. 파일 드래그앤드롭·URL(허용 호스트만)도 된다.
3. **등록(C-5) → 변환(C-7)** — ② 탭: 변환 단계 진행(파싱→추출→그래프 생성→스키마 검증→일관성(C-10)→검토 항목),
   스킬 그래프(위→아래), 노드를 누르면 오른쪽에 노드 상세와 **런북 원문 해당 구간(start_line~end_line) 하이라이트**.
   오픈소스 원문에는 원인별 분기 조건이 없어서 decide 의 분기가 `else` 하나뿐인 것이 보인다.
4. **검토·활성화(C-9)** — 업로드 스킬은 등급과 무관하게 실제 재시험 통과 결과가 필요해 재시험 없이 검토하면 `REPLAY_REQUIRED`
   (면제 체크도 거부), 검토 전 활성화는 `NOT_REVIEWED` — **정상 거부**다. 업로드 스킬로 진단하려면 위 3절 흐름.
5. **③ 장애 주입** — 시나리오 `bad-deploy-crash` 선택 → "장애 주입". 서비스 맵(7개 서비스, 호출 관계)이 시뮬레이터 스냅샷에 따라
   정상(초록)/경고(노랑)/장애(빨강)로 바뀌고 발화 알럿 배지가 붙는다. (알럿 profile 을 `nope` 로 덮어쓰면 D-2 no-match → D-4 탐색 시연)
6. **조사 시작(approve)** — D-2 스킬 선택 결과(일치 조건·거절 목록) → **그래프 순회 애니메이션**(현재 노드 펄스, 방문 노드·선택 엣지 강조,
   decide 의 각 조건식 True 초록 / False 회색 / UNKNOWN 주황) → **가설 보드**가 check 마다 좁혀진다. 근거 링크를 누르면 그 도구 결과 원문.
7. **④ 승인** — 승인 카드(조치·인자·대상·원인·근거·위험·해시 앞 12자·남은 시간) → 승인 / 거절 / 인자 수정(modify).
8. **⑤ 복구 확인** — 불변식 상태 띠(OK/AT_RISK/VIOLATED/UNKNOWN), stable_for 진행 바, 서비스 메트릭(주입·조치 시점 표시), 최종 진단
   (원인·상태·근거/반대 근거·조치·결과, 정답 레이블과 일치 여부).
9. **⑦ KG** — "불러오기"(depth 1~4): 사건 중심 서브그래프(자원 파랑 / 절차 주황 / 경험 초록).
10. **⑥ 개선 루프** — "작업 공간 초기화" → 새 세션 → 결함 `D2` "데모 전체 실행": 결함 주입 → 개선 항목 추출(F-5) → 개선안(F-6, 연산 표·diff)
    → 검토(F-7, 검토 기준) → 재시험(G-8, fixed/regressed/…) → 판정(F-8, 5기준) → 적용(전후 버전) → 재실행. 단계별 버튼으로 하나씩도 된다.

## 4. 패널별로 보여 주는 개념

| 패널 | 카드 | 보여 주는 것 | 개념 |
|---|---|---|---|
| ① 업로드 | C-7, C-5 | 원문 ↔ C-6 좌우 비교, 절 매핑, 검토 항목, validate/lint | 오픈소스 런북은 형식이 달라 C-6 으로 **정규화**하고, 원문에 없는 절은 `(미확인)` + 검토 항목으로 남긴다 |
| ② 스킬·흐름 | C-7, C-10, C-9 | 변환 단계, 스킬 그래프(kind별 모양·색, when 라벨, else 점선), 노드 ↔ 런북 앵커, 일관성, 검토·활성화 | 스킬 노드의 `from` 앵커가 런북 줄 범위를 가리켜 **출처 추적**이 된다. 등급(MAJOR/MINOR/PATCH)별 검토 요건 |
| ② 분기 편집기 | C-7, C-10 | 분기 표(원인·조건식·조건 상태·조치·인자·승인 등급·출처·원문 인용), 초안 버튼, 검증·저장 | 조건식은 확인 노드 **출력 키만** 참조해야 실행 시 평가된다. 첫 참 분기가 선택되므로 행 순서 = 우선순위 |
| ② sandbox 재시험 | G-8, F-8, C-9 | 사례 카드(정답·오탐·정상), 판정 기준, replay_result | 재시험 = 기준선(스킬 없음) 대비 **정답은 고치고 오탐·정상은 해치지 않는지**. 결과 해시가 C-9 replay 근거 |
| ③ 장애 주입·진단 | A-8, B-10, D-2, D-3, D-4 | 시나리오, 서비스 맵, 스킬 선택, 그래프 순회, 조건식 값, 가설 보드, 탐색 | 실행기는 LLM 없이 **조건식(eval 금지 파서)** 으로 분기한다. 가설은 근거 이벤트 링크로 지지/반박된다 |
| ④ 승인·조치 | E-1, E-2, E-7 | 승인 카드, 조치 이력, 자동 승인 표시 | 승인은 **승인 해시**(조치·인자·대상·도구 체인)에 묶인다. modify 는 새 해시로만 실행 |
| ⑤ 복구 확인 | E-9 | 불변식 시계열, stable_for, 메트릭, 최종 진단 | 조치 성공 ≠ 복구. 불변식이 `stable_for` 동안 OK 를 유지해야 success |
| ⑥ 개선 루프 | F-5~F-8, G-8 | 단계별 결과 카드 | 실행 기록 → 개선 항목 → 최소 연산 → 사람 검토 → 재시험·판정 → 적용 |
| ⑦ KG | F-1, F-3 | 사건 중심 서브그래프 | 자원·절차·경험 3층 관계 |
| 타임라인 | 전체 | 모든 세션 이벤트 한 줄(카드 배지·단계 색), 클릭 시 data JSON, ⚠ = 비신뢰 필드 | 세션 이벤트 `{seq, ts, stage, card, type, title, data}` |

## 5. 알아 둘 점

- (V-5 대응, 2차 Phase 3) 업로드(frontmatter `imported_from`)·분기 초안(`- 분기 출처:`) 출처 스킬은 **등급과 무관하게** 실제 재시험
  통과 결과(`status=pass` + `result_hash`)가 있어야 승인된다 — 같은 런북을 다시 변환한 PATCH 버전도 재시험 없이 통과하지 않는다.
  활성화 전에는 D-2 선택을 미리 돌려 동률(AMBIGUOUS)·다른 스킬 선택·프로파일 불일치를 `warnings` 로 돌려준다
  (`viz.block_ambiguous: true` 면 AMBIGUOUS 일 때 활성화를 막는다, 기본은 경고만).
- 재시험 결과는 버전에 묶인다(`reviews/qualify/<skill>/<version>.json`, 스킬 내용 해시 포함). 편집·재변환으로 버전이 바뀌면 다시 재시험한다.
- policy-auto 에서 정책이 허용하지 않아 approve 로 강등된 조치는 기본적으로 시뮬레이터가 자동 승인한다(`viz-auto-approver`,
  ④ 이력에 "시뮬레이터 자동 승인" 표시). 정책이 허용한 조치는 "정책에 따라 자동 승인됨".
- D-4 탐색 조사는 결정적 규칙 **스텁**이다(조치 없이 사람에게 전달).
- 화면 스크립트 오류는 토스트와 `<html data-js-error>` 로 드러난다(개발용).

## 6. 화면이 쓰는 API (Phase 15 계약 + Phase 16 보완)

- 계약: `.cwm/docs/plans/26100701-yunjae-runbook-skill-pipeline/CONTEXT.md` "Phase 15 결과 — 시각화 백엔드 계약".
- Phase 16 보완(화면에 필요한 최소 추가):
  - `GET /viz/catalog` → `topology{services[{name,replicas}], calls[{from,to,weight,startup}]}` (서비스 맵)
  - `GET /viz/sessions/{id}/upload` → 마지막 업로드 결과 전체(원문 `original` 포함, 새로고침 복원용 — state 에는 원문이 없다). 없으면 404 `NO_UPLOAD`
  - `/viz/` 와 `/viz/static/*` 에 `Cache-Control: no-cache`
- 2차 Phase 3 추가(업로드 런북 진단 경로):
  - 단계 `draft`·`edit`·`qualify`(STAGES 에 convert 다음으로 추가, 카드 C-7·C-7·G-8). `catalog` 에 `profiles`, `qualify{repeats, block_ambiguous}`
  - `GET …/branches` → `/branches/{id}` 와 같은 분기 뷰 + `evidence{paragraph, quote}`(업로드 검토 항목의 원문 Diagnosis 인용) +
    `forbidden`(금지 조합 표) + `conversion` + `profile_fix{needed, current, proposed, reason}`; `GET …/branches/outputs`(자동완성)
  - `POST …/branches/validate {branches, verify}` → `{ok, issues, diff, check, changed}`(저장 없음)
  - `PUT …/branches`(= `POST …/edit`) `{branches[{anchor, condition?, cause?, params?, action?|null, next?}], verify?, author, reason}`
    → `{ok, changed, warnings, diff, saved, check, summary, conversion}`; 검증 오류 422 `{detail:{code, message, data, issues}}`, 이벤트 `edit.result`
  - `POST …/draft {drafter: pattern|llm|chain, author}` → `{drafter, changed, summary, sources, diff, saved, check, conversion}`, 이벤트 `draft.result`
  - `POST …/qualify {repeats?, ensure_profile=true, actor, wait}`(비동기 작업, `SESSION_BUSY` 규칙 같음) → 결과
    `{skill_id, version, status, ok, repeats, profile_change, forced_replay, replay_result, criteria[], verdict_hash,
    report{id, result_hash, summary, noise, method, controls}, cases[{case_id, kind target|off_target|normal, scenario, alert, inject,
    expected_cause, expected_action, cause, actions, state, outcome, verification, recovered, verdict, problems, …}], failures}`;
    이벤트 `qualify.profile`(C-5, 런북 profile 보정) → `qualify.plan` → `qualify.case`×N → `qualify.result`(모두 card G-8),
    단계 `qualify` done(통과) / failed(실패 사유). `GET …/qualify` = 저장된 재시험 기록 전체(RetestReport + 판정 + replay_result)
  - `review`: 면제를 고르지 않으면 현재 버전의 저장된 재시험 결과를 `replay_result` 로 자동 첨부 → 응답 `replay_result`, `replay_source`
    (`sandbox_qualify`|`waiver`|null), `forced_replay`(등급 무관 replay 사유)
  - `activate`: 기본 프로파일 **sandbox**, 응답 `warnings[{code AMBIGUOUS|NOT_SELECTED|PROFILE_NOT_APPLICABLE|DEFAULT_PROFILE, message, …}]`,
    `viz.block_ambiguous` 면 `error.code = AMBIGUOUS_ACTIVATION`
  - `investigate {profile?}`: D-2 선택 프로파일(생략 = 사건 라벨). 이벤트 `skill.selected.data.skill_source`, `run.summary.data`
    `{skill_id, skill_version, profile, skill_source}`, state `skill_source{source uploaded|selected, skill_id, version, profile, via D-2|override}`,
    `investigate_profile`. state 에 `draft`·`edit`·`qualify` 결과 추가
  - 앱 API `/qualify`(화면 밖): `GET/POST /qualify/{skill}/{ver}`, `GET …/cases`, `POST …/activate {reviewer, role, actor, profiles=["sandbox"],
    allow_default}`, `GET/POST /qualify/runbook/{id}/profile`
- 화면 호출 순서(시연 1회): `POST /viz/sessions` → `GET …/stream`(SSE) → `POST …/upload` → `…/register` → `…/convert` → (`…/review`, `…/activate`)
  → `…/inject {wait:false}` → `…/investigate {mode, wait:false}` → SSE `awaiting_approval` → `POST …/approval` → SSE `run.finished`/`run.summary`
  → `GET …/skill-graph?which=run`, `GET /viz/sim/{id}/metrics`, `GET …/kg?depth=`.
