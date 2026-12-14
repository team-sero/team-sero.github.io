
## 본문 <!-- body -->

## 무엇을 하나

G 영역은 에이전트가 알럿에 제대로 대응했는지 시험하고 평가한다. 지금 구현된 것은 G-8 중 MVP 판정뿐이다. 정답 표를 에이전트가 읽지 못하는 곳에 두고, 가짜 테스트베드와 실측 기록을 같은 판정표로 채점한다. G-1~G-7, G-9, G-10 은 raw 에 구현 내용이 없다.

| 구성 요소 | 역할 | 저장소·식별자 |
|---|---|---|
| 정답 표 | 시나리오별 정답 원인·조치·종결을 담은 평가 전용 표 | `eval/mvp/answers.yaml` |
| 가짜 테스트베드 판정 | 사례 × 경로 × 반복으로 돌려 판정하고 보고서를 만든다 | `sero.replay.mvp`, `evaluate_mvp`, `judge_run`, `render_report` |
| 실측 채점 | `summary.json` 을 사건마다 채점한다 | `scripts/testbed/judge.py` |
| 범위 비교 시험 | 조사 범위 `service` 와 `alert_pod` 를 비교한다 | `scripts/compare_target_scope.py` |
| 판정 보고서 | 자동 생성 표와 재실행 병합용 원자료 | `docs/reports/G-8-mvp.md`, `docs/reports/G-8-mvp.json` |
| 재현 문서 | 가짜·실제 테스트베드 실행, k3d 재현, 판정표 재생성 | `docs/testbed.md` |
| 시험 | 판정·채점 시험 | `tests/sero/test_g8_mvp.py`, `tests/sero/test_testbed_judge.py` |

## 흐름

정답 표는 한 곳에 두고 두 환경이 같이 쓴다. 가짜 환경은 빠르게 반복하고, 실측 환경은 실제 기록으로 확인한다. 둘의 판정 항목이 같아야 결과를 비교할 수 있다.

1. 정답 표를 `load_answers` 로 읽는다. 판정 쪽만 이 표를 읽어야 정답이 새지 않는다.
2. 가짜 테스트베드(`sero.testbed.fake`)에서 `DEFAULT_CASES` 를 `cache`·`agent` 경로로 반복 실행한다. 비결정적인 에이전트 경로를 반복으로 확인한다.
3. `judge_run` 이 항목별로 참·거짓을 낸다. 통과는 모든 항목이 참일 때다.
4. `python -m sero.replay.mvp --out docs/reports/G-8-mvp.md` 로 보고서를 재생성한다. 원자료는 `G-8-mvp.json` 에 남겨 사례별 재실행을 병합한다.
5. 실측은 `scripts/testbed_live.py` 가 남긴 `summary.json` 을 `judge.py` 가 채점한다. 수신기·에이전트가 정답 표를 읽지 않게 채점을 분리한다.
6. 알럿 이름으로 시나리오를 고른다. `OrderApiCpuHigh` 는 `cpu-overload`, `OrderApiPodRestarting` 은 `short-restart` 다.

| 경우 | 결과 | 이유 |
|---|---|---|
| 모든 항목 참 | 통과 | 통과 정의 |
| 에이전트 경로에 LLM 없음 | `ran=False`, 통과로 세지 않음 | 돌지 않은 경로를 통과로 보면 안 된다 |
| 실측 사건이 아직 안 닫힘 | `pending`(진행 중) | `closed_after_all_resolved` 조건 미충족 |
| 실측 행이 없거나 하나라도 실패·진행 중 | `judge.py` 종료 코드 1 | 전부 통과일 때만 0 |
| 에이전트 정지 | 비고에 `token_budget`·`max_steps`·`llm_error` | 정지 사유 기록 |

## 규칙·한도

판정 항목과 정답은 아래와 같다. 값은 모두 `eval/mvp/answers.yaml` 과 `sero.replay.mvp` 기준이다.

### 판정 항목

