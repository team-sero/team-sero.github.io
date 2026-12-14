
## body <!-- body -->

대부분 근거와 맞지만, 흐름·규칙 일부가 근거와 명백히 어긋난다. 합의되지 않은 내용을 확정으로 쓴 곳과 흐름맵 방향 오류가 있다.

- **[근거 없음]** body '규칙·한도' 첫 항목 '기존 MARKER 댓글이 있으면 다시 하지 않는다' 및 '라벨이 없으면 생략' 관련 서술 — 자동 리뷰 누락은 '라벨이 없고 기록이 없을 때'로 한정해 서술하라. _(근거: specs/tools request_mode: 라벨이 붙어 있으면 이벤트와 무관하게 manual이고, 라벨 없이는 opened/ready_for_review만 automatic. 문서의 '자동 리뷰: 일반 PR 생성 또는 최초 Draft→Ready 1회'는 맞지만, '재오픈·커밋 추가는 생략'은 라벨 부재 조건임을 명확히 해야 한다. 또한 대기 실행이 synchronize로 대체돼도 라벨이 있으면 요청이 이어진다(test_collaboration).)_
- **[근거 없음]** body '흐름' 5단계 '이후 manual이면 ai-review 라벨을 소비한다'와 9단계 — flow에 run→state 완료/실패/outdated 갱신을 추가하고, 제출 전후 head 확인을 흐름에 넣어라. _(근거: specs/tools: manual이면 API 호출 전에 라벨 DELETE, 상태 기록(running)은 호출 전. 순서는 대체로 맞으나 flow 맵의 'run→state: running 기록'만 있고 라벨 소비·completed/failed/outdated 갱신 및 head 재확인(제출 전후 current_pr)이 빠졌다.)_
- **[플로우]** meta.flow 엣지 pm→state '덧붙이기 리뷰(별도 체계)' — pm→state 엣지를 제거하거나 sero-pm 리뷰 패널/on-merge.yml 노드로 대체하라. _(근거: MARKER 상태 댓글은 sero-agent PR의 GitHub Actions 상태 기록이다. sero-pm 사람·AI 리뷰는 raw/agreements B-7·B-5의 별도 체계(문서 리뷰 패널, on-merge.yml)이며 MARKER와 연결되지 않는다.)_
- **[플로우]** meta.flow 엣지 pr→ci 'unittest' — 엣지 라벨에 main push도 표기하라. _(근거: specs/workflows: spec-check.yml은 모든 PR(pull_request)과 main push에서 실행한다. 맵에는 PR만 있고 main push가 없다.)_
- **[누락]** body '규칙·한도' 권한 항목 — 트리거 이벤트 목록(특히 labeled)을 흐름 1단계에 명시하라. _(근거: specs/workflows: Draft가 아니고 head 저장소가 base와 같을 때만 실행하며 저장소가 team-sero/sero-agent가 아니면 신뢰 소스 단계에서 실패한다. 처리 action은 opened, ready_for_review, labeled, edited, synchronize, reopened이며 labeled 트리거는 PR #7에서 추가됐다.)_
- **[기타]** body '다른 영역과의 관계' 71개 카드 문장 / '미합의' 항목 — 근거 정리 필요: docs/AI_REVIEW_SETUP.md와 ai_review.py의 card_guidance·issue_cards 잔존 불일치는 raw 정리 후 반영. _(근거: raw 안에서 PR #7 문서·테스트는 카드 안내를 기술하나 PR #8 이후 제거됨(raw 간 상태 불일치). 문서는 최신을 따랐다고 questions에 적어 대응함.)_
- **[미합의를 확정으로]** body '무엇을 하나' 마지막 불릿 '품질은 lint와 사람·AI 리뷰로 본다' 이후 '리뷰 상태는…' — 조치 불필요(참고). _(근거: B-5 agreement는 합의됨(agreed)으로 문서와 일치하므로 문제 없음. 다만 body '규칙' '이슈는 봇이 닫지 않는다'는 합의가 아닌 spec 서술이며, PR #7 decisions는 그렇게 기록하므로 확정 표현 가능.)_
