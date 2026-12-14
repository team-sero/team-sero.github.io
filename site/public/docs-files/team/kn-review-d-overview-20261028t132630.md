
## body <!-- body -->

대부분 근거와 일치하지만, 사건 ID 형식 합의 상태와 흐름 일부에서 근거와 어긋나는 표기가 있다. 가장 큰 문제는 D-3 PR #45 상세를 근거 없이 단정한 부분과 ignored 이유 서술이다.

- **[근거 없음]** 규칙·한도 > 조사 실행(D-3) 표 '이유·근거' 열 및 '무엇을 하나'의 'PR #45 로 구현됐지만' — D-3 수치는 'PR 본문 기준, 코드 미확인'으로 표시하라. _(근거: raw/prs/45 는 LLM 추출 실패로 diff 미포함이며 PR 본문만 있다. 'MCP 조회 도구 5개, 쓰기 없음', '조치는 승인 대기 제안'은 PR 본문 서술이다. 문서는 이를 코드 확정 사실처럼 표로 정리했다.)_
- **[근거 없음]** 규칙·한도 > 사건 장부 > '사건 시작 전 startsAt 의 resolved' 행 이유 — '구성원이 아닌 fingerprint 의 resolved 가 사건 starts_at 보다 이른 startsAt 이면 ignored'로 조건을 명시하라. _(근거: 근거는 '그룹에 앞선 발생이 남는다'가 원인이고, 웹훅 안 알럿 순서와 무관하게 구성원이 같아지게 하려는 결정이다. 근거 spec 에서 ignored 는 '구성원이 아닌 fingerprint 의 resolved'에만 해당한다. 문서는 조건(구성원이 아닌 fingerprint)을 빼고 일반화했다.)_
- **[플로우]** flow edge select→cache / select→agent, book→select — route 요청값에 따라 달라짐을 라벨에 반영하고, book→select 는 listeners/signal_input 경유로 표현하라. _(근거: spec 은 route 가 auto 외에 cache·agent 요청 시 스킬 선택 여부와 별개로 agent 로 갈 수 있다고 한다(agent 요청은 스킬을 골라도 agent). 또 book→select 는 IncidentBook.listeners 로 붙이는 후속 처리이며 자동 호출이 아니다. 문서는 '스킬 선택 시 cache / 선택 못 하면 agent' 로만 그렸다.)_
- **[누락]** 흐름·규칙 절 — cache/agent 명시 요청 시 동작을 한 줄 추가하라. _(근거: spec: 'cache 요청인데 스킬이 없으면 agent', 'agent 요청은 스킬을 골라도 agent', PR #45: auto 는 원인 미상이면 에이전트가 값을 넘겨받아 이어 조사. 문서의 route 설명은 auto 위주다.)_
- **[기타]** 사건 장부 > 구성원 행 등 / 근거 간 불일치 — 근거 정리 필요. 문서는 현 상태 유지. _(근거: PR #44 summary·spec_changes 는 route 를 'cache|agent' 로, spec 은 'auto|cache|agent 기본 auto' 로 쓴다. 근거 정리 필요(문서는 미합의 항목에 이미 올림).)_
