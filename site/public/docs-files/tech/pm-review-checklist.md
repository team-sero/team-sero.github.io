# 확인 필요 체크리스트 (sero-pm)

진행은 제안값으로 계속했다. 마지막에 한 번에 검토. 새 항목은 절 맨 아래에 추가하고 마지막 갱신 Phase 를 적는다.
결정된 항목은 지우지 않고 [x] + 결정 기록(raw/agreements) 위치를 단다.

## A. 인증·권한

- [ ] **A-1 Notion 루트 페이지 접근** — `3d25e807…` 는 다른 워크스페이스라 지금 연동(claude.ai Notion 커넥터, 1개 워크스페이스)에서 404.
  선택지(Phase 2 조사): ① 그 워크스페이스 소유자가 internal integration 을 만들고 PM 페이지만 Connections 에 추가 → 토큰을 sero-pm 에 두고
  Notion REST 로 직접 읽기(페이지·하위 페이지만 접근, MCP 불필요) ② 그 워크스페이스로 claude.ai 커넥터를 바꿔 인증 ③ Claude Code 에 Notion MCP 를 이름만 달리해 하나 더 추가(같은 주소라 커넥터와 겹칠 수 있어 실제 확인 필요).
  제안: ①. 필요한 것: 그 워크스페이스 소유자 권한(integration 생성은 소유자만). (Phase 1 → 2)
- [x] **A-2 원격 저장소 생성** — `team-sero/sero-pm`(비공개). 조직 기본 권한 read 라 구성원 전원 열람. (Phase 1 → 4)
- [ ] **A-3 자동 트리거** — 두 방식(Phase 2 정리):
  ① **기존 저장소를 건드리지 않음**: sero-pm 저장소의 Actions 가 매시 polling(`schedule`) — 시크릿 `ANTHROPIC_API_KEY`·`REPO_READ_TOKEN` 만 sero-pm 에.
  ② 즉시 트리거: 각 저장소에 `templates/notify-sero-pm.yml` **새 파일** 추가 + `SERO_PM_DISPATCH_TOKEN`. 기존 파일은 안 바뀌지만, 그 파일을 넣는 PR 이 ai-review 를 1회 부르고,
  PR 이 닫힐 때마다 작은 job 이 하나 돈다. 시크릿이 없으면 job 이 실패(빨간 표시)하지만 병합은 막지 않음.
  ③ 원격 없이 로컬: 내 PC 에서 `pm on-merge` 를 주기 실행(cron·systemd timer) — 결과는 내 로컬에만.
  제안: 원격 생성 전 ③, 생성 후 ①. (Phase 1 → 2)
  → 결정(2026-10-19): ① 매시 polling 적용 (Phase 4)
  → **변경(2026-10-19): 변경 단위** — sero-pm 은 repository_dispatch + 6시간 보충. 각 저장소 notify 설치는 C-4. (Phase 5)
- [ ] **A-5 Actions 시크릿 2개**(설명·만드는 법: docs/SECRETS.md) — 없으면 공개 저장소(order-api·payment-mock)만, LLM 없이(offline) 돈다. (Phase 4)
  - `REPO_READ_TOKEN`: fine-grained PAT, Resource owner team-sero, 저장소 4개, 권한 Contents·Pull requests·Issues = Read, 조직 Projects = Read(보드 상태)
    (댓글 게시를 켜려면 Issues·Pull requests = Read and write). 만든 뒤 `gh secret set REPO_READ_TOKEN -R team-sero/sero-pm`
  - `ANTHROPIC_API_KEY`: `gh secret set ANTHROPIC_API_KEY -R team-sero/sero-pm` (프롬프트에 붙여 넣기 — 파일·로그에 남기지 않음). 누구 키·예산으로 돌릴지 결정 필요.
- [ ] **A-6 Actions 분 사용량** — 무료 조직 비공개 저장소 월 2,000분(조직 공유, sero-agent ai-review 와 같이 씀).
  변경 단위로 바꿔 최근 활동 기준 월 약 300~500분 추정(매시였으면 720분+). (Phase 4 → 5)
- [ ] **A-7 SERO_PM_DISPATCH_TOKEN** — notify 를 설치한 저장소마다 시크릿(fine-grained PAT, team-sero/sero-pm Contents = Read and write). (Phase 5)
- [x] **A-4 전역 Claude Code 훅** — 설치됨(`~/.claude/settings.json`, 백업 있음). 원격 저장소와 무관, team-sero 저장소 파일을 바꾸지 않음(명령을 읽고 sero-pm 에만 씀). (Phase 1)

## B. 결정 (2026-10-19 사용자 결정 — 전부 raw/agreements 에 기록)

- [x] **B-1 형태: 로컬 웹앱 + git 마크다운** → 합의 "sero-pm 형태" (Phase 2)
- [x] **B-2 PR 없는 커밋** → (b) 구현: 직접 커밋 묶음을 raw-push 로 추출(합의 "PR 없이 올라온 커밋도 raw 로 추출"). (a) PR 경유 권장은 팀 확인용 **제안(proposed)** 으로 남김 → C-1. (Phase 2)
- [x] **B-3 knowledge 단위** → overview + 필요 시 하위 문서, 빠진 하위 문서는 retired (Phase 2)
- [x] **B-4 LLM** → `claude-sonnet-5-5`, effort medium (Phase 2)
- [x] **B-5 spec 리뷰** → 사람 승인 관문 없이 main 에 바로 반영(`spec_sync: direct`), 구성원 전원 열람, 검토는 사후 사람·AI 리뷰 (Phase 2)
- [x] **B-6 일지 공개** → 전체 공개 (Phase 2)
- [x] **B-7 리뷰 카테고리** → `review(리뷰·피드백)` 신설, PR #8 raw 4건 이동, 사람·AI 리뷰 기능 (Phase 2)
- [x] **B-8 실험 종류** → 7개 확정 (Phase 2)
- [x] **B-9 viz embed** → sero-agent 수정 없이 같은 출처 프록시(`/viz/`)로 브랜드 줄 숨김 (Phase 2)

