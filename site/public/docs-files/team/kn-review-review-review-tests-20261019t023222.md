
## body <!-- body -->

대체로 근거와 맞지만, 근거에 없는 단정 하나와 합의되지 않은 내용을 확정처럼 쓴 곳이 있다. 일부 규칙도 빠져 있다.

- **[근거 없음]** body '규칙·한도' 및 meta tldr: 신뢰 소스 해석 검증 / test_review_source.py 설명 — 테스트가 검증하는 범위를 spec 그대로(URL, 40자리 SHA 출력, 잘못된 SHA의 SystemExit)로 한정한다. _(근거: 근거 spec은 test_review_source.py가 SHA 해석 스크립트를 exec로 실행한다고만 적는다. 조회 실패 시 대체 없이 실패한다는 내용은 push의 decisions에서 문서(AI_REVIEW_SETUP.md) 서술로만 나오고, 테스트가 이를 검증한다는 근거는 없다.)_
- **[미합의를 확정으로]** body '다른 영역과의 관계' 및 '규칙·한도'의 test_review_source.py 항목 — '미합의·확인 필요'에 PR 없이 직접 push된 변경이며 합의가 확인되지 않았다고 추가하고, 본문에서는 결정이 아닌 테스트 동작으로만 서술한다. _(근거: push의 open_questions는 5건 모두 PR 없이 직접 push됐고 합의 여부가 불분명하다고 적는다. 최신 main SHA 고정 결정도 커밋 메시지에서 읽은 의도다. 문서는 이를 합의된 신뢰 소스 해석처럼 쓴다.)_
- **[누락]** body '규칙·한도' — suggestion 범위 규칙과 MARKER 재과금 방지 테스트를 추가한다. _(근거: spec에는 review_delivery 규칙이 있다: 한 줄 suggestion은 start_line 없이 내고, 여러 줄은 start_line/line/start_side='RIGHT'를 쓰며, 부분 줄 교체는 suggestion을 쓰지 않는다. 기존 MARKER 댓글이 있으면 최초 리뷰를 재과금하지 않는다는 규칙도 있다. 모두 문서에 빠져 있다.)_
- **[누락]** body '흐름' test_review.py 및 test_review_fixes.py — 요청 한도와 중단 조건을 규칙·한도에 간단히 추가한다. _(근거: spec에는 `store`=false, `truncation`=`disabled`, 600,000자 초과 시 중단, 잘린 트리 중단, 중복 카드 시 쓰기 전 실패 규칙이 있고 changed_lines 예시는 {5}다. 문서에는 이 한도들이 없다.)_
- **[기타]** meta identifiers / 미합의 '테스트 40개' — 'PR #7 본문 기준 40개'처럼 출처를 명시한다. _(근거: spec 변경 이력에는 PR #3 기준 unittest 14개만 있고, 40개는 PR 본문 주장으로 확인되지 않는다. 문서도 이를 미확인이라 했으나 비교 기준이 불명확하다.)_
