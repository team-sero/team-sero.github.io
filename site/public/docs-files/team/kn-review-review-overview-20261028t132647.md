
## body <!-- body -->

전반적으로 근거와 잘 맞는다. 식별자·수치·미합의 표기도 대체로 정확하다. 확정처럼 쓴 곳은 없다. 다만 흐름 요약에서 근거에 없는 세부가 일부 섞여 있고, 정책 면에서 빠진 부분이 소수 있다.

- **[근거 없음]** 흐름 3번 "그 SHA 의 team-sero/sero-agent 를 checkout 한다" 및 표 '워크플로' 행 — 필요하면 checkout 토큰 정책(REPO_CONTEXT_TOKEN 우선)을 한 줄 추가한다. 오류는 아니고 보완 사항이다. _(근거: workflows spec 은 checkout 토큰을 secrets.REPO_CONTEXT_TOKEN || github.token, persist-credentials: false 로 적었다. 문서의 토큰 행은 Project 조회 토큰만 다루며 checkout 토큰은 언급이 없다.)_
- **[근거 없음]** 흐름 8번 "리뷰 방식은 COMMENT 만 쓴다" / 규칙 표 '타임아웃 15분 (최신 main 조회는 30초)' — 조치 불필요. _(근거: COMMENT 만 쓴다는 근거는 PR #7 raw 에 있고, 15분·30초는 workflows spec 에 있다. 둘 다 근거와 일치한다.)_
- **[누락]** 흐름·규칙 절 (라벨 소비 정책) — 재리뷰 정책의 핵심이므로 '라벨은 소비되는 요청이며 실패 후에도 자동 재시도 없이 라벨로만 재시도'를 한 줄 넣는다. _(근거: PR #7 raw: 라벨은 요청 접수 시 제거하고 재요청하려면 다시 추가한다. 최초 실행도 API 호출 전 상태 댓글(running)을 남기고, 실패해도 라벨로만 재시도한다. 문서에는 이 정책이 없다.)_
- **[플로우]** flow edges: pr→ci, pr→notify, notify→pm 및 본문 표 — 우선순위 낮음. 필요하면 push/issues 트리거 노드를 추가한다. _(근거: notify-sero-pm.yml 은 push(main)·pull_request·issues 에서 트리거된다. 플로우맵에는 pr 만 있고 push, issues 와 sero-pm 이 이어받는 갱신이 없다.)_
- **[기타]** 미합의 절 '카드 안내 댓글' 항목 vs 마지막 raw 모순 항목 — 근거 정리 필요: AI_REVIEW_SETUP.md 와 tools spec 의 카드 안내 서술을 raw 에서 정리한다. _(근거: AI_REVIEW_SETUP.md 와 tools spec 이 서로 어긋난다(raw 모순). 문서는 이를 알리고 '댓글은 게시하지 않는 쪽을 따랐다'고 적었다. PR #8 raw 에도 run() 에서 제거됐다고 되어 있어 결론은 타당하다.)_
