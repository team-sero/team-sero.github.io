
## body <!-- body -->

전반적으로 근거와 잘 맞고 식별자·수치도 정확하며, proposed 합의도 미합의로 올바르게 표기했다. 근거 간 모순 1건과 사소한 누락·표현 문제만 있다.

- **[기타]** 본문 '흐름' 부하 시험 절차 / 규칙·한도 '재시작 시험' — 근거 정리 필요: 근거 안에서 '두 번'과 '한 번씩'이 어긋난다. 문서에 이 불일치를 확인 필요로 표시하라. _(근거: root spec 절차 4는 'kill 1을 2분 간격으로 두 번'이고, 같은 문서 아래와 pushes decision은 '한 번씩만 친다'고 한다. 문서는 '2분 간격, 한 번씩'으로만 썼고 모순은 알리지 않았다.)_
- **[누락]** 본문 '흐름' 절차 / 연락처 sero-webhook — 절차에 연락처 종류(Webhook)와 주소를 한 줄 덧붙여라. _(근거: root spec 절차 2는 연락처 종류 Webhook과 주소 http://alert-receiver.observability.svc.cluster.local:8080/ 를 지정한다. 문서는 주소를 관계 표에만 적고 절차에서는 '화면에서 만든다'고만 했다.)_
- **[근거 없음]** 본문 '흐름' 1번 / 수집 대상 — hostMetrics(linuxHosts)로 표기하거나 node-exporter 언급을 근거 표현에 맞춰라. _(근거: 문서는 '15초마다 cadvisor, kubelet, kube-state-metrics, node-exporter'로 썼다. 근거는 clusterMetrics(cadvisor, kubelet, kube-state-metrics)와 hostMetrics(linuxHosts)이고 node-exporter는 root spec에서 설치 대상으로만 나온다. 직접 수집 대상이라는 서술은 근거와 약간 다르다.)_
- **[플로우]** flow edges 'alloy → order_api' 및 'operator → grafana' — alloy → order_api 라벨을 '클러스터 지표 수집'으로 고치고, 규칙이 Mimir를 질의하는 edge(grafana→mimir에 포함 가능)를 명시하라. _(근거: 근거는 cadvisor/kube-state-metrics 수집이지 order-api를 직접 scrape한다는 서술이 없다. 또 k6 → order_api는 맞지만 rules가 Mimir를 질의하는 edge는 빠져 있다.)_
