# sero-pm 설계

## 1. 목표와 단계

- 지금: 조윤재 혼자 쓰는 로컬 도구. 일지·실험이 Claude Code 작업 흐름에서 자동으로 쌓이고, 팀 저장소 PR 이 지식 문서로 바뀐다.
- 다음: 팀원이 같은 저장소를 clone 해 각자 Claude Code 를 연결(`claude/install.sh`)하고 push 로 기록을 합친다.
- 그다음: 안정화되면 knowledge 를 SSOT 로 삼아 스펙 주도 개발 — 이슈 → 영향도 분석(raw·knowledge) → 스펙 확정 → 구현 → PR → raw → knowledge.

## 2. 근거 우선순위

`code`(병합·GPT 리뷰된 현재 동작) > `raw`(추출 스펙·결정 배경·합의 이력) > `knowledge`(재구성 요약) > Notion(참고).
knowledge 가 raw 와 어긋나면 knowledge 를 고치지 않고 ingest 를 다시 돌린다. raw 를 고칠 때는 새 리비전으로만.

## 3. 저장 방식 — 덮어쓰지 않는 기록

```
<기록>/revs/0001.20261017T083511Z.sero-pm.md    frontmatter(메타) + "## 제목 <!-- key -->" 절
<기록>/revs/0002.20261017T090102Z.조윤재.md  수정 = 새 파일
<기록>/files/<sha8>-<이름>                         첨부 — 목록에서 빼도 파일은 남음
```

- 파일 이름에 시각·작성자를 넣어 두 사람이 같은 기록을 동시에 고쳐도 git 병합 충돌 없이 둘 다 남는다(화면에 '동시 수정 감지').
- `autocommit: true` 면 쓰기마다 이 저장소에 git 커밋 — 리비전 + git 이력 이중.
- code 계층만 예외(GitHub 거울이라 덮어씀).

## 4. 일지 자동 작성

```
Claude Code ── Bash: git commit / gh pr create ──▶ PostToolUse 훅(pm hook post-bash)
     ▲                                                 │ team-sero 저장소·sero-pm 에서만, 문자열·heredoc 속 글자는 무시
     └──── additionalContext "[sero-pm] … 일지를 작성하세요" ◀┘
Claude ── pm-journal 스킬 ──▶ pm journal add (JSON) ──▶ journal/YYYY/MM/<id>/revs/0001…md (+ 스킬·KG 스냅샷 링크)
git push ──▶ 훅이 그 세션 최근 일지에 push 기록(새 리비전, LLM 호출 없음)
```

일지를 쓰는 주체가 그 작업을 한 Claude 세션이라 "왜 그렇게 했는지·결과가 왜 그렇게 나왔는지"를 따로 묻지 않고 쓸 수 있다.
별도 LLM 호출이 없어 비용이 들지 않는다.

## 5. PR → raw → knowledge

| 단계 | 입력 | 출력 | 비고 |
|---|---|---|---|
| sync | gh CLI | `code/<repo>/prs/<n>.json`, `repo.json`(최근 커밋 30) | 무료 |
| extract(PR) | PR 제목·본문·리뷰·댓글·줄 댓글·diff·변경 파일 전체 + 기존 모듈 스펙 | `raw/<repo>/prs/<n>`, `raw/<repo>/specs/<모듈>` 새 리비전 | Claude 구조화 출력. 모듈 후보는 변경 경로에서 결정적으로(enum) |
| extract(push) | 마지막 추출 이후 PR 없이 기본 브랜치에 올라온 커밋 메시지·패치·변경 파일 전체 | `raw/<repo>/pushes/<첫7>-<끝7>` + 스펙 | 병합 PR 에 속한 커밋은 제외. 진행 위치 `code/<repo>/push_state.json` |
| ingest | 카테고리의 raw 전부(스펙·PR·직접 커밋·합의) | `knowledge/<카테고리>/overview` + 필요 시 하위 문서 + log.md·index.md | 식별자 원문 그대로, 플로우 노드 15개 이하, 빠진 하위 문서는 retired |
| AI 리뷰 | 문서 + 근거 raw(+ code PR) | 문서의 `reviews/` 에 덧붙임 | on-merge 에서 새 문서마다 자동(`review.auto_ai`) |
| lint | knowledge·raw | `knowledge/lint.json` | 결정적 — 식별자 불일치·끊긴 참조·오래됨·플로우 끝점·리뷰 수정 요청 |

