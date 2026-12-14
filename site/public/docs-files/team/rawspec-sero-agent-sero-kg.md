
## 현재 스펙 <!-- spec -->

# sero/kg/context.py

- `service_context(graph, service, *, namespace="otel-demo", store=None, recent_cases=5, recent_changes=5)`: 서비스 노드가 없으면 `GraphError`.
- 절: relations(callers·callees, 근거 엣지), owners, baselines(F-4 `reviews/knowledge/baselines`, 서비스 파일만), drift, changes(최근 배포 커밋·PR), incidents(최근 사건과 원인·결과 요약).
- 기록이 없는 절은 `recorded: False`(없었다가 아니라 모른다).
- 읽기 전용. 그래프·저장소에 쓰지 않고 정답·정책 파일을 읽지 않는다.
- `render_service_context` 는 조직 맥락 Markdown 을 만들고 기록 없는 절은 `_기록 없음(모름)_` 으로 표시한다.
- 기존 `investigation_scope`·`service_owners`·`config_drift`·`suspect_commits`·`load_cases` 를 재사용한다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — 서비스 조직 맥락 조회 service_context 추가 (결정 배경: `raw/sero-agent/prs/48`)
