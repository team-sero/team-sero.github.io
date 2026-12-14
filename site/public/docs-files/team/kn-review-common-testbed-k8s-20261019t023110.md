
## body <!-- body -->

대체로 근거와 맞지만, 재시작 횟수 서술, 알럿 규칙 위치 식별자, 근거 없는 수치 일부, 플로우맵 누락이 있다.

- **[식별자]** body > 무엇을 하나 `k8s/tools`: 알럿 규칙 `order-api.json` — `alert-rules/order-api.json`처럼 경로를 정확히 적는다. _(근거: root spec은 `k8s/tools`의 알럿 규칙 디렉터리를 `alert-rules`로 적고, 파일은 `k8s/tools/alert-rules/order-api.json`이다. 문서는 디렉터리 `alert-rules`를 빠뜨렸다.)_
- **[근거 없음]** body > 부하·알럿 '재시작은 `kill 1`을 2분 간격으로 한 번씩만 친다' — '파드 하나씩, 2분 간격으로 두 번, 연속으로 치지 않는다'처럼 총 횟수와 이유(대기 10→20→40초)를 명시한다. _(근거: root spec 절차 4는 `kill 1`을 2분 간격으로 '두 번' 치라고 한다. 같은 spec이 '한 번씩만'이라고도 적어 표현이 엇갈리는데, 문서는 총 횟수(두 번)를 빠뜨렸다.)_
- **[누락]** body > 규칙·한도 > 관측 — 새 수집 설정 추가 시 제외 규칙 유지, 관측 스택 삭제 시 볼륨 동작을 추가한다. _(근거: root spec: pg-external, chaos-mesh 수집 제외 시 설정을 더할 때도 같은 곳을 뺀다. 또 Mimir 볼륨(data-mimir-0)은 삭제 후에도 남고 Grafana 볼륨은 지워진다. 문서에 없다.)_
- **[플로우]** flow edges — alloy가 order-api를 수집(scrape)하는 엣지를 추가하고, rule이 Mimir를 질의하는 관계를 표시한다. _(근거: 본문은 Alloy가 order-api 등 지표를 수집한다고 하나 엣지에 order→alloy 같은 수집 방향이 없다. 또 order-api 알럿 규칙이 Grafana→Mimir 질의로 평가된다는 관계도 규칙 노드에 연결돼 있지 않다.)_
- **[누락]** body > 규칙·한도 > Postgres — Postgres 및 order-api requests/limits를 추가한다. _(근거: spec: Postgres는 requests cpu 100m/memory 128Mi, limits cpu 1/memory 512Mi이고 order-api도 requests cpu 100m/memory 128Mi다. 문서는 order-api CPU/메모리 requests와 Postgres 리소스를 적지 않았다.)_