- 입력이 `llm.max_input_chars` 를 넘으면 잘라 넣지 않고 "입력 초과 — 사람 확인 필요"로 남긴다.
- 변경 파일 전체는 상한 안에서만 넣고, 넘치는 파일은 빼고 입력 범위 절에 적는다(diff 만으로 넘치면 사람 확인).
- 모델 `claude-sonnet-5-5`, effort medium(2026-10-19 결정, 1차는 opus-5-5 high), adaptive thinking, 서버 측 거절 폴백(`fallbacks: "default"`).
- 실측(2026-10-17, opus-5-5 high, sero-agent#8): extract 입력 25k / 출력 5.6k 토큰 53초, ingest(raw 4건) 38초.
- 반영: `spec_sync: direct`(기본) — Actions 가 main 에 바로 push, 구성원 전원 열람. `pr` 이면 `[spec sync]` PR.

## 5-1. 리뷰 (사람·AI)

LY 의 spec PR 리뷰는 LLM 추출이 맞는지 보는 **품질 관문**이다. 우리는 공유가 목적이라 관문으로 막지 않고, 반영한 뒤 누구나 리뷰한다.

```
<기록>/reviews/<시각>.<순번>.<작성자>.<hex>.md   frontmatter: author · reviewer_type(human|ai) · model · verdict · rev
```
- verdict: comment · approve · request_changes. 리뷰는 덧붙이기만(기록 리비전이 늘지 않음).
- 리뷰 상태(현재 리비전 기준): 리뷰 전 · 승인 · 수정 요청 · 오래됨(이전 리비전에만 판정). 수정 요청은 lint 에 뜬다.
- GitHub GPT 리뷰 = code 계층 피드백(PR 화면), sero-pm 리뷰 = raw·knowledge·일지 피드백. 둘 다 '리뷰·피드백(review)' 카테고리로 묶어 본다.

## 5-2. 검토 플래그 (근거 부실·확인 필요 표시)

| 플래그 | 심각도 | 어디서 |
|---|---|---|
| 식별자 근거 없음 | 높음 | 추출 때 결정적: LLM 이 뽑은 식별자가 입력(PR·diff·파일·당시 스펙)에 글자 그대로 없음 |
| 근거 약함·추정 | 높음 | 추출기 자기 신고(`uncertain`): 코드만 보고 추정한 결정, 이름만 보고 짐작한 역할 |
| 리뷰 수정 요청 · lint | 높음 | 읽을 때 계산 |
| LLM 추출 안 됨 | 높음 | offline·입력 초과 |
| 사람 확인 질문 | 중간 | raw `open_questions` · knowledge `questions` 항목마다 |
| 미합의 · 미합의 근거 사용 | 중간 | proposed 합의, 그것을 근거로 쓴 knowledge |
| 근거 raw 에 플래그 | 중간 | 높음 플래그가 남은 raw 를 쓰는 스펙·knowledge 로 전파 |
| 입력 일부 생략 · 리뷰 없는 직접 커밋 | 중간·낮음 | 입력 상한으로 뺀 파일, PR 없는 커밋 |

- knowledge 본문에서는 플래그 달린 raw 를 쓴 문장 끝에 `(⚠확인 필요)` 를 붙이게 하고 화면에서 강조한다(다음 ingest 부터).
- 현재 리비전에 **승인 리뷰**가 있으면 '검토됨' — 플래그 기록은 남고 전파도 멈춘다.
- 예전 추출은 `pm flags backfill` 로 입력을 gh 로 다시 모아 확인(LLM 없음). 결과는 `<기록>/checks/` 에 덧붙여 리비전·갱신 시각을 바꾸지 않는다.

## 5-3. 트리거 — 변경 단위 (2026-10-19 갱신)

| 무엇 | 트리거 | 상태 |
|---|---|---|
| 일지 작성 · push 기록 · 스킬/KG 스냅샷 | Claude Code PostToolUse 훅(team-sero 저장소·sero-pm 의 commit/push/PR) | 자동 |
| 로컬 기록 → 팀 저장소 | `autopush: true` — 쓰기마다 커밋 후 백그라운드 pull --rebase + push | 자동 |
| code → raw → knowledge → 색인 → AI 리뷰 → lint → SDD scan | sero-pm Actions `sero-pm on change`: **repository_dispatch(repo-changed)** + 6시간 보충 확인 + 수동 | dispatch 는 각 저장소에 notify 설치 후 |
| 변경 신호 | 각 저장소 `.github/workflows/notify-sero-pm.yml`(새 파일, `templates/`): main push · PR 열림/갱신/닫힘 · 이슈 열림/수정/닫힘 | 설치 전(`tools/install_notify.sh <repo>` 가 PR 을 엶) |
| 보드(카드 상태) 변화 | 보드 이벤트는 저장소 이벤트가 아니라 Actions 로 못 받음 → 6시간 확인에서 GraphQL 로 상태 비교 | 자동(Projects 읽기 권한 필요) |

- 연달아 온 신호는 workflow concurrency 로 묶인다: 실행 중 1개 + 대기 1개, 새 신호가 대기를 대체 → 커밋 10개가 몰려도 실행 2번.
- 첫 단계 `tools/poll_check.py` 가 상태(HEAD·열린 PR head·병합·이슈·보드)를 비교해 바뀐 게 없으면 설치 없이 끝난다.
- 비용(최근 7일 활동: main 커밋 21·PR 6·이슈 23 기준 추정): 매시 방식 월 약 720분+ → 변경 단위 월 약 300~500분
  (sero-pm 실행 + 비공개 저장소 notify job 최소 1분씩 + 6시간 보충 120분). 활동이 많아지면 늘어난다.

## 5-3-1. 기존 카드의 사전 영향도 — 착수 가능한 카드만

전체 스펙이 정해지지 않은 카드를 전부 분석하면 근거 없는 추론이 늘고 비용만 든다(`seropm/cards.py`).

| 판정 | 조건 |
|---|---|
| 구현됨 | 보드 Done·In review / 작업 체크박스 전부 [x] / **카드 번호로 시작하는** PR 제목·브랜치·직접 커밋 메시지가 병합됨(본문의 예시 언급은 제외) |
| 착수 가능 | 자신은 구현 전 + 보드 Ready·In progress + 선행 카드 모두 구현(선행 절이 없으면 '선행 정보 없음' 표시) |
| 선행 일부 / 선행 미완료 / 백로그 | 분석 안 함 — 막힌 선행 카드를 화면에 표시 |

- 분석 입력에 "현재 구현 상태"(선행 카드별 구현 여부·근거 raw)를 붙이고, 미구현 선행에 기대는 부분은 추측 대신 확인 필요로 남기게 한다.
- 카드 상태·작업 진행·선행 상태가 같으면 다시 분석하지 않는다(`card_sig`). 선행이 구현되어 착수 가능해지면 그때 분석.
- 2026-10-19 판정: 착수 가능 7(A-1·A-2·A-3·A-4·B-0·B-2·C-6), 선행 미완료 21, 백로그 43.

## 5-4. SSOT 기반 스펙 주도 개발 (LY LLM Wiki 개발 플로우)

```
이슈 등록 ──▶ ① 사전 영향도 ─────────▶ ② 스펙 확정 ──▶ 구현 ──▶ PR(본문에 ADR 만) ──▶ ③ 사후 영향도 ──▶ 병합 ──▶ raw(ADR 편입) ──▶ 다음 개발의 SSOT
            검색 색인 → raw 원문·합의     specs/<repo>/…         pm spec adr          바뀐 계약 → 소비 모듈     extract
            raw/impact/<repo>/issue-n     draft→confirmed                             raw/impact/<repo>/pr-n    spec → implemented
```

| 구성 | 파일 | 내용 |
|---|---|---|
| 검색 색인(semantic-analysis) | `knowledge/semantic-index.json`, `seropm/semindex.py` | raw 스펙마다 별칭·검색 의도·provides/consumes 계약(api·event·table·config·cli·file·metric·alert·function). 같은 이름 계약으로 제공자↔소비자 연결. 스펙 리비전이 그대로면 재사용(LLM 안 부름) |
| ① 사전 영향도 | `sdd.impact_pre`, 기존 카드는 `cards.analyze` | 이슈 + 색인 검색 상위 raw 원문 + 같은 카테고리 합의 + 근거 플래그 → 직접 수정 대상·영향 분석·충돌/리스크(코드-스펙 갭·정책 충돌·데이터 급증·계약 변경·미합의)·확인 필요 체크리스트 |
| ② 스펙 · ADR | `sdd.spec_new`, `sdd.adr` | 스펙 = 목표·범위·제외 범위·계약 변경·경계 조건·확인 사항 결정·보존할 구현 맥락·검증 계획. PR 에는 코드로 확인할 수 없는 것(범위·제외·경계·보존 맥락·결정)만 ADR 로 |
| ADR → raw | `pipeline._pr_unit` | PR 본문 `## Additional Context` 를 raw 'ADR' 절에 원문 그대로, 추출 프롬프트에서 결정 배경 1순위 근거. 표식의 스펙은 implemented |
| ③ 사후 영향도 | `sdd.impact_post` | 결정적: 바뀐 파일 → 모듈 스펙, diff 의 바뀐 줄에 나온 계약 이름 → 색인의 소비자. LLM: 영향 후보(변경 경로·입출력 계약·제공/소비)·모듈 표(관계·직접/간접·확인 포인트)·공통 헬퍼·스펙 문서 불일치·리뷰어 확인. 같은 head 는 다시 안 함 |
| 플래그 | `flags.py` | 사전: 확인 필요(미체크)·리스크, 스펙: 미확정·미결정, 사후: 스펙 문서 불일치(높음)·리뷰어 확인 |

## 6. 생성·개선 지식(2-3)

스냅샷 = 작업 공간 `data/knowledge/skills/*/*/skill.yaml` + status.json 에서 결정적으로 뽑은 관계
(DERIVED_FROM 런북 · HANDLES 알럿 · GUARDS 불변식 · USES_TOOL 도구 · PROPOSES_ACTION 조치) + 선택적으로 KG
(`sero kg rebuild --db .cache/kg-<ws>.db` — 작업 공간 DB 는 건드리지 않음). 두 스냅샷의 노드·엣지 추가/제거/속성 변경과
**스킬 버전 교체**(같은 스킬 ID 의 다른 버전)를 보여 준다. 일지 작성 때 자동으로 찍어 일지에 잇는다(바뀐 게 없으면 저장 안 함).

## 7. 실험·개발 기록 종류 (2-1 + 제안)

요청: 테스트·조사·복구. 구현하면서 반복 확인할 것으로 넷을 더 넣었다(pm.yaml `experiments.kinds` 에서 더하고 뺄 수 있음).

| 종류 | 왜 넣었나 (이 프로젝트에서 실제로 반복된 것) |
|---|---|
| 트러블슈팅 | 복구(환경 되살리기)와 달리 "오류 → 시도 → 해결 → 이유". 예: 최신 모델 강제 tool_choice 400, K8s 403/ArgoCD 401 |
| 환경 점검 | kind 클러스터 `sero`·포트(8000/8100)·토큰 만료·docker 그룹 재로그인 같은 상태를 매번 다시 확인함 |
| 지표 비교 | 테스트 수(814→990), 시나리오 정답률, LLM 토큰·비용을 버전 사이에 비교 — 개선 루프(F-8) 판정 근거 |
| 외부 계약 변경 | 재걸 테스트베드 규격 v1(웹훅·MCP 도구 5개·호출 규칙)처럼 다른 담당 규격이 바뀌면 우리 코드 영향을 추적 |

## 8. 화면

바닐라 JS(빌드 없음, ES2019), cytoscape + dagre 벤더링(오프라인). 색·글꼴·버튼 토큰은 sero viz 와 같다.
viz 는 sero-pm 서버의 `/viz/` 프록시(선택은 쿠키 `pm_viz`, SSE 그대로 전달)로 같은 출처 iframe 에 넣고, viz 자체 브랜드 줄만 숨긴다 —
sero-agent 코드는 바꾸지 않는다. 마크다운은 서버에서 markdown-it(html=False)로 렌더하고, 본문의 `files/…` 경로는 첨부로 이어진다.
