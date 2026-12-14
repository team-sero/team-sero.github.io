
## 현재 스펙 <!-- spec -->

# sero/convert/patterns.py (추가분)

- 어휘 `CAUSES` 에 사람이 쓴 스킬의 원인 코드 6개를 추가: `cpu_capacity_shortage`(별칭 cpu_saturation), `transient_restart`(transient_pod_restart), `cluster_capacity_shortage`, `config_reference_missing`, `app_cache_growth`, `cascading_failure`(cascade).
- 새 코드는 탐지 단서(pattern)를 비워 어휘 판정용으로만 쓴다. 런북 변환의 원인 탐지·조치 규칙 결과는 바뀌지 않는다(`missing_config` 별칭 가로채기 때문에 Scoutflo 분기 7개가 조치를 잃었던 문제를 막음).
- `META_CAUSES` = {unknown, multiple_causes} — 표지 코드는 어휘 안으로 본다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #49](https://github.com/team-sero/sero-agent/pull/49) `b8b3851c70ec` — 원인 어휘에 스킬 원인 6개와 META_CAUSES 추가. (결정 배경: `raw/sero-agent/prs/49`)
