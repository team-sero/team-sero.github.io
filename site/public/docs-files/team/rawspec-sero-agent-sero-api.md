
## 현재 스펙 <!-- spec -->

# sero/api 추가분 — 생성 라우터 (C-8)

## `POST /generate/runbook`
요청(`extra=forbid`): `alert`(필수, 1자 이상), `service`(기본 `*`), `namespace`(기본 `otel-demo`), `profile`(기본 `default`), `severity`(기본 `warning`), `cause`(선택), `store`(기본 false).

- `store=false`: 초안 텍스트·`provenance`·`unverified`·검토 항목·근거 요약을 돌려준다. 저장하지 않는다.
- `store=true`: `propose_runbook` 실행. 응답에 `proposal`(id, 스킬 draft 버전, `blocked`)을 추가한다.
- 생성 거부(형식 위반·지어낸 출처)는 422, 본문 `{"detail": {"code", "message", "issues", "review_items"}}`.

## 근거 원천
- 사건: `app.state.events`(없으면 생략).
- 문서: 저장소 `runbooks/` + `<catalog>/seeds/upstream`.
- 이웃: `app.state.neighbors` 가 있으면 그것, 없으면 활성 스킬.
- 생성기: `app.state.generator` 가 있으면 그것, 없으면 `config.llm.provider`(offline 기본).

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #53](https://github.com/team-sero/sero-agent/pull/53) `08637c6b9dcf` — POST /generate/runbook 라우터 추가. (결정 배경: `raw/sero-agent/prs/53`)
- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — POST /runs 에 mode_override_reason·actor 추가 (결정 배경: `raw/sero-agent/prs/48`)
- 2026-10-27 · [PR #44](https://github.com/team-sero/sero-agent/pull/44) `0a8382cc58db` — POST /select, POST /webhooks/grafana, GET /testbed/incidents, GET /testbed/incidents/{id} 추가. (결정 배경: `raw/sero-agent/prs/44`)
- 2026-10-27 · [PR #43](https://github.com/team-sero/sero-agent/pull/43) `7d5c44c6c636` — POST /consistency 라우터 추가. 스킬 라우터의 recheck·승인 게이트가 C-10 결과를 쓴다. (결정 배경: `raw/sero-agent/prs/43`)
- 2026-10-27 · [PR #42](https://github.com/team-sero/sero-agent/pull/42) `395767e61ecf` — /skills 라우터 추가(목록·활성·분류·버전·이력·검토·활성화·폐기·재검사). 기존 /runbooks 엔드포인트는 그대로. (결정 배경: `raw/sero-agent/prs/42`)
- 2026-10-27 · [PR #41](https://github.com/team-sero/sero-agent/pull/41) `c74d7c1d8098` — /runbooks 라우터 추가: validate·등록·조회·검색·수정·이력. (결정 배경: `raw/sero-agent/prs/41`)
