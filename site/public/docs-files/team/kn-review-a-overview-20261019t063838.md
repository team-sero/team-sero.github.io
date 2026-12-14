
## body <!-- body -->

대체로 근거와 맞지만, 재시작 시험 절차가 근거와 어긋나고 payment-mock 네임스페이스·SCHEMA_LOCK_KEY 등 일부 서술이 틀리거나 빠졌다.

- **[근거 없음]** 규칙·한도 > k6·알럿 표 '재시작 시험' (`kill 1`을 2분 간격으로 한 번씩) — 문서는 '한 번씩, 2분 간격'으로 적었으나 횟수는 근거 정리 필요라고 comment로 남기고, 문서에 '두 번 반복'인지 명시한다. _(근거: raw/sero-testbed/specs/root 4단계는 '2분 간격으로 두 번'이고 같은 문서 아래에는 '재시작은 한 번씩만 친다'고 적혀 있다. 근거 안의 모순이다.)_
- **[근거 없음]** 규칙·한도 > order-api·k8s 표 '/orders 입력' 행 ('근거 없음') — '값은 스펙에 있으나 한도의 이유는 확인되지 않음'으로 고친다. _(근거: specs/app(order-api)에는 items 1~20, qty 1~20, price 0~1,000,000 이 명시돼 있다. 근거가 없는 것은 '왜 그 한도인지'(push open_question)이다.)_
- **[식별자]** 메타 identifiers·본문 구성요소 표 'SCHEMA_LOCK_KEY' — 본문에 쓰지 않을 식별자는 목록에서 빼거나, 스키마 생성 advisory lock 정책을 한 줄 추가한다. _(근거: order-api spec은 `pg_advisory_xact_lock(4102001)`로 직렬화하고, SCHEMA_LOCK_KEY는 push decisions에만 등장한다. 본문에는 이 식별자가 쓰이지 않는다.)_
- **[누락]** 규칙·한도 > payment-mock 표 및 구성요소 표 — payment-mock의 네임스페이스(pg-external)와 관리 API를 Ingress로 열지 않고 port-forward로만 쓴다는 정책을 명시한다. _(근거: specs/k8s__base: payment-mock은 `pg-external` 네임스페이스에 있고 에이전트는 볼 수 없다. 본문 표는 이 배치를 `다른 영역과의 관계`에서만 간접 언급한다.)_
- **[누락]** 흐름 > 6번 및 flow 그래프 — 수신기·규칙은 `k8s/local`과 별도 수동 절차임을 한 줄 덧붙인다. _(근거: specs/root: Grafana Contact point `sero-webhook`을 처음 한 번 수동 생성하고 규칙은 PUT으로 넣는다. 흐름은 규칙이 자동으로 웹훅을 보내는 것처럼만 보인다. 또 `k8s/local`은 `k8s/tools`를 포함하지 않아 별도로 올린다.)_
- **[플로우]** flow edges: orderapi → mimir '지표 수집 15초' — 수집기(Alloy) 노드를 두거나 라벨을 '수집(15초)'로 하고 방향을 수집기 경유로 표현한다. _(근거: 근거는 k8s-monitoring(Alloy 등)이 15초 주기로 수집해 Mimir에 넣는다고 한다. order-api가 직접 Mimir로 보내는 것은 아니다.)_
- **[미합의를 확정으로]** 규칙·한도 > 알럿 규칙 uid / 흐름 6번 '시험에서 알럿 전달만 확인하려는 것' — 근거 표현대로 '웹훅을 로그로만 확인하는 임시 도구'로 쓴다. _(근거: alert-receiver는 임시이며 B-10 서버가 생기면 지운다는 것만 근거에 있다. '알럿 전달만 확인하려는 것'은 주석의 '시험용으로 받은 웹훅을 로그로만 확인'을 넘는 해석은 아니나 이유 표현이 약간 확대돼 있다.)_
