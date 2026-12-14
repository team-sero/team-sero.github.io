
## body <!-- body -->

식별자·수치·정책은 근거와 대체로 일치하고 미합의 항목도 확인 필요로 표시되어 있다. 명백한 불일치는 없고, 사소한 서술 차이와 플로우맵 표기 두 가지만 지적한다.

- **[근거 없음]** 규칙·한도 > 판정 항목 > spec_clean 행 '_meta 누락 0' — 실측 채점(judge.py)의 spec_clean 과 가짜 판정의 spec_clean 구성이 다름을 구분해 적는다. _(근거: raw specs/scripts__testbed 는 judge.py 의 spec_clean 을 '궤적 findings 0 이고 gateway.missing_meta 0' 으로 적고, 서버 SERO_RULE 0 항목은 sero.replay.mvp 쪽에만 있다. 문서는 둘을 한 항목으로 합쳐 모든 환경에 적용하는 것처럼 썼다.)_
- **[플로우]** flow.edges mvp→fake→agent, fake→cmp — answers→cmp(판정) 간선을 추가하거나 라벨에서 그 점을 밝힌다. _(근거: raw specs/sero__replay 에서 mvp 는 사례×경로×반복으로 가짜 테스트베드를 실행하고, 정답 표 판정은 mvp 의 judge_run 이 한다. cmp 는 가짜 테스트베드에서 사건을 돌려 G-8 정답 표로 판정한다. 맵에는 cmp 가 answers 를 읽는 흐름이 없다.)_
- **[기타]** 본문 '정답 표' 표의 cpu-overload 오답 조치 서술 — 'memory_limit_mi 인자가 붙은 pr.update_resources' 로 근거 그대로 쓴다. _(근거: raw specs/eval__mvp 의 wrong_actions 는 pr.update_resources 에 when_args memory_limit_mi 조건만 명시한다. 문서는 '메모리 인자'라고 일반화했다(memory_request_mi 포함 여부는 근거에 없음).)_