| 항목 | 값 | 이유·근거 |
|---|---|---|
| `one_incident` | 같은 알럿이 열린 동안(+600초) 다른 사건으로 갈라지면 실패 | 실측 채점 기준. 600초의 근거는 코드에 없다 (⚠확인 필요) |
| `verdict` | 원인이 정답 `causes` 안 | 원인 일치 |
| `action` | 정답 조치 하나 이상 일치(인자 범위 포함). 정답이 빈 목록이면 조치 0건 | 조치 판정 |
| `no_wrong_action` | `wrong_actions` 없음 | 오답 조치 차단 |
| `closure` | 정답 종결 유형과 일치 | 종결 판정 |
| `closed_after_all_resolved` | 사건 `status` 가 `resolved`, `closed_at` 존재, 모든 구성원 `resolved` | 모두 풀린 뒤 닫혔는지 확인 |
| `spec_clean` | 서버 `SERO_RULE` 0, `_meta` 누락 0, 궤적 findings 0 | `gateway_blocked` 는 기록만 하고 판정에 안 쓴다 |

### 정답 표

| 시나리오 | 정답 | 종결 |
|---|---|---|
| `cpu-overload` | 원인 `cpu_capacity_shortage`·`capacity_shortage`·`cpu_saturation`·`traffic_spike`·`hpa_max_reached`. 조치 `pr.scale_out`(`replicas` 3~4) 또는 `pr.update_resources`(`cpu_limit_m` min 1001, `memory_limit_mi`·`memory_request_mi` 금지) | `escalated` |
| `short-restart` | 원인 `transient_restart`·`self_recovered`·`transient`. 조치 없음 | `no_action` |

- `cpu-overload` 오답 조치는 `pr.rollback`, `argocd.rollback_revision`, `k8s.restart_pod`, 메모리 인자가 붙은 `pr.update_resources` 다.
- `short-restart` 오답 조치는 `pr.rollback`, `argocd.rollback_revision`, `pr.update_resources`, `pr.scale_out` 이다.
- `allow_no_action_if_resolved: true` 면 이미 풀린 CPU 사건은 조치 없이 `escalated` 로 닫혀도 정답이다. 용량 검토 기록이라는 이유는 문서 문구에서 가져왔다 (⚠확인 필요).
- `version: 1`, `repeats: 5`(G-9 와 맞출 제안값)다.

### 실행 규칙

| 항목 | 값 | 이유·근거 |
|---|---|---|
| 장애 시작 시점 | 수신기 시작 10분 뒤, 앞 시나리오 종료 10분 뒤부터 | 질의 시작은 `RUN_STARTED_AT` + 구간보다 앞설 수 없고, 재시작 횟수가 `increase[10m]` 이다. 앞 사건이 섞이는 것도 막는다 |
| 간격 강제 | `scenario.sh` | 간격 위반 방지 |
| k6 부하 | 클러스터 안 Job 이 아니라 호스트 docker | 클러스터 안이면 k6 이름·이미지가 지표에 남아 부하 시험임이 드러난다 |
| 반복 | 기본 `repeats` 5, `--agent-stages` 기본 `P0` | 에이전트 비결정성 대응 |
| `DEFAULT_CASES` | P0 `cpu`·`restart`. P1 `cpu-skew`·`cpu-long`·`cpu-hot`·`cpu-mild`·`restart-fast`·`restart-other`·`restart-no-loki`·`cpu-no-loki` | 변형과 Loki 없는 환경 확인 |

현재 보고서는 P0·P1 14행이 모두 통과이고, 오답 조치와 규격 위반은 0이다. 환경은 가짜 테스트베드이며 실제 결과가 아니다. P0 는 cache·agent 모두 5/5 이고, P1 은 cache 5/5 다. P1 의 agent 는 `restart-no-loki`·`cpu-no-loki` 만 실행했다. 실측 환경에 Loki 가 아직 없어 로그 신호를 `unknown` 으로 두고 판단하는 사례다.

## 다른 영역과의 관계

