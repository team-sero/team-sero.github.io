
## 현재 스펙 <!-- spec -->

# sero/executor (D-3 A2 추가분)

## 원인 상태(A2-2)
- 조치 실행 성공 + 복구 확인(`action.verified` success) → `remediated`, 근거에 verified 이벤트 링크 추가.
- 활성 포인터에서 꺼낸 스킬(ActiveSkill)의 분기 조건 참 → `confirmed`.
- Skill·dict 를 직접 넘긴 실행(재시험·재생)이나 후보 버전 → `inferred`.
- 복구 여부는 원인 상태가 아니라 closure 가 말한다.
- 알려진 한계: remediated 판정이 실행 전체의 verified·executed 를 보며 원인별 연결은 확인하지 않는다(자동 리뷰 지적, 미반영).

## 원인 위치·영향(A2-4)
- 입력 서비스의 Deployment + 도구 결과에 나온 파드 중 이름 규칙 `<deployment>-<RS 해시>-<파드 해시>` 에 맞는 것을 Pod 으로(최대 `MAX_POD_ENTITIES`=5). 파드 근거 = 처음 나온 tool.result.
- 영향 범위 = `inputs.related_services` 를 candidate 로. 귀속 판단(3단계)은 에이전트 경로 몫.

## 조치안·진단
- `Proposal.cause` 에 진단 원인 코드를 채운다(`diagnosed_cause`). 고른 분기가 하나면 그 원인.
- 진단에 entities·impact 가 있으면 `schema_version=2`, `vocab_version` 은 annotate 결과.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #49](https://github.com/team-sero/sero-agent/pull/49) `b8b3851c70ec` — 캐시 경로 원인 상태 의미 통일, 원인 위치·영향 범위 식별, 조치안 원인 참조 기록. (결정 배경: `raw/sero-agent/prs/49`)
- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — 프로파일 실행 상한·사람의 모드 초과·limits 기본값, cache trace, 진단 record, 스팬·LangSmith (결정 배경: `raw/sero-agent/prs/48`)
