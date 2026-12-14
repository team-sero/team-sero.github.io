
## 현재 스펙 <!-- spec -->

# schemas/diagnosis.schema.json (고정 가설 추가분)

- 최상위 `hypotheses`(선택): 항목은 category(`deploy_change`|`resource_exhaustion`|`external_dependency`|`code_defect`|`infra_platform`|`other`)와 verdict(`rule_in`|`rule_out`|`cannot_verify`)가 필수다. `causes`·`evidence_links`(link 형식)·`reason` 은 선택이다. additionalProperties false.
- 선택 필드라 예전 진단도 유효하다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #50](https://github.com/team-sero/sero-agent/pull/50) `9f0a15e58b86` — diagnosis.schema.json 에 최상위 hypotheses 배열(범주 판정표)을 추가했다. (결정 배경: `raw/sero-agent/prs/50`)
- 2026-11-05 · [PR #49](https://github.com/team-sero/sero-agent/pull/49) `b8b3851c70ec` — 진단 스키마에 A2 선택 필드 추가(예전 산출물 유효). (결정 배경: `raw/sero-agent/prs/49`)
