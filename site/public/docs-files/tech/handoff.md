# 인계 문서 — sero-agent (2026-11-19, 조윤재 → 김재걸·다음 세션)

새 에이전트·세션은 이 문서 하나만 읽고 시작한다. 자세한 근거는 각 절의 링크.

## 1. 지금 상태 한 줄

콘솔 목업 플랜(W1~W10)은 끝났고 main 에 들어갔다. 공용 서버 실측 v1.2 결함 11건 중 5건(표시·기록)은 PR #102 로 고쳤고, 나머지 6건은 이 문서 4절대로 이어받는다.

| 항목 | 값 |
|---|---|
| main | `c9177c6` (#79~#102 병합) |
| 엔진 | LangGraph(`sero/graph/workflow.py`), uvicorn 단일 워커 |
| 실행기 | `scripts/gitops_sync.py run` 별도 프로세스. 기본 `--mode direct`(kubectl scale + 주석 + `history.jsonl`), `--mode gitops` 는 로컬 GitOps PR 방식 |
| 시험 | `ruff check sero tests scripts` + `pytest tests` — 약 2,983건, 로컬 17분, CI 13~16분 |
| LLM | 로컬 E2E 는 claude-cli(sonnet, 구독). 공용 서버는 Anthropic 키 |

## 2. 지금까지 한 일 (플랜 26111501 콘솔 목업)

| 단계 | PR | 내용 | devlog |
|---|---|---|---|
| W1~W6 | #79~#94 | 콘솔 화면 목업대로, 대화·재조사 | `docs/devlog/console-w*.md` |
| W7a | #95 | 플레이북 | `console-w7a-playbook.md` |
| W7b | #96 | 지식 그래프(KG) | `console-w7b-kg.md` |
| W7c | #97 | 런북 업로드(재생 검증 필수) | `console-w7c-runbook.md` |
| W8a | #98 | 회고(초안·검토·게시) | `console-w8a-retro.md` |
| W8b | #99 | 에이전트 관리(자율 단계 수동·제안·조건부) | `console-w8b-agents.md` |
| W9 | #100 | 로컬 k3d 실 E2E (INC-20261119-001, CPU 2→4 성공) | `console-w9-e2e.md` |
| W10 | #101 | 실행기 직접 수정 모드 + 이력(이벤트·주석·로컬 기록) | `console-w10-executor-direct.md` |
| W11 PR-1 | #102 | 실측 결함 4·6·8·9·10 | `console-w11-shared-fixes.md` |

W10 동작 요약: 승인 때 대수와 지금 대수가 다르거나, 늘리는 조치가 아니거나, HPA 가 관리하면 실행하지 않고 `target_changed`(재승인)·`hpa_managed`(실패)로 보고한다. 순서는 진행 중 주석 → scale → 완료 주석 → `rollout status`.

## 3. 결정 대기 (사용자·팀)

전체 목록은 `docs/REVIEW_CHECKLIST.md`(B절 사용자, C절 팀원별). 지금 막히는 것:

- MTTR 기준: 알럿 해제(7분 10초) vs 복구 판정 완료(8분 19초)
- 에이전트 사전 확인식 5개 목록, 핵심 서비스 범위, 고위험 승인 일정, 2인 승인 실제 인증, 자율 단계 기준, 예산 90% 알림, 회고 토큰을 대화 예산에 넣을지
- 직접 모드에서 git 매니페스트와 클러스터 대수 어긋남(drift) 처리 — **재걸**
- HPA 가 있는 Deployment 처리(지금은 거부) — **재걸**
- #102 로 생긴 값: progress 새 값 `escalated`, 화면 제목은 원래 알럿 이름이지만 API `alert` 는 정규 이름 유지, `escalation.reason` 코드 값 — **재걸 show.py 확인**

## 4. 남은 작업 — 공용 서버 실측 v1.2 결함 (W11 PR-2~4)

근거: 재걸 「공용 서버 실측 결과 v1.2」(실행 #1~#43). **이 문서는 평가 정답이다. 내용(장애·원인·수치)을 프롬프트·지식 문서·카탈로그에 넣지 않는다.** 일반 조사 능력·결함만 고친다.

재현 스크립트: `docs/handoff/w11-repro/repro_flow.py`(4·6·7·8·9·10), `repro_recipe.py`(1·2·3·11). 실행: `PYTHONPATH=. .venv/bin/python docs/handoff/w11-repro/<파일>` (가짜 테스트베드·가짜 LLM, 네트워크 없음).

위치는 main `ce703f2` 기준(대부분 그대로).

| # | 결함 | 위치 | 고칠 방향 | 담당 |
|---|---|---|---|---|
| 11 | 안정 구간이 짧으면 첫 조회(최근 10분 재시작)가 조회 하한에 막혀 `cause_unknown` | `catalog/recipes.yaml:14-15`, `sero/testbed/recipes.py:~367`(순간 질의는 구간 안 줄임), `workflow.py:1394`(clamp 는 에이전트 경로만), `sk.pod-restart/skill.yaml:51` | 레시피 순간 질의 `[Nm]` 를 `min(N, now − run_started_at)` 로 줄이고 `window_clamped` 표시 | sero-agent |
| 2 | 조회 구간 앞쪽에 남은 지워진 파드를 새 파드로 봄 | `catalog/recipes.yaml:50`, `sero/testbed/recipes.py:271`, `sero/graph/rules.py:66` compact | 일찍 끊긴 시계열에 `ended_early`, memory_trend 는 알럿 시점 파드 집합으로 거름 | sero-agent |
| 5 | 원인 확정·승인 대기인데 알럿 해제로 사건 종결 | `workflow.py:559-571`, `approval.py:100` | 원인이 남는 종류는 유예 기간 동안 제안 유지 또는 '원인 잔존'으로 닫고 재확인 예약 — **동작 변경, 결정 필요** | sero-agent + 재걸(재시작 1번씩 재발이면 알럿이 안 뜨는 규칙) |
| 7 | `notify.oncall` 승인해도 실행기가 건너뛰어 사건이 executing 에서 멈춤 | `approval.py:141-150`, `sero/gitops/executor.py:83-84,110-111`, `sero/gitops/direct.py` SUPPORTED | 서버가 notify.* 를 직접 기록·발송하거나, 그 전엔 승인 카드에 '실행기 미지원' 표시 + 멈춘 executing 정리 | sero-agent |
| 3 | 증설안이 수요와 무관하게 늘 2→4 | `sk.resource-usage/skill.yaml:37-38,150-151`, `catalog/recipes.yaml:88`, `sero/graph/arg_bounds.py:46` | 사용률 ≥0.95 이면 '포화 — 필요량 미확인(하한)' 표시, 복구 확인 실패 때 추가 증설 경로 — **결정 필요** | sero-agent |
| 1 | 주문 피크(OOM)에서 요청 수를 안 봄 | `sero/graph/prompts.py:54,59`("요청량 조회 불가", count_over_time 금지), `catalog/datasources.yaml:23`(반대로 권장 — 서로 어긋남), `catalog/recipes.yaml:171` | 요청 로그 줄 수(Loki) 일반 조회 절차 + 지침 정리 | **재걸 먼저**: 서버 MCP 에 `prom.request_rate` 추가, metric LogQL 허용 여부·요청 로그 형식 확인 → 그 뒤 sero-agent |

권장 순서: 11·2(조회 창, 재생 회귀 필수) → 7·5(흐름) → 3·1(용량, 재걸 확인 뒤).

## 5. 실행·시연 방법

- 시험: `cd <worktree> && PYTHONPATH=$PWD .venv/bin/python -m pytest -q tests` — passed + skipped 가 `--collect-only` 수와 같은지, 결과 파일이 마지막 코드 수정보다 늦은지 확인
- 실행기: `python scripts/gitops_sync.py run [--mode direct|gitops]` — 서버와 같은 `sero.yaml` 을 읽는다(`load_config()`), 설정 오류면 rc 1
- 로컬 E2E 절차: `docs/devlog/console-w9-e2e.md`(k3d `k3d-sero`, gitops-local)

## 6. 지켜야 할 것

- 비밀값(API 키·웹훅 URL·토큰)을 파일·PR·로그·devlog·일지·시험에 쓰지 않는다. 코드는 `.env` 를 자동으로 읽지 않는다.
- 시험에서 실제 LLM·Discord·kubectl 호출 금지. API 서버는 kubectl·subprocess 를 부르지 않는다.
- 수정 금지: `sero/testbed/fake.py`, `tools/ai_review.py`, `tools/sync_kanban.py`, `sero/executor/`, `docs/cards/*`, SERO_Kanban.
- team-sero/sero-testbed 는 합의 전 push·PR·병합 금지.
- PR 은 40파일 미만. bare `git stash` 금지. uvicorn 단일 워커.
- 결정은 `docs/REVIEW_CHECKLIST.md` 에 누적.

## 7. 정리 상태

- 윤재 PC 의 작업 폴더·시연 서버·로컬 gitops-local(replicas 2 로 되돌림)은 2026-11-19 정리 완료
