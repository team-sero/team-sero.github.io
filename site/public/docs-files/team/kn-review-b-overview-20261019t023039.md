
## body <!-- body -->

대부분 근거와 일치하지만, 근거에 없는 주장(OOM 설명, 대시보드 기능 흐름)과 플로우맵의 방향 오류가 있다. 식별자와 수치는 대체로 정확하다.

- **[플로우]** flow.edges: rules→grafana '평가 20초' / 본문 흐름 4 — 규칙은 Grafana 안에서 Mimir를 질의해 평가한다는 관계(rules→mimir 또는 grafana 내부 규칙)로 고친다. _(근거: 근거는 Grafana provisioning 그룹 order-api가 interval 20초로 평가한다고만 적었고, 규칙이 Mimir를 질의한다는 내용은 대시보드 패널과 연결된 쿼리에서 나온다. 맵은 rules→grafana로 그려 규칙이 Grafana를 호출하는 것처럼 보이고, Mimir를 질의하는 관계가 빠져 있다.)_
- **[플로우]** 본문 '흐름' 6번 및 flow k6→order — k6는 별도 시험 입력으로 분리해서 쓰고 순서 번호를 붙이지 않는다. _(근거: k6는 주문 생성·조회 부하를 건다. 본문은 이를 수집→알럿→수신 흐름의 마지막 단계(6번)에 놓아 순서처럼 읽히지만, 근거에는 이런 선후 관계가 없다.)_
- **[근거 없음]** 규칙·한도: '`pg-external`, `chaos-mesh`는 세 곳에서 수집 제외한다 … Grafana 조회 권한은 네임스페이스로 막히지 않기 때문이다' — 에이전트가 Grafana로 조회하기 때문에 수집 단계에서 뺀다고 명시한다. _(근거: 근거는 '수집에서 빼야 에이전트가 못 본다'는 이유를 적었다. 본문은 에이전트(Viewer 권한으로 대시보드를 읽는 주체)라는 맥락을 빼 이유가 불완전하다.)_
- **[누락]** 규칙·한도 (k6 부분) — READ_MAX_VUS 의미와 이유, BASE_URL 기본 http://127.0.0.1:8081, SEED_ORDERS 기본 50을 추가한다. _(근거: READ_MAX_VUS 설명이 빠졌다. 근거: 서버가 못 따라가면 줄을 세우지 않고 dropped로 버리며, 이는 READ_MAX_VUS=40으로 동시 요청을 묶는 이유(타임아웃 붕괴 방지)와 연결된다. SEED_ORDERS·BASE_URL 기본값도 없다.)_
- **[누락]** 규칙·한도 (Mimir/알럿 부분) — 규칙-패널 대응과 Grafana 데이터 소스 URL(/prometheus)을 추가한다. _(근거: 근거에는 알럿 규칙의 대응 대시보드 패널(CpuHigh=패널 6, PodRestarting=패널 4)과 payload 요약 문구가 있으나 본문에는 PodRestarting 요약만 간접 언급된다. 또 Mimir 데이터 소스 URL은 /prometheus, push는 /api/v1/push인데 본문은 push 주소만 적었다.)_
- **[미합의를 확정으로]** 미합의·확인 필요 첫 항목 — 'PR 경유로 하자는 안이 proposed(미합의)이고 팀 회의에서 확인 예정'으로 정확히 쓴다. _(근거: agreement a-20261019-021754-1ef5의 결정은 'PR 경유'(proposed)이며, 본문이 쓴 '권장' 표현은 근거에 없다. 상태는 proposed이고 followup은 '팀 회의에서 확인'이다.)_
