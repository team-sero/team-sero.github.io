# sero-pm 시작하기 (팀원용)

sero-pm 은 S.E.R.O 팀의 작업 기록·팀 지식·스펙 주도 개발을 한곳에 모으는 프로젝트 관리 도구입니다.
각자 자기 PC 에서 화면을 띄우고, 기록은 git 으로 팀 저장소(`team-sero/sero-pm`)에 합쳐집니다.

## 누가 무엇을 하나

| 무엇 | 누가 | 어떻게 |
|---|---|---|
| **일지** (오늘 한 작업·판단 근거·남은 일) | 각자의 **Claude Code 또는 Codex** | team-sero 저장소에서 커밋·PR 을 만들면 에이전트가 오늘 일지에 항목을 덧붙임 |
| 실험 기록·팀 합의·리뷰 | 각자 (에이전트 또는 화면) | `pm exp` · `pm agree` · 화면의 "수정"·"리뷰" |
| **도메인 문서·플로우맵·raw 추출·영향도 분석·AI 리뷰** (API 사용) | **GitHub Actions** (팀 공용 키) | 저장소가 바뀌면 자동. 로컬에서는 돌리지 않음 — 화면의 "(Actions)" 버튼은 실행 요청만 |

API 키는 필요 없습니다. 사용량은 화면 **도구 → API 사용량** 에서 모두 볼 수 있습니다.

## 설치 (5분, 1회)

준비: git, [GitHub CLI](https://cli.github.com)(`gh auth login` 완료), Python 3.10+. Windows 는 WSL 에서 하세요.

```bash
git clone https://github.com/team-sero/sero-pm.git
cd sero-pm
bash tools/setup.sh        # Claude Code·Codex 중 설치된 쪽을 자동으로 연결 (강제: --claude / --codex)
.venv/bin/pm serve         # → http://127.0.0.1:8300/
```

`tools/setup.sh` 가 하는 일: 가상환경·의존성 → 일지 작성자 이름(git) → `pm.local.yaml` → 에이전트 연결.

- **Claude Code**: 스킬(pm-journal·pm-sync·pm-sdd)과 커밋 뒤 일지를 쓰라고 알려 주는 훅이 설치됩니다. 새 세션부터 적용.
- **Codex**: `~/.codex/AGENTS.md` 에 sero-pm 기록 규칙 블록이 들어갑니다(기존 내용은 그대로). 새 세션부터 적용.
  Codex 는 커밋 직후 자동 알림(훅)이 없어 규칙을 따라 스스로 씁니다 — 빠졌으면 "오늘 일지 써줘"라고 말하면 됩니다.

sero-agent 를 sero-pm 옆(`../sero-agent`)에 clone 해 두면 카드 목록·워크플로우 시각화·스킬 스냅샷까지 보입니다. 없어도 나머지는 동작합니다.

## 매일 쓰는 법

1. 평소처럼 team-sero 저장소에서 에이전트와 작업하고 커밋·PR 을 만든다 → 오늘 일지에 항목이 쌓인다(화면 **1 · 일지**).
2. 카드 구현을 시작할 때는 에이전트에게 "이 카드 스펙부터 잡자" → **4 · 스펙 주도 개발**(사전 영향도 → 스펙 확정 → PR 본문에 ADR).
3. PR 이 병합되면 몇 분 안에 Actions 가 raw·도메인 문서·플로우맵을 갱신한다(화면 **3 · 팀 지식**). 화면은 `git pull` 하면(자동 push 때 함께 당겨짐) 반영.
4. 문서에 틀린 곳이 보이면 그 문서에 **리뷰**(의견·승인·수정 요청)를 남긴다. ⚑ 검토 필요 표시는 근거가 약하거나 사람이 확인해야 하는 곳.

## 원칙

- 일지는 **팀 전체 공개**입니다. 키·토큰·개인정보는 쓰지 않습니다.
- 기록은 **덮어쓰지 않습니다** — 고치면 새 리비전이 쌓이고 이전 내용은 남습니다.
- 도메인 문서(knowledge)는 직접 고치지 않습니다 — 근거(raw)를 고치거나 리뷰를 남기면 다음 재구성에 반영됩니다.
- 근거 우선순위: 병합된 코드·GPT 리뷰(code) > 추출 스펙·결정 배경·합의(raw) > 도메인 문서(knowledge) > Notion(참고).

## 문제가 생기면

| 증상 | 확인 |
|---|---|
| 커밋했는데 일지가 안 생김 | Claude Code: 새 세션인지, `~/.claude/settings.json` 에 `pm hook post-bash` 가 있는지. Codex: `~/.codex/AGENTS.md` 에 sero-pm 블록이 있는지. 저장소 원격이 team-sero 인지 |
| 팀 저장소에 안 올라감 | `.cache/push.log` 마지막 줄. 충돌이면 `git pull --rebase` 후 다시 |
| 화면이 안 뜸 | `.venv/bin/pm serve` 출력, 포트 8300 사용 중인지 |

더 자세한 구조: DESIGN.md · 확인이 필요한 결정: REVIEW_CHECKLIST.md
