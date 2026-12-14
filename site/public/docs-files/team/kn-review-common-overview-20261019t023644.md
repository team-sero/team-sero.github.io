
## body <!-- body -->

본문은 근거와 대체로 일치하고 미합의 항목도 proposed로 구분했다. 일부 핵심 사실(요청 모드 판정, 플로우맵 흐름)이 빠졌거나 단순화돼 있다. 근거 사이 모순도 있어 정리가 필요하다.

- **[누락]** body 규칙·한도 / 흐름 5 — 라벨 요청은 이벤트 종류와 무관하게 manual이 된다는 규칙을 넣는다. 미합의 절의 '자동 리뷰 누락' 설명도 라벨이 있으면 이어진다는 점을 구분해 쓴다. _(근거: specs/tools: request_mode는 PR에 ai-review 라벨이 붙어 있으면 이벤트 종류와 무관하게 manual. specs/tests: 대기 이벤트가 synchronize·edited·reopened로 대체돼도 붙어 있는 라벨이 요청을 이어간다.)_
- **[플로우]** meta flow: mode→state, wf→src — 큰 방향은 맞다. 요청 대상이 아닐 때 OpenAI를 호출하지 않고 종료하는 분기(None)를 flow에 명시하면 좋다. 필수는 아니다. _(근거: specs/tools: 처리 순서는 PR 조회 → 댓글 조회 → request_mode 판정 → 리뷰. 상태 댓글(running)은 판정 뒤 호출 전에 기록한다. 라벨 소비는 manual일 때 호출 전에 한다. 반면 flow는 openai→script→review로 이어진다.)_
- **[기타]** body 미합의 — 테스트 개수 / 카드 안내 댓글 — 카드 안내 댓글은 PR #8에서 호출이 제거되어 코드와 문서가 이미 일치한다. 남은 것은 함수 자체의 잔존 여부다. '불명확'보다 '호출은 제거됨, 함수 정의만 남음'으로 정리하는 편이 정확하다. 근거 정리 필요. _(근거: PR #3은 14개, PR #7은 40개로 적었다. specs/tools changelog PR #8은 run()에서 card_guidance/issue_cards 호출을 제거했다고 적는다. specs/tools 본문은 run()이 호출하지 않는다고 적는다. specs/docs는 문서가 댓글 미게시를 말한다고 한다.)_
- **[기타]** body 미합의 — 이전 방식 / 흐름 1 — 흐름 1의 트리거 이벤트 목록(opened, synchronize, reopened, ready_for_review, edited, labeled)을 한 줄 적어 두면 request_mode 규칙과 이어진다. _(근거: specs/github__workflows와 prs/7: labeled 트리거가 있다. specs/tools: run()이 처리하는 action 목록에 labeled, edited, synchronize, reopened가 있다.)_
