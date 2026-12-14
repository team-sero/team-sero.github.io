
## body <!-- body -->

대부분 근거와 일치하나, 재시작 시험 횟수와 수집 제외 설명에서 근거와 어긋나는 곳이 있다. 일부 정책 누락도 있다.

- **[근거 없음]** body '규칙·한도' 재시작 시험: `kill 1`을 2분 간격으로 한 번씩 — 근거 정리 필요. raw 안의 모순(두 번 vs 한 번씩만)을 알리고, 문서에는 둘 중 어느 쪽인지 단정하지 말고 의미를 풀어 적는다. _(근거: root spec 부하와 알럿 절차 4번은 `kill 1`을 '2분 간격으로 두 번'이라 적었고, 아래에서는 '한 번씩만 친다'고 적어 raw 안에서 상충한다. push decisions는 '한 번씩만'이다.)_
- **[근거 없음]** body '규칙·한도' 수집 제외: '수집을 더할 때도 같은 곳을 뺀다' — 근거 정리 필요: root spec의 '두 곳' 표기가 세 곳과 다르다는 점을 알린다. _(근거: root spec은 '같은 두 곳을 뺀다'고 쓰지만 k8s/observability spec은 세 곳(cadvisor, KSM denylist, KSM drop 규칙)이다. 문서는 세 곳으로 맞게 썼으나 root와의 불일치는 언급이 없다.)_
- **[누락]** body '규칙·한도' / 흐름 — 연락처 생성과 규칙 투입이 수동 절차임을 본문에 한 줄 명시한다. _(근거: root spec: 연락처 `sero-webhook`은 Grafana 화면에서 수동 생성(처음 한 번)하고, 규칙도 PUT으로 수동 투입한다. 문서는 연락처가 알럿을 보내는 것처럼만 적고 수동 절차임을 분명히 하지 않았다(미합의 절에는 자동화 여부만 있음).)_
- **[누락]** body '다른 영역과의 관계' — Mimir·Grafana는 k8s/local에 포함되고 차트만 별도라는 점과 볼륨 보존 차이를 추가한다. _(근거: root spec: Mimir와 Grafana는 `kubectl apply -k k8s/local`에 들어가고 Alloy·KSM·node-exporter만 helm으로 따로 설치한다. 문서는 '차트는 helm으로 따로 설치한다'만 적었다. 관측 스택 제거 시 Mimir 볼륨 `data-mimir-0`은 남고 Grafana 볼륨은 지워진다는 정책도 없다.)_
- **[플로우]** flow edges: mimir→grafana, grafana→rules — 질의 방향(Grafana→Mimir)으로 간선을 바꾸거나 라벨에 '데이터 조회'로 명시한다. _(근거: 근거에서 Grafana가 Mimir로 질의하므로 방향은 grafana→mimir이다. 문서는 mimir→grafana(/prometheus 질의)로 그렸다. 데이터 흐름으로 보면 허용되나 질의 방향과 반대이다. 또 contact→receiver 이후 상위 규칙→연락처는 알림 라우팅이다.)_
