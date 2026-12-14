
## 현재 스펙 <!-- spec -->

# sero/formats (C-6 고정 가설 추가분)

## diagnosis.py
- `CategoryVerdict`: category, verdict(rule_in|rule_out|cannot_verify), causes, evidence_links, reason. extra 는 금지한다.
- `Diagnosis.hypotheses`(고정 가설 범주 판정표, 에이전트 경로). `to_dict()` 는 비어 있으면 키를 싣지 않는다.

## cause_vocab.py
- `CATEGORIES`(5종), `OTHER`="other", `CATEGORY_LABELS`, `CATEGORY_OF`(원인 코드 → 범주), `NO_ACTION_CAUSES`={transient_restart}.
- `category_of(code, stated)`: 어휘 표가 우선이고, 어휘 밖 코드는 분석이 적은 범주가 유효할 때만 쓴다. 없으면 None.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #50](https://github.com/team-sero/sero-agent/pull/50) `9f0a15e58b86` — 진단에 hypotheses(CategoryVerdict)를 추가했다. cause_vocab 에 가설 범주 표, 조치 불필요 원인 집합, 범주 조회 함수를 추가했다. (결정 배경: `raw/sero-agent/prs/50`)
- 2026-11-05 · [PR #49](https://github.com/team-sero/sero-agent/pull/49) `b8b3851c70ec` — Entity·Affected·Impact 모델, 진단 A2 의미 검사 3종, cause_vocab 모듈 추가. (결정 배경: `raw/sero-agent/prs/49`)
- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — record_diagnosis 공통 기록 경로 추가 (결정 배경: `raw/sero-agent/prs/48`)
