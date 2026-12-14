
## body <!-- body -->

대부분 근거와 맞지만, 식별자·수치 오류와 근거에 없는 서술이 있고 일부 미합의 항목이 불완전하게 처리됐다. 특히 tldr의 '71개 카드 문서와 CI를 함께 관리'는 무난하나, 미합의 절의 '어긋남' 서술과 PR #8 반영 누락이 문제다.

- **[누락]** 미합의·확인 필요 > 세 번째 '어긋남' (card_guidance·issue_cards) — PR #8에서 호출이 제거돼 함수만 남은 것임을 쓴다. 'run()이 호출하지 않는다'는 맞지만 제거 경위(PR #8)와 문서 정리가 이미 반영됐음을 밝히고, 문서가 앞서간 것인지 묻는 질문은 이 사실에 맞게 고친다. _(근거: specs/tools changelog의 PR #8: `run()`에서 `card_guidance`/`issue_cards` 호출과 `CARD_MARKER` 댓글 upsert를 제거했다. specs/docs changelog도 PR #8에서 카드 안내 댓글 서술을 제거했다. 문서는 '카드 안내 댓글을 쓰지 않는다'고 하고 코드는 호출만 안 한다.)_
- **[근거 없음]** 흐름 5: collect_review가 '모든 저장소 코드'를 모은다 — '`docs/repositories.json`의 모든 저장소의 텍스트 코드(제외 대상 있음)'로 정확히 쓴다. _(근거: specs/tools: `repository_context`는 텍스트 파일만 읽고 `.env*`, `.pem`, `.key`, lock 파일, `ground_truth`, `node_modules` 등은 제외한다. 저장소당 250개·파일당 60KB 한도도 있다.)_
- **[근거 없음]** 규칙·한도: '실패 시 원문 오류는 댓글에 쓰지 않는다' 및 '넘으면 자르지 않고 실패한다' 일괄 서술 — base 원문 초과는 건너뛰고 사유 기록임을 예외로 적고, findings 6개 초과 동작은 근거 범위 내에서만 쓴다. _(근거: specs/tools: `MAX_CONTEXT`·`MAX_FILE`·`MAX_FILES`는 초과 시 실패하지만, `base_changed_files`는 base 원문이 `MAX_FILE`을 넘으면 `review_limits`에 사유를 남기고 건너뛴다. 'findings 최대 6개'는 초과 시 실패 여부가 근거에 명시되지 않았다.)_
- **[근거 없음]** 규칙·한도: 'A-1만 issue가 있다' 및 카드 영역 수 — 문제는 없지만 A-1의 issue가 sero-order-api 저장소를 가리킨다는 점을 덧붙이면 이해에 도움이 된다. _(근거: specs/docs__cards: A-1의 issue는 sero-order-api 이슈 #1 URL이다. 영역별 수 A 8, B 13, C 10, D 9, E 13, F 8, G 10을 합하면 71이고 B-0 포함으로 근거와 일치한다.)_
- **[누락]** 미합의·확인 필요 > 직접 커밋 5건 (proposed) — proposed로 표기한 것은 적절하다. 영향 범위(김재걸 작업 방식)와 후속(팀 회의 확인)을 함께 적는다. _(근거: raw/agreements/a-20261019-021754-1ef5 상태 proposed: 대안은 현행 유지이고 영향은 sero-testbed·sero-order-api·sero-payment-mock 작업 방식(김재걸), followup은 팀 회의 확인이다.)_
- **[식별자]** 흐름 3: 'request_mode가 판정한다' 후 '그 외는 OpenAI를 호출하지 않는다' — 본문 의미는 맞다. open이 아니거나 Draft면 `None`인 선행 조건도 명시한다. _(근거: specs/tools: `request_mode`는 PR이 open이 아니거나 Draft면 `None`이고, 라벨이 있으면 이벤트와 무관하게 `manual`이다. 처리 이벤트 action은 6종이다.)_
- **[플로우]** meta.flow: edge wf→src, dev→ci, cards→tool — src→tool(또는 wf checkout) 관계를 엣지로 추가해 본문 흐름 2와 맞춘다. _(근거: specs/github__workflows: `Resolve trusted review source`는 `GITHUB_TOKEN`으로 `git/ref/heads/main`을 조회한 SHA로 checkout한다. 그 SHA에서 tools·docs를 읽으므로 src→tool 관계가 흐름에 빠져 있다. 또 tool→gh는 '상태 댓글'도 포함한다.)_
