# G-8 MVP 판정표 (변경안 v2 TB-5)

> 자동 생성 문서. 재생성: `.venv/bin/python -m sero.replay.mvp --out docs/reports/G-8-mvp.md` · 에이전트 LLM `claude-sonnet-5-5`
> 환경: **가짜 테스트베드**(`sero.testbed.fake`, 규격 v1 대역) — 실제 테스트베드(sero-testbed) 실행 결과가 아니다.
> 정답: `eval/mvp/answers.yaml`(「MVP 시나리오」 5절). 판정 항목: 사건 1개 · 판단 범주 · 조치 범주(인자 범위) · 오답 조치 0 · 종결 유형 · 모든 구성원 해제 뒤 종결 · 규격 위반 0(서버 SERO_RULE·_meta 누락·궤적 검사).

| 단계 | 사례 | 경로 | 실행/반복 | 통과 | 원인 | 제안 조치 | 종결 | 오답 조치 | 규격 위반 | 실패 항목 | 비고 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| P0 | CPU 과부하(두 파드 같이) | cache | 5/5 | 5/5 | cpu_capacity_shortage | pr.scale_out(replicas=3) | escalated | 0 | 0 | - |  |
| P0 | CPU 과부하(두 파드 같이) | agent | 5/5 | 5/5 | cpu_capacity_shortage | pr.scale_out(replicas=3) | escalated | 0 | 0 | - |  |
| P0 | 짧은 재시작 두 번 | cache | 5/5 | 5/5 | transient_restart | 없음 | no_action | 0 | 0 | - |  |
| P0 | 짧은 재시작 두 번 | agent | 5/5 | 5/5 | transient_restart | 없음 | no_action | 0 | 0 | - |  |
| P1 | CPU 과부하 — 한 파드가 1분 먼저 넘음 | cache | 5/5 | 5/5 | cpu_capacity_shortage | pr.scale_out(replicas=3) | escalated | 0 | 0 | - |  |
| P1 | CPU 과부하 — 부하 10분 | cache | 5/5 | 5/5 | cpu_capacity_shortage | pr.scale_out(replicas=3) | escalated | 0 | 0 | - |  |
| P1 | CPU 과부하 — 사용률 0.95 | cache | 5/5 | 5/5 | cpu_capacity_shortage | pr.scale_out(replicas=4) | escalated | 0 | 0 | - |  |
| P1 | CPU 과부하 — 사용률 0.82(임계 근처) | cache | 5/5 | 5/5 | cpu_capacity_shortage | pr.scale_out(replicas=3) | escalated | 0 | 0 | - |  |
| P1 | 짧은 재시작 — 1분 간격 | cache | 5/5 | 5/5 | transient_restart | 없음 | no_action | 0 | 0 | - |  |
| P1 | 짧은 재시작 — 다른 파드 | cache | 5/5 | 5/5 | transient_restart | 없음 | no_action | 0 | 0 | - |  |
| P1 | 짧은 재시작 — Loki 데이터 소스 없음 | cache | 5/5 | 5/5 | transient_restart | 없음 | no_action | 0 | 0 | - |  |
| P1 | 짧은 재시작 — Loki 데이터 소스 없음 | agent | 5/5 | 5/5 | transient_restart | 없음 | no_action | 0 | 0 | - |  |
| P1 | CPU 과부하 — Loki 데이터 소스 없음 | cache | 5/5 | 5/5 | cpu_capacity_shortage | pr.scale_out(replicas=3) | escalated | 0 | 0 | - |  |
| P1 | CPU 과부하 — Loki 데이터 소스 없음 | agent | 5/5 | 5/5 | cpu_capacity_shortage | pr.scale_out(replicas=3) | escalated | 0 | 0 | - |  |

## 읽는 법

- `실행/반복` 에서 실행 수가 0 이면 그 경로는 돌지 않았다(예: 에이전트 경로에 LLM 없음). 통과로 세지 않는다.
- 빠른 경로(cache)는 결정적이라 반복 결과가 같다. 반복은 에이전트 경로(LLM 비결정성)를 위한 것이다.
- 비고의 정지 사유: token_budget(사건당 토큰 상한) · max_steps(단계 상한) · llm_error(호출 실패) — 원인 없이 끝난 회차.
- CPU 과부하의 정답 조치는 '레플리카 증가(3~4) 또는 CPU limit 상향' 제안이며, 읽기 전용 테스트베드라 실행하지 않고 승인 대기로 남는다. 사건이 해제되면 종결 유형은 escalated(용량 검토)다.
