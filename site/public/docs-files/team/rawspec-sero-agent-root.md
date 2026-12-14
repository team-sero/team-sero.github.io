
## 현재 스펙 <!-- spec -->

# 루트 문서

## README.md
- S.E.R.O 개요와 문서 링크 모음. 링크 대상은 `docs/PROJECT_SPEC.md`, `SERO_Kanban_71_Cards.md`, `docs/cards/README.md`, `docs/AI_REVIEW_SETUP.md`, `docs/repositories.json`, `docs/runbooks/order-api-pod-restarting-v2.md`, `docs/reviews/order-api-pod-restarting-v2-validation.md`.
- 런북 v2 링크는 온콜 조회·판단·승인 후 조치 절차 안내다. 검증 요약 링크는 실행 확인 범위·보완 내역·미검증 항목 안내다.
- 요구사항 문서는 구현 완료를 뜻하지 않는다. 진행 상태는 GitHub Project에서 본다.
- 카드 갱신: `python3 tools/sync_kanban.py`. 로컬 검증: `python3 -m unittest discover -s tests -v`.
- 협업 안내: 작업 브랜치에 카드 번호를 넣고 PR에 관련 이슈를 적는다. 첫 Ready PR은 AI가 자동 리뷰한다. 이후에는 `ai-review` 라벨로 한 번씩 재요청한다. 구현 요약은 Conversation에, 수정안은 코드 줄 댓글에 표시한다. AI는 코드를 직접 수정하지 않는다. 적용 대상은 sero-agent만이다.

## SERO_Kanban_71_Cards.md
- B-0 포함 71개 카드 본문을 한 파일로 모은 스냅샷(2026-10-12). 영역별 카드 수: A 8, B 13, C 10, D 9, E 13, F 8, G 10.
- `docs/cards/` 카드별 파일과 같은 내용이다. `tools/sync_kanban.py`로 함께 갱신한다.

## AGENTS.md
- 작업 전 README.md, `docs/PROJECT_SPEC.md`, `docs/repositories.json`, 관련 `docs/cards/<번호>.md`를 읽는다.
- 요구사항과 구현 상태를 구분한다. 미합의 항목을 임의로 확정하지 않는다.
- PR에 관련 카드, 구현 범위, 검증, 남은 작업을 적는다.
- 조사 Agent는 조회 권한만 갖고, 조치 자격 증명은 분리된 실행기에서만 쓴다.
- 리뷰 자동화는 PR 코드를 데이터로만 읽고 실행하지 않는다. API 키를 기록하지 않는다.
- 생성된 카드 문서를 개별 수정하지 않는다.

## .gitignore
- `__pycache__/`, `*.py[cod]`, `.env`, `.env.*`(`!.env.example` 제외), `.venv/`, `output/`.

## 변경 이력 <!-- changelog -->

- 2026-10-22 · [PR #33](https://github.com/team-sero/sero-agent/pull/33) `8ed3e4c10d55` — README.md 문서 링크 목록에 주문 API 재시작 대응 런북 v2와 런북 v2 검증 요약 링크 2개 추가. (결정 배경: `raw/sero-agent/prs/33`)
- 2026-10-12 · [PR #7](https://github.com/team-sero/sero-agent/pull/7) `db1e0aa1701e` — README.md에 협업 안내 문단을 추가했다. (결정 배경: `raw/sero-agent/prs/7`)
- 2026-10-12 · [PR #3](https://github.com/team-sero/sero-agent/pull/3) `9d456d801ba9` — README.md, AGENTS.md, .gitignore, SERO_Kanban_71_Cards.md 신규. 71개 카드 전체 본문 문서와 작업 지침을 둔다. (결정 배경: `raw/sero-agent/prs/3`)
