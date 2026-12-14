
## body <!-- body -->

대부분 근거와 일치하지만, 재시작 절차 횟수가 근거와 어긋나고 한 곳은 미합의 사항을 확정처럼 썼다. 정책 누락과 흐름도 문제가 일부 있다.

- **[근거 없음]** 규칙·한도 > k6 와 알럿: '재시작 시험: `kill 1` 을 2분 간격으로 한 번씩만 친다' / 알럿 재현 항목의 '짧은 재시작 절차' — 근거 정리 필요: 2분 간격으로 한 번씩, 총 두 번이라고 명시하고 raw 표현을 정리. _(근거: raw/sero-testbed/specs/root '부하와 알럿 절차' 4번은 `kill 1` 을 2분 간격으로 '두 번' 치라고 하고, 아래 '재시작은 한 번씩만 친다'와 함께 나온다. 문서는 '한 번씩만'만 적어 총 횟수(두 번)가 빠져 절차를 오해하게 한다. push decisions 도 '2분 간격으로 한 번씩만'이라 근거끼리 표현이 갈린다.)_
- **[미합의를 확정으로]** 흐름 4: '결제사 오류·연결 불가는 502'와 questions의 'order-api 는 502 로 처리한다' — 질문을 '502 확정(order-api spec 기준), payment-mock 쪽 문서 갱신 필요'로 바꿀 것. _(근거: order-api spec 에서 200이 아니거나 TransportError 는 502 로 확정이다. payment-mock push open_questions 는 이 저장소에서 확인 불가라고만 한다. 502 자체는 근거에 맞으나, questions의 '확정이 필요하다'는 order-api spec 이 이미 502 로 정한 것과 모순된다.)_
- **[누락]** 규칙·한도 > payment-mock / order-api — 흐름 4에 'DB 문제는 503, 402/502/504 는 저장 안 함'을 한 줄 추가. _(근거: order-api spec: 402, 502, 504 에는 주문을 저장하지 않는다. 결제 호출 전 SELECT 1 로 DB 확인, 실패 시 결제하지 않고 503. 문서 흐름 2·4에 DB 실패 503 과 미저장 정책이 빠졌다.)_
- **[누락]** 규칙·한도 > payment-mock — 관리 API 는 시나리오 러너만 호출하고 Ingress 로 열지 않는다는 정책을 추가. _(근거: payment-mock spec 과 push decisions: 장애는 재시작 없이 관리 API 로만 넣고, 관리 API 는 Ingress 로 열지 않는다. 문서는 '재시작 없이'만 있고 Ingress 비노출(포트포워드 접근)이 없다.)_
- **[플로우]** 플로우맵 edge admin→pay '오류율·지연·상한' 및 runner→admin — admin 을 pay 의 일부로 표현하거나 현행 유지하되 주요 흐름은 맞으므로 선택 사항. _(근거: 관리 API 는 payment-mock 자체의 엔드포인트인데 별도 노드로 두었다. 또 k8s-monitoring(Alloy)이 order-api 를 수집한다는 edge 는 있으나 Alloy 가 pg-external 을 수집하지 않는 제외 관계는 본문에만 있다.)_
