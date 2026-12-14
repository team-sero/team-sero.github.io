
## 현재 스펙 <!-- spec -->

# docs/formats/telemetry.md 추가분

- 1-1 실행 문맥 확장: trace 속성 표, 실행 문맥 필수 유형, `resolve_route` 규칙, `run.started` payload, 저장(가상 생성 칸·`<db>.truth.db`).
- 1-2 스팬 트리와 LangSmith 규칙(내용 속성 조건, `agent_endpoint`).
- 5절 이벤트 표에 `diagnosis.revised`, `mcp.called`/`mcp.result`(output·output_sha256·output_ref) 추가, cache 이벤트 trace 에 route=cache.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — telemetry.md 에 실행 문맥·스팬 절 추가 (결정 배경: `raw/sero-agent/prs/48`)