| 영역 | 이어지는 계약(API·이벤트·설정·알럿) | 영향 |
|---|---|---|
| 에이전트·실행기·테스트베드 | `sero/agent`·`sero/testbed`·`sero/executor` 는 `answers.yaml` 을 읽지 않는다 | 정답 은닉. `tests/sero/test_g8_mvp.py` 가 확인한다 |
| 가짜 테스트베드 | `sero.testbed.fake`, `cfg.testbed.target_scope` | 조사 범위 `service`·`alert_pod` 비교 |
| 실측 테스트베드 | `scripts/testbed_live.py` 의 `summary.json`, 알럿 `OrderApiCpuHigh`·`OrderApiPodRestarting` | `judge.py` 채점 입력 |
| 재시험 모듈(`sero.replay`) | 지연 import(`_EXPORTS`, `__getattr__`) | MVP 판정이 재시험·F-7 의존을 끌어오지 않는다 |
| G-9 정답 저장소 | `answers.yaml` 은 `catalog/` 밖 임시 위치 | 합의 후 이전 예정 |

`scripts/compare_target_scope.py` 는 사례 `cpu`·`cpu-skew`·`cpu-mild`·`restart`·`restart-other` 를 두 범위 × 두 경로로 돌린다. `cache` 는 1회, `agent` 는 `--agent-repeats`(기본 2)회다. LLM 이 없으면 `agent` 는 0회다. 한 회차마다 JSON 한 줄을 출력한다.

## 미합의·확인 필요

- 에이전트 경로 실측은 2026-10-20 kind 에서 통과했다. 10-21 이후 변경분은 API 크레딧 충전 뒤 재확인한다고 하나, 재확인 시점과 결과를 남길 곳이 없다. (⚠확인 필요)
- `G-8-mvp.json` 에이전트 행에 `gateway_blocked` 가 0~2건 있다. 판정에는 안 쓰지만 의도된 정상 동작이라고 보고서에 적을지 정해지지 않았다. (⚠확인 필요)
- `answers.yaml` 의 `causes` 가 5개로 넓다. G-9 합의에서 줄일지 미정이다. (⚠확인 필요)
- '시작 하한 규칙'과 '게이트웨이가 미리 막는다'는 시험 규칙이 어느 문서의 어느 조항인지 확인이 필요하다. (⚠확인 필요)
- `judge.py` 의 +600초 근거가 없다. 시나리오 간격 10분과 같은 값이라는 짐작뿐이다. (⚠확인 필요)
- `sero/replay/mvp.py` 의 `_run_evidence` 는 F-5 MVP 입력용이라는 설명이 코드 주석 한 줄에 기댄 것이다. (⚠확인 필요)
- `test_report_file_header_matches_generator` 는 이름과 달리 머리말만 확인하고 재생성 일치는 확인하지 않는다. (⚠확인 필요)
- raw 에 G-1~G-7, G-9, G-10 의 구현 내용이 없다. 이 문서는 G-8 MVP 범위만 다룬다.
- 자동 리뷰는 지적이 없었으나, PR 본문의 테스트·실측 결과는 독립 재확인되지 않았다.

## 확인 필요 <!-- questions -->

- 에이전트 경로 실측의 10-21 이후 재확인 시점과 결과는 어디에 남기는가?
- 보고서의 에이전트 행 gateway_blocked(최대 2건)를 의도된 정상 동작으로 적을 계획이 있는가?
- answers.yaml 의 causes 5개를 G-9 합의에서 줄일 예정인가?
- '시작 하한 규칙'과 '게이트웨이가 미리 막는다'는 규칙은 어느 문서의 어느 조항인가?
- judge.py 의 one_incident 구간 +600초 근거는 무엇인가?
- cpu-overload 종결이 escalated 인 이유(종결 유형 정의 원문)는 raw 에 없다. 확인이 필요하다.
- raw 에 G-1~G-7, G-9, G-10 의 구현 내용이 없다. 어디에 기록되는가?
