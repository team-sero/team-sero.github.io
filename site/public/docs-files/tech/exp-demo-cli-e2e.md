# demo-cli 기반 실제 장애 E2E — 우리 에이전트로 원인 규명 → 승인 → 증설 → 복구 확인

플랜 `26110601-demo-cli-agent-e2e` (2026-11-06~07, 조윤재). 원본 demo-cli(김성언 8231219, C-2 스킬 그래프 + OpenAI)를
Linux k3d 테스트베드와 우리 에이전트 경로(단일·다중, claude CLI sonnet)로 바꿔 실제 CPU 알럿에서 끝까지 돌렸다.

실행: `SERO_GRAFANA_ADMIN_PASSWORD=… SERO_DEMO_PREAPPROVED='조윤재|…' demo-cli/e2e_linux.sh single|multi`
(원복 `… reset`, 사전 점검 `… check`). 기록은 `demo-cli/film-<시각>/`(gitignore).

## 결과 요약

| 회차 | 모드 | 원인 | 조치 제안 | 승인·실행 | 복구 | 막힌 이유 → 수정 |
|---|---|---|---|---|---|---|
| 2 | 단일 | — | — | — | — | 구독 세션 한도(도구 0회) → 한도 문구 분류 `f9e42a4` |
| 3 | 단일 | cpu_capacity_shortage | 없음(인계) | — | — | ceil(2×0.9987÷0.4)=5 > 상한 4 → SKILL.md 일반 규칙대로 인계 |
| 4 | 단일 | cpu_capacity_shortage | 없음(인계) | — | — | 시연 프로파일에 자르기 문장 추가(`477e7e5`)해도 인계 |
| 5 | 단일 | cpu_capacity_shortage | scale_out 3 | 가드 중단 | — | 목표 0.6(`06b3c8b`)으로 제안 도달, 실행 직전 알럿 pending 이라 중단 → `9dd9993` |
| **6** | **단일** | **cpu_capacity_shortage** | **scale_out 4** | **사전 위임 승인 → kubectl scale** | **성공** | — |
| 7 | 다중 | cpu_limit_saturation_sustained_load (confirmed) | 없음(인계) | — | — | 조치 통로 없음·절차 잘림·기각권 범위 → `fef4b5d` |
| 8 | 다중 | — | — | — | — | 15분간 알럿 firing 0회(rate[1m] 외삽 착시) → `c51a268` |
| **9** | **다중** | **cpu_capacity_shortage (confirmed, 대안 2개 반증 기각)** | **scale_out 4** | **사전 위임 → kubectl scale** | **성공** | 종결 판정이 실행기 기록을 안 봄 → `df16812` |
| 10 | 단일 | — | — | — | — | 토큰 예산 150k 를 8단계(161k)에서 넘어 결론 없이 정지 → E2E 단일 예산 300k |
| **11** | **단일** | **cpu_capacity_shortage** | **scale_out 4** | **사전 위임 → 실행** | **성공** | 종결 확인: 수신기 '판정 대기' → 실행기 remediated/recovered |

### 6회차 (단일, run-0e72e7f708) — 전 구간 성공

- 16:33:00 알럿 → 도구 6회(Prometheus 5·어노테이션 1, 1회는 게이트웨이 시작 하한 차단) → 16:33:45 진단.
- 근거: 2/2 파드 CPU 0.9986·0.9989, CFS 스로틀 0.78~0.83, 재시작 0, 메모리 limit 의 9.5~9.8% 평탄, 배포 어노테이션 없음 →
  `branch-cpu-capacity`. 제안 `pr.scale_out` replicas=4 (ceil(2×1.0÷0.6)), '사전 확인 미완료' 명시. unknown(요청량·지연·오류율·노드·quota·DB)을 근거로 쓰지 않음.
- 근거 지표: 인용 5, dangling·wrong_type·prior_run·stale 0. 토큰 89.6k.
- 사전 위임 승인(조윤재, `via=pre_delegation`) → 대상 동일성 확인 → `kubectl scale --current-replicas=2 --resource-version=…`.
- 복구: 같은 부하에서 Ready 4/4, readyz 200, CPU 0.28~0.52, 알럿 inactive 60초, 주문 생성·조회 201/200 PAID.
  `incident_record.recovery.outcome = recovered`, `action.requested → approved → executed → verified(success)` 가 같은 approval_hash 로 묶임.
- 개선 초안: "증설 후 전/후 스냅샷·부하 동일성 대조" 절 제안(검토·재시험 필요, 실행 버전 유지).
- 관찰: 새 파드에 부하가 늦게 붙음(초기 0.18 → 1~2분 뒤 0.4~0.6). k6 keep-alive 연결이 기존 파드에 묶인 것으로 추정(미확인).

### 7회차 (다중, run-b8066d0e14)

