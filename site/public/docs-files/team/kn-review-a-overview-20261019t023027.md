
## body <!-- body -->

전반적으로 근거와 맞지만, 입력 한도를 근거 없는 것처럼 쓴 점, 플로우맵 오류, 일부 식별자와 규칙 누락이 있다.

- **[플로우]** flow edges: orders→db 'SELECT 1 확인', db→orders_tbl '스키마 생성' — db 노드의 재시도(connect_forever, 2초)와 스키마 생성 시점을 라벨에 반영하라. _(근거: spec app: 스키마 생성은 DB 연결 후 connect_forever가 `orders` 테이블을 만든다. 본문 4단계에서는 orders가 orders_tbl에 INSERT한다. 플로우맵에는 이 흐름이 있으나 `connect_forever` 백그라운드 재시도 경로가 없다.)_
- **[식별자]** meta identifiers의 `SCHEMA_LOCK_KEY` — 본문에 advisory lock 스키마 생성 직렬화 규칙을 추가하고, 식별자를 근거와 일치시켜라(`pg_advisory_xact_lock(4102001)`, 코드 상수명은 확인). _(근거: push decisions에는 `SCHEMA_LOCK_KEY`가 있으나 spec app에는 `pg_advisory_xact_lock(4102001)`이다. 본문에서는 이 식별자가 쓰이지 않고 advisory lock 규칙도 없다.)_
- **[누락]** 규칙·한도 / 흐름 — 저장 실패 시 `order_save_failed` 로그와 `payment_id` 기록, 취소 로직 없음을 규칙에 넣어라. _(근거: spec app: 확인 제한 시간은 `/readyz` 커넥션 획득 1초·쿼리 1초. DB 문제는 503, 연결 외 오류는 500. 결제 승인 후 저장 실패 시 `order_save_failed`에 `payment_id`를 남기고 503 또는 500. 본문에는 `order_save_failed`가 식별자에만 있고 설명이 없다.)_
- **[누락]** 규칙·한도 (PAYMENT_TIMEOUT_SECONDS) — 결제 오류 분류(error_type)와 AsyncClient 재사용 규칙을 한 줄씩 추가하라. _(근거: push decisions: `error_type`에 가장 안쪽 원인 이름을 남겨 S13(연결 불가)과 S16(DNS 실패)을 가른다. httpx.AsyncClient 하나를 재사용하며 동기 클라이언트로 바꾸면 이벤트 루프가 멈춘다(S07). 본문에 없다.)_
- **[기타]** 규칙·한도 'DB 연결 재시도…재시작 횟수는 Alert 1이 보는 지표' — 앱이 DB 없이도 뜬다는 점과 재시작을 막으려는 이유를 함께 적어라. _(근거: push decisions는 이유를 'DB가 늦게 떠도 앱이 죽었다 살아나지 않게'로 둔다. 본문 문장은 이 앞부분 이유가 빠져 있어 인과가 약하다.)_
- **[기타]** 규칙·한도 '입력 한도' 및 미합의 절 — 규칙 쪽 한도에 '근거 미확인'을 함께 표시하라. _(근거: push open_questions: 입력 한도의 근거가 입력에 없다. spec app에는 한도 값만 있다. 본문은 값을 규칙으로 적으면서 미합의 절에도 근거 없음을 적어 일관된다.)_