## C. 팀 확인

- [ ] **C-2 영향도 댓글 게시** — 사전·사후 영향도를 팀 이슈·PR 에 댓글로 올릴지(`sdd.post_comments`). 지금은 sero-pm 에만 기록. 켜면 sero-pm-bot 대신 토큰 주인 이름으로 달림. (Phase 4)
- [x] **C-3 기존 카드 이슈 사전 영향도** → 착수 가능 카드만(선행 모두 구현 + Ready·In progress), 상태가 바뀔 때 다시. 7장 분석함. (Phase 4 → 5)
- [x] **C-4 notify 설치** → sero-agent 에만(사용자 결정 2026-10-19). PR team-sero/sero-agent#31 병합(2026-10-19). SERO_PM_DISPATCH_TOKEN 은 선택(없으면 6시간 확인). 브랜치는 카드 번호 없이 chore/sero-pm-notify. (Phase 5 → 6)
- [ ] **C-5 팀원 카드에 '선행 작업' 절** — A·B·D-1·E 등 49장은 선행 절이 없어 '선행 정보 없음'. 절이 있으면 착수 가능 판정이 정확해짐. (Phase 5)

- [ ] **C-1 PR 경유 권장** — 합의 기록 상태 proposed. sero-testbed 등 김재걸 담당 저장소 작업 방식이라 팀 회의에서 확인. (Phase 2)
- [ ] **C-6 월 예산 값** — `llm.monthly_budget_usd: 20` 은 제안값. 같은 키를 sero-agent 와 함께 쓰므로 키 전체 잔액과는 별개(sero-pm 사용분만 셈). (Phase 7)
- [ ] **C-7 sero-pm 전용 키** — 보류(사용자 결정 2026-10-19). (Phase 7)
- [ ] **C-8 실시간 테스트베드 승인 버튼** — 지금은 사람 판단(승인·거절)을 `.cache/testbed/decisions.json` 과 테스트 기록에만 남기고 **실행하지 않음**.
  sero-agent 테스트베드 경로에 '승인 후 실행' API 가 없고 MVP 도 제안 후 인계까지. 실제 실행(예: `pr.scale_out` → PR 만들기)까지 갈지는 D-3·E 담당과 합의 필요. (Phase 8)
- [ ] **C-9 장애 주입 권한** — 화면 서버(pm serve)가 docker 그룹 없이 떠 있으면 CPU 시나리오를 `sg docker -c` 로 감싸 돌림. 팀원 기계에서
  `sg` 가 비밀번호를 물으면(그룹 미가입) 주입이 실패하니 docker 그룹 가입 후 다시 로그인. 공용 테스트베드(재걸 서버)에는 이 화면에서 주입하지 않는 것을 전제. (Phase 8)
- [ ] **C-10 채점 정답 위치** — 화면이 sero-agent `eval/mvp/answers.yaml`(평가 전용, G-9 정답 저장소 합의 전 임시 위치)을 읽음. 정답 저장소가 정해지면 `testbed.answers` 경로만 바꾸면 됨. (Phase 8)
- [ ] **C-11 테스트베드 쪽 저장소 변경 신호** — 스펙 구현 기록(자동)은 sero-agent 변경엔 바로, sero-testbed·sero-order-api·sero-payment-mock 커밋엔 6시간 보충 실행으로만 반영(변경 신호 워크플로가 sero-agent 에만 설치 — C-4).
  즉시 반영하려면 세 저장소에 `templates/notify-sero-pm.yml` 설치(재걸 님 저장소 — 팀 확인 필요). 또 그 저장소들 커밋에는 카드 번호가 없어 '계획 모듈을 건드린 커밋'으로만 잇는다. (Phase 9)
- [ ] **C-12 결정 후보의 확정** — 일지의 '고민→정한 것→이유'를 스펙에 '결정 후보'로만 보여 준다. '확인 사항 결정' 칸으로 옮겨 확정하는 것은 사람(카드 담당). (Phase 9)
- [ ] **C-8 Codex 일지 자동화 수준** — Claude Code 는 커밋 뒤 훅이 일지 작성을 지시하지만, Codex 는 그런 훅이 없어 `~/.codex/AGENTS.md` 규칙을 스스로 따른다(빠질 수 있음). 빠지면 "오늘 일지 써줘". (Phase 8)
- [ ] **C-9 팀원 OS** — setup.sh·자동 push 는 macOS·Linux·WSL 기준. Windows 네이티브는 WSL 권장. (Phase 8)

## 일지 '계획 변경 흐름' (2026-11-19)
- [ ] 변경 유형·결정 주체·이유는 규칙(정규식)으로 뽑음 — 오분류는 seropm/flow.py KINDS·USER·REASON 에서 조정. 이유가 적힌 변경은 59건 중 9건(15%)뿐이라 대부분 '이유 미기록' + 같은 시점 작업의 결정을 참고로 접어 둠.
- [ ] 전역 스킬 ~/.claude/skills/pm-journal/SKILL.md 의 plan_changes 형식을 "대상 원래 → 바뀐 것 — 이유: …(결정 주체)" 로 구체화함(앞으로 쓰는 일지부터 적용).
- [ ] '초반 계획' 기준은 일지의 계획 변경 기록. 카드 스펙(사전 영향도)이 없는 카드(D-3 등)는 스펙 대비가 불가 — 카드별 타임라인은 다음 단계.
