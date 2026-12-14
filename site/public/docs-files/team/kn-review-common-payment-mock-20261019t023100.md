
## body <!-- body -->

대부분 근거와 일치하나, 근거 raw에 없는 testbed 배포 사실(replicas 1, Recreate)이 확정처럼 적혀 있고, questions 절이 raw 근거와 어긋난다. 그 외 일부 누락이 있다.

- **[근거 없음]** body '다른 영역과의 관계' 두 번째 항목: testbed가 pg-external 네임스페이스에 replicas 1, Recreate로 올린다 — 근거 raw 또는 testbed-k8s 문서로 확인되지 않으면 Recreate와 testbed 주체 서술을 삭제하거나 확인된 출처를 명시한다. 근거는 '같은 이미지를 k3s의 pg-external에 올린다, replicas 1'까지만이다. _(근거: 근거 raw(pushes, specs/root)에는 pg-external에 올린다는 언급만 있고 testbed, Recreate 전략, 매니페스트 내용은 없다. open_questions에도 매니페스트가 이 커밋에 없다고 되어 있다. replicas 1은 README 운영 규칙에서 확인되지만 testbed가 올린다거나 Recreate는 근거가 없다.)_
- **[근거 없음]** questions 마지막 항목: sero-testbed의 k8s/base에 있다 — 출처 없는 경로 주장은 제거하거나 근거 문서를 인용한다. 아니면 원래 질문처럼 '어디에 있는가'로 남긴다. _(근거: 근거 raw에는 sero-testbed나 k8s/base 경로가 전혀 없고, 오히려 매니페스트 위치를 모른다(open_questions)고 되어 있다.)_
- **[누락]** body '규칙·한도' / '흐름' — PaymentResult 필드, in_flight/waiting 의미, 재시작 없이 관리 API만 쓰는 이유를 한 줄씩 추가한다. _(근거: specs/app에 GET /healthz 응답 {"status":"ok"}, PaymentResult 필드(status, order_id, amount, payment_id, reason), Gate의 leave 시 notify_all, in_flight/waiting의 의미가 있으나 본문에는 없다. 또한 decisions에서 이유(재시작하면 쿠버네티스에 흔적이 남음, 워커·레플리카 여럿이면 일부에만 적용)가 빠졌다.)_
- **[플로우]** flow edges 'admin → gate' 및 'pay → gate' — 치명적이지 않다. 필요하면 pay→gate 이후 latency/오류 판정 순서를 노드 라벨에 반영한다. _(근거: Gate는 enter 때마다 cfg를 읽고 leave에서도 notify_all로 대기를 깨운다. 본문의 변경 시 wake()는 admin→gate와 맞지만, 흐름 순서에서 Gate(1단계)가 cfg를 읽은 뒤 latency 대기가 이어지는 점은 맵에 드러나지 않는다.)_
