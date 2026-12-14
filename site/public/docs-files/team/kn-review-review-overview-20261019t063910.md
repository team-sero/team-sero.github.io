
## body <!-- body -->

전반적으로 근거와 잘 맞는다. 명백한 오류는 없고, 일부 정책 누락과 표현 부정확, 그리고 미합의 사항의 단정 표현이 있다.

- **[누락]** 흐름 4단계 / 경우 표 'PR에 ai-review 라벨 있음' — 라벨은 이벤트 종류와 무관하게 manual로 처리되며, 기존 MARKER 댓글이 있으면 최초 자동 리뷰를 다시 하지 않는다는 점을 명시. _(근거: specs/tools: request_mode는 라벨이 붙어 있으면 이벤트 종류와 무관하게 manual. tests: 대기 이벤트가 synchronize 등으로 대체돼도 붙은 라벨이 요청을 이어감. 문서는 4단계 이유를 '중복 호출을 막기 위해서'라고만 적었다.)_
- **[누락]** 흐름·경우 표 (head 확인, 리뷰 중 head 변경) — 제출 전후 확인 항목에 open·non-draft 조건 추가. _(근거: specs/tools: 제출 전과 후 모두 current_pr로 open·non-draft·head SHA 일치를 확인. 문서는 'head SHA 확인'과 outdated만 적고 Draft·closed 확인은 빠짐.)_
- **[근거 없음]** 흐름 1~2단계 '~위해서다' 이유들, 흐름 9단계 — 근거에 명시되지 않은 이유는 추정 표시를 하거나 이유 서술을 삭제. _(근거: '신뢰 경계를 지키기 위해서다', '중복 호출을 막기 위해서다', '틀린 수정안 게시를 막기 위해서다' 등은 raw에 명시된 이유가 아니거나 추정 수준. 예: 'Draft와 fork 제외'의 이유는 raw에 없음. pushes raw도 최신 main 고정 이유를 '~로 보인다'로 적음.)_
- **[플로우]** 플로우맵 edge dev→ci, label→script — label→wf(labeled 이벤트)로 바꾸고, ci는 PR/push 이벤트가 트리거하는 관계로 표현. _(근거: dev→ci는 PR·main push로 spec-check가 실행된다는 뜻이나 방향·의미가 모호. 또 wf→src→script 경로는 맞지만 label은 wf를 거쳐 트리거되는데 script로 직접 연결됨.)_
- **[기타]** 미합의 마지막 항목 '어긋남' — 문제 없음. 필요하면 '근거 정리 필요'로 표기. _(근거: PR #5 changelog는 pull-requests: read, PR #7·직접 커밋은 write. raw 안의 시점 차이이며 문서는 최신 값을 따랐다고 했다. 근거끼리 어긋나 보이나 시간순 변경이라 모순은 아님.)_
