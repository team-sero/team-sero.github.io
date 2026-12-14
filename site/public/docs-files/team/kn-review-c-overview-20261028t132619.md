
## body <!-- body -->

전반적으로 근거와 잘 맞지만, 승인 해시 구성과 C-3 조치 분류 등 일부 서술이 근거와 어긋나거나 확정처럼 쓰였다. 또한 C-4 원인 조건과 시드 승인 이유 등에서 근거와의 차이가 있다.

- **[근거 없음]** 규칙·한도 > 카탈로그 런북·스킬 > '스킬 공통 한도 (sk.http-5xx, sk.deploy-failure)' — '공통'을 '두 스킬 공통'으로 한정하거나 나머지 스킬 한도는 미확인으로 표기. _(근거: specs/catalog__skills 에 sk.http-5xx·sk.deploy-failure 한도가 동일하게 있음. 그러나 sk.pod-restart·sk.resource-usage 한도는 근거에 없음. 문서는 두 스킬에만 한정해 맞게 썼으나 '스킬 공통'이라 표현함.)_
- **[미합의를 확정으로]** 흐름 > 7. recheck 문구와 규칙표 '시드 승인' — 흐름·시드 표에도 'B-7 결정 대기' 표시를 붙임. _(근거: prs/42: 시드 자동 승인은 B-7 결정 대기, role 폴백은 B-4 결정 대기. 문서 '시드 승인' 행은 '방식은 B-7 대기'로 적어 대체로 맞지만 흐름 3번·시드 표에서 reviewed→active 자동 승급을 확정 동작처럼 서술.)_
- **[누락]** 규칙·한도 > 일관성 검사 / 궤적 — 궤적 행에 run_id 없는 호출이 검사에 포함되는 알려진 결함을 한 줄 추가. _(근거: specs/sero__consistency: run_id가 있고 다른 호출은 제외하며 값이 없는 호출은 포함(알려진 결함). 문서는 미합의 절에만 적고 규칙표 궤적 행에는 없음.)_
- **[누락]** 규칙·한도 > 카탈로그 런북·스킬 > C-4 — 복원 진입 조건(deployed_recently, 이전 RS Ready)과 원인 코드 두 개를 핵심 정책으로 짧게 추가. _(근거: specs/catalog__runbooks: 클러스터 원인 분기는 quota_exceeded/cluster_capacity_shortage로 나뉘고 notify 두 노드(act-notify-quota, act-notify-capacity)가 있으며, 새 리비전 복원 조건에 deployed_recently == true 등이 필요함. 문서는 '새 리비전만 문제일 때'로만 요약.)_
- **[플로우]** 메타 flow — cons→lc(ok 시 source_changed 해제) 엣지 추가 검토. _(근거: 본문 흐름 7(recheck)과 consistency_gate 승인 게이트는 lc→cons 로 있으나, 시드가 SkillLifecycle을 거쳐 reviewed·active로 올리는 흐름(seed→lc)은 있고 recheck 후 source_changed 해제(cons→lc) 방향은 없음.)_
