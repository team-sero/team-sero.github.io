
## 현재 스펙 <!-- spec -->

# sero/testbed (D-3 추가분)

## gateway.py
- `reuse`(기본 True): 같은 run_id·도구·인자로 성공한 호출은 서버를 다시 부르지 않고 앞 결과(같은 호출 ID)를 돌려준다.
  - `mcp.reused` 이벤트(call_id·tool·caller·role·step)를 남긴다. trace 는 앞 호출의 것을 쓴다.
  - bind·as_role 사본이 같은 `_reuse_cache` 를 공유해 역할끼리 겹치는 조회도 한 번만 한다.
  - 재사용도 역할 권한을 지난다(`_role_allows`). 역할 밖 도구, `require_role` 인데 역할이 없는 경우는 재사용하지 않는다.

## normalize.py
- 집계형 LogQL(`count_over_time` 등) 응답은 줄 대신 `series`(labels·points)·`empty`·`logql_metric: true` 로 정규화한다. 예전에는 값을 버리고 '내용 null 줄'로 남겼다. 줄 조회는 그대로다.

## recipes.py
- reducer `field_value_count`(Output.value), `match_count`·`match_any`(Output.pattern, 대소문자 무시)를 추가했다.
- `field_counts` 등 줄 필드는 JSON 필드를 먼저 읽고 없으면 Loki 스트림 라벨(level·reason)을 읽는다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #50](https://github.com/team-sero/sero-agent/pull/50) `9f0a15e58b86` — 게이트웨이가 같은 실행·도구·인자의 성공 호출을 재사용한다(mcp.reused). 집계형 LogQL 결과를 series 로 정규화한다. 레시피 reducer 3종과 Loki 라벨 필드 읽기를 추가했다. (결정 배경: `raw/sero-agent/prs/50`)
- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — 게이트웨이가 trace·관측값·호출 완결성·require_role 을 기록한다 (결정 배경: `raw/sero-agent/prs/48`)
- 2026-10-27 · [PR #44](https://github.com/team-sero/sero-agent/pull/44) `0a8382cc58db` — IncidentBook·parse_webhook 등 Grafana 웹훅 사건 구성원 장부 신규(B-10 실제 구현 전 스텁). (결정 배경: `raw/sero-agent/prs/44`)