- 수집기 3(workload·deploy_config·dependency) → 분석기 → 반증기. 도구 17회(3회 시작 하한 차단), 증거 17개.
- 가설 2개: `cpu_limit_saturation_sustained_load`(지지) / `uneven_load_or_scale_event_across_pods`(**반증기가 기각** — "추가 파드가
  생기기 전 16:31~33 에도 포화, 사라진 뒤 16:39~42 에도 다시 포화"). 직전 회차의 파드 흔적을 근거로 다른 가설을 걸러낸 것은 반증 역할이 실제로 동작한 사례.
- 조치 없음: 분석기의 원인명이 자유 문자열이라 스킬 분기(`branch-cpu-capacity` → `act_scale_out_cpu`)와 이어지지 않아 "조치 제안 없는 잔여 원인"으로 인계.
- 토큰 345k — 수집기 290k(84%), 분석기 17k, 반증기 39k.
- 알럿이 16:41 resolved → 16:42 firing 으로 깜박여 사건이 2개(INC-001·002)로 나뉨.

## 고친 것 (커밋)

| 커밋 | 내용 |
|---|---|
| `f9e42a4` | claude CLI "You've hit your session limit" 를 사용량 한도로 분류 |
| `477e7e5` | 시연 프로파일에 CPU 용량 부족 분기 자르기 문장 (그래프와 맞춤) |
| `06b3c8b` | 목표 사용률 `SERO_DEMO_TARGET_UTIL` (시연 기본 0.4 유지, E2E 0.6 = 원 카탈로그 값) |
| `4320265` | 웹훅 시각 소수 초 9자리(Grafana resolved) 파싱 — Python 3.10 `fromisoformat` 은 3·6자리만 |
| `9dd9993` | 실행 전 가드가 알럿 `pending` 도 활성으로 인정 (CPU ≥ 0.8 조건·복구 판정은 그대로) |
| `1d60153` | `action.*` 를 승인·실행·복구 판정 직후 실제 시각으로 (6회차엔 끝에 같은 시각으로 남아 incident.closed 뒤에 놓임) |

## 추가 수정 (2026-11-07 후반)

| 커밋 | 내용 |
|---|---|
| `fef4b5d` | 다중: 분석 역할이 참고 절차·조치 목록을 받아 가설별 조치 후보를 내고, 통제가 confirmed 원인 것만 등록부로 검사. `SKILL_MD_MAX` 9000(단일·다중). `testbed.veto_scope` incident(기본, F-079)/cause |
| `c51a268` | CPU 측정 창 `SERO_DEMO_CPU_WINDOW`(E2E 2m) — 원시 카운터 기울기 0.998~0.999 일정, 수집 간격 11~29초라 rate[1m] 이 0.69↔0.998 착시 |
| `df16812` | 알럿 해제 때 종결 판정이 실행기 기록(action.executed·verified)을 따름. 실행기가 action.verified 와 함께 incident.closure 기록 |
| (이번) | 실행기 프로세스에서 `incident.closure` 종류 등록·종결 단계 멱등. E2E 단일 예산 300k |

11회차 종결 이벤트: 18:12:00 수신기 `incident.closure`(closure 없음, recovery unverified, "실행기 복구 판정 대기") → 18:12:17 `action.verified success` →
18:12:45 실행기 `incident.closure`(remediated, recovered). 마지막 이벤트는 실행 중 종류 미등록 오류로 빠져, 고친 뒤 같은 실행기 단계를 다시 불러 남겼다(시각이 28초 늦음).

## 남은 문제

1. ~~다중 조치 연결~~ — `fef4b5d` 로 해결(9회차 성공).
2. ~~수신기 종결 vs 외부 실행기~~ — `df16812` 로 해결(11회차 확인).
2-1. **단일 에이전트 토큰** — 단계마다 이력 전체를 다시 보내 비용이 단계 수에 따라 커짐(단계당 13k→20k). 예산 임박 시 결론 단계·오래된 관측 요약은 LangGraph 리팩토링 계획(26110701)에 넣음.
3. **문서·그래프 규칙 불일치** — `sk.resource-usage` 에서 상한 초과 시 인계(SKILL.md) vs 자르기(시연 skill.yaml). 원 카탈로그는 0.6·자르기 없음 (REVIEW_CHECKLIST V2-T22).
4. **수집기 토큰 비중 84%** — 다중 모드 비용의 대부분. 수집기 도구 결과 요약·중복 조회 억제 검토.
5. **부하 출렁임** — 6000 rps 에서 CPU 0.6↔1.0, 알럿 깜박임 → 사건 분할. 시험 재현성에 영향.
6. LangSmith 업로드(프로젝트 `sero-agent`)는 이번 회차에서 화면 확인 안 함(미검증).

## 원복

- order-api 2/2 (`e2e_linux.sh single reset`), 부하 컨테이너 없음, 알럿 규칙 for=1m·연락처 sero-webhook → :8010 (백업에서 복원, 백업 파일 삭제됨).
- `demo-cli/catalog-c2-demo` 는 실행마다 덮어써지므로 `git checkout -- demo-cli/catalog-c2-demo` 로 되돌림.
