
## body <!-- body -->

본문 대부분은 근거와 일치하지만, 플로우맵과 본문 사이 불일치 하나와 확정처럼 쓴 문장 하나, 빠진 규칙 몇 가지가 있다.

- **[플로우]** meta.flow 엣지 mode→state / mode→collect, 본문 흐름 2~4번 — manual일 때 라벨 DELETE 소비 노드나 엣지를 추가한다. 요청 없음(None)이면 종료한다는 분기도 표시한다. _(근거: spec: manual이면 API 호출 전에 issues/{number}/labels/ai-review를 DELETE해 라벨을 소비한다. 요청이 없으면(None) OpenAI를 호출하지 않고 바로 종료한다. 플로우맵에는 라벨 소비(DELETE) 단계가 없고, label→mode 엣지만 있다.)_
- **[미합의를 확정으로]** 미합의 절: '모델 일반 텍스트 이스케이프 … PR #7에서 safe_text로 반영된 것으로 보인다' / 규칙 절 safe_text — PR #7 decisions와 spec 근거로 반영 완료라고 명확히 쓰거나, 확인 불가 범위를 구분해서 적는다. _(근거: prs/6 review는 이를 '미확인'으로 두었다. prs/7 decisions에는 safe_text 도입이 기록돼 있어 반영은 사실에 가깝지만, 문서가 '보인다'로 추정과 확정을 섞어 쓴다. 또 PR #6 리뷰가 지적한 필드 전체를 safe_text가 덮는지는 spec의 렌더링 항목에서만 확인된다.)_
- **[누락]** 규칙·한도 절 checked_fix — test_code·test_command 필수와 test_code ast.parse, status proposed 조건을 추가한다. _(근거: spec checked_fix 규칙: status가 proposed여야 하고, head 파일 원문이 있어야 하며, original이 replacement와 달라야 하고, test_code와 test_command가 있어야 하며, test_code도 ast.parse를 통과해야 한다. 문서는 원본 1회 일치, diff 겹침, .py 문법만 적었다.)_
- **[누락]** 규칙·한도 절 한도 — 초과 시 실패하고 조용히 자르지 않는다는 규칙을 추가한다. _(근거: spec: 한도를 초과하거나 트리가 잘리면 실패하며 조용히 자르지 않는다. 문서는 한도 수치만 나열했다.)_
- **[누락]** 흐름 절 / head 확인 — 불일치 시 outdated로 기록하고 현재 결과로 표시하지 않는다고 명시한다. _(근거: spec: 제출 전후 current_pr 확인에서 head SHA가 달라지면 outdated로 기록하고 현재 결과로 표시하지 않는다. 문서는 SHA 확인만 쓰고 outdated 처리를 쓰지 않았다.)_
- **[누락]** 규칙·한도 절 request_mode/run() — 처리 action 목록을 추가한다. _(근거: spec: 처리하는 action은 opened, ready_for_review, labeled, edited, synchronize, reopened뿐이다. 기존 MARKER 댓글이 있으면 최초 자동 리뷰를 다시 하지 않는다. 문서에는 처리 action 목록이 없다.)_
