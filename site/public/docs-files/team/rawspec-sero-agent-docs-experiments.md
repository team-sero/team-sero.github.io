
## 현재 스펙 <!-- spec -->

# docs/experiments (추가분)

- `mvp-evidence.md`: E1 실험을 실행 전 고정한 설계(조건 cache·agent-ledger·agent-ledger-nop4, 지표, 가설 H-E1a~c, 비용 상한 $3).
- `e1-result.md`: 결과. agent-ledger 6/6, agent-ledger-nop4 3/6(재시작 0/3), cache 6/6 → H-E1a 효과 있음, H-E1b·c 충족. 시나리오당 3회라 유의성 주장 안 함.
- `a2-6-multi-real-llm-20261101.json`: 다중 경로 실제 LLM 재비교 원자료(cpu 통과, restart 실패; 각 1회).
- `collect-efficiency-20261105.json`: 개선 전·후 비교 원자료(단일 2건, `agent-multi-base` 2건, `agent-multi` 2건). 실측 폴더 `data/testbed-live/20261104T155057Z`. `compare_routes.py` 출력이다.
- `collect-efficiency-validate-20261105.json`: 330927f 검증 2차 원자료(단일·다중 × CPU·재시작 4건, 모두 통과, 하한 자르기 1회).

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #51](https://github.com/team-sero/sero-agent/pull/51) `38c0c422eb66` — 수집 효율 비교·검증 원자료 JSON 2개 추가. (결정 배경: `raw/sero-agent/prs/51`)
- 2026-11-05 · [PR #49](https://github.com/team-sero/sero-agent/pull/49) `b8b3851c70ec` — E1 사전 고정 문서·결과, A2-6 다중 경로 실제 LLM 재비교 원자료 추가. (결정 배경: `raw/sero-agent/prs/49`)
