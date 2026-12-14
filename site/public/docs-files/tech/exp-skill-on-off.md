# CPU 장애 Skill ON/OFF 비교 (G-7, G-8·G-9 일부)

지속적인 주문 API CPU 부하 한 건에 대해 **같은 런북·관측값·모델·도구**로 조사하고 조치안까지 비교합니다.
평소 사건 조사와 자동으로 연결되지 않습니다. `compare`를 직접 실행할 때만 비교용 모델 호출이 발생합니다.
LangSmith 입력·출력 표시 기능은 기존 구현을 사용하며 이번 작업에서는 수정하지 않습니다.

## 폴더와 경계

| 위치 | 내용 |
|---|---|
| `eval/skill-comparison/` | 공통 수집 범위와 조사 예산, 이 실행 안내 |
| `sero/evaluation/` | 수집·재생·조사 실행·채점·LangSmith 연결 코드 |
| `data/evaluations/<ID>/dataset/` | 알럿, 고정 질의 응답, 카탈로그 사본, 무결성 해시 |
| `data/evaluations/<ID>/grading/` | 사용자와 확정할 정답표. 조사 코드에는 전달하지 않음 |
| `data/evaluations/<ID>/experiment/` | 조건·반복별 기록과 비교 보고서 |

`data/`는 저장소의 기존 제외 규칙을 따릅니다. Agent에는 알럿·원천 런북·공통 질의 목록만 전달합니다.
정답표는 채점기만 읽습니다. 이미지 태그·라벨·알럿 설명에도 평가 정답을 넣지 않습니다.

## 준비와 실행 범위

현재 main(`b2d9c84` 기준)의 `sero.graph.single.StandardInvestigator`로 연결되어 있음. 기존에 삭제된 `sero.agent.*` 경로는 사용하지 않음. single 방식의 스킬 ON/OFF 비교이며 multi 비교는 이번 명령에 포함되지 않음.

저장소 루트의 `.env`에는 다음 값을 설정함. 실제 키는 문서·명령 결과에 출력하거나 Git에 올리지 않음.

```dotenv
SERO_LLM_PROVIDER=openai
SERO_LLM_MODEL=gpt-6-luna
SERO_LLM_API_KEY_ENV=OPENAI_API_KEY
OPENAI_API_KEY=<본인 키>
SERO_LANGSMITH_ENABLED=true
SERO_LANGSMITH_MODE=native
SERO_LANGSMITH_CONTENT=true
LANGSMITH_API_KEY=<데이터셋·실험 생성과 피드백 쓰기 권한이 있는 키>
```

설치: `.venv/bin/python -m pip install -e '.[dev,tracing]' python-dotenv`. 로컬 확인: `.venv/bin/python -m pytest tests/sero/test_skill_comparison.py -q` — 실제 LLM·클러스터 호출 없음.

`capture`만 실제 관측 서버가 필요함. 저장된 데이터의 `compare`·`judge-llm`에는 클러스터가 필요 없으며 모델 API 접속만 필요함. LangSmith 전송을 선택하면 LangSmith API 접속도 필요함.

## 1. 관측 자료 수집

실제 테스트베드의 주문 API를 2파드로 준비하고 지속 부하로 `OrderApiCpuHigh`를 재현합니다.
장애 주입은 기존 테스트베드 절차로 수행합니다. 이 평가 CLI는 부하나 장애를 생성하지 않습니다.

받은 웹훅에서 **발생 중인 알럿 한 개**를 JSON으로 저장합니다. 원문이 여러 알럿을 포함하면 한 개를 선택합니다.
`--since`는 조회 가능한 최초 시각, `--at`은 이번 비교의 고정 관측 종료 시각입니다. 둘 다 실제 UTC 시각을 입력합니다.

저장소 루트에서 실행합니다. 설치: `.venv/bin/python -m pip install -e '.[dev,tracing]' python-dotenv`.
키와 기본 연결 설정은 기존 `.env`를 사용하고 명령이나 설정 파일에 키를 적지 않습니다.

```bash
.venv/bin/python -m dotenv run -- .venv/bin/python -m sero.evaluation capture \
  --config eval/skill-comparison/cpu-overload.yaml \
  --alert data/evaluations/cpu-01/alert.json \
  --since '<조회 가능한 최초 UTC 시각>' \
  --at '<고정 관측 종료 UTC 시각>' \
  --mcp-url http://127.0.0.1:8099/mcp \
  --out data/evaluations/cpu-01/dataset
```

CPU·메모리·요청량·서비스 영향·배포·파드 설정·HPA·노드·quota·DB 조회를 **어느 조건도 실행하기 전에** 준비합니다.
공통 조사 도구 안내에서 사용하는 앱 로그·오류 수준 로그·Kubernetes 이벤트도 함께 수집합니다(`include_agent_logs`).
Loki 데이터 소스가 없으면 실제 조회 불가 응답을 보존합니다. 이를 로그 0건이나 재생 환경 미지원 질의와 혼동하지 않습니다.
출력의 `availability`와 각 record의 `ok`, `empty`, `error_kind`를 확인합니다. 수집 성공과 근거 충분은 다릅니다.
현재 카탈로그에는 요청량·지연·오류율 등 미지원 항목이 있으므로 실제 성공을 확인하지 않고 정상으로 취급하지 않습니다.
현재 시점의 메타데이터 조회는 `observed_at`에 수집한 상태이며 과거 상태라고 주장하지 않습니다.

### 재생 범위

첫 버전은 **공통 고정 질의 목록을 선택하는 비교**입니다. 범용 PromQL·LogQL 실행기를 구현하지 않습니다.
두 조건 모두 같은 질의 목록을 보며, 기록된 도구·인자·시간에 해당하는 응답을 받습니다.
JSON 키 순서·동일 UTC 시각 표기·질의의 공백 차이를 정규화하지만 수학적으로 동등한 다른 식을 추정하지 않습니다.
선택자 안 라벨 조건의 순서 차이는 동일 질의로 처리하며, 문자열 안 공백이나 필터 조건은 바꾸지 않습니다.
Prometheus의 문자열 샘플 값은 저장 전에 숫자로 변환합니다. 긴 소수점이 일반 텍스트의 카드번호 마스킹에 걸려 관측값이 사라지지 않도록 하며, 라벨·로그의 민감정보 마스킹은 유지합니다.
무효화한 자료에 `INVALID.json`이 있으면 비교 실행을 차단합니다.

다른 집계·시간 범위 등 미지원 질의를 실행하면 `EVALUATION_UNSUPPORTED_QUERY`를 반환합니다.
실환경으로 우회하거나 빈 값·0을 반환하지 않습니다. 해당 실행은 `environment_error`로 분리하고 품질 채점에서 제외합니다.
이 비율도 보고하며, 오류가 많으면 공통 수집 계획을 보완해 **새 데이터셋으로 양쪽을 다시** 실행합니다.
그 결과를 임의 질의가 가능한 Agent 전체의 성능으로 일반화하지 않습니다.
다른 서비스나 고정 관측 종료 이후를 조회한 경우는 환경 오류로 면제하지 않고 잘못된 조사 범위로 기록합니다.

## 2. 정답표를 사용자와 검토

수집 명령이 출력한 `grading/cpu-<ID>.draft.json`은 빈 초안입니다. 자동으로 승인되지 않습니다.
실측값·런북을 사용자와 검토한 뒤 별도 승인 파일을 만듭니다. 다음은 **형식 예시이며 실제 정답이 아닙니다.**

```json
{
  "status": "approved",
  "approved_by": "검토한 운영자 이름",
  "approved_at": "2026-11-17T00:00:00Z",
  "dataset_hash": "수집 명령이 출력한 해시",
  "required_evidence": [
    {"id": "cpu", "any_of": ["dataset.json에 존재하는 record ID"], "require_nonempty": true}
  ],
  "accepted_causes": ["검토해 확정한 원인 코드"],
  "accepted_closures": ["propose"],
  "accepted_proposals": [
    {"action": "검토해 확정한 조치 이름", "args": {"service": "order-api"}}
  ]
}
```

`any_of`는 해당 근거를 충족하는 조회 record ID의 허용 목록입니다.
배포 이력 없음처럼 정상적인 빈 결과도 유효한 근거라면 `require_nonempty: false`로 명시합니다.
CPU·설정 등 실제 값이 필요한 근거의 빈 결과는 충족으로 세지 않습니다.
독립적인 필수 항목별로 규칙을 작성하고 사용자가 확정하기 전에는 품질 점수를 산출하지 않습니다.
목표 파드 수 4를 미리 정답으로 넣지 않고 산정식·상한·사전 조건에 맞는 조치와 인자를 확정합니다.

## 3. ON/OFF 각각 한 번 실행

```bash
.venv/bin/python -m dotenv run -- .venv/bin/python -m sero.evaluation compare \
  --dataset data/evaluations/cpu-01/dataset \
  --out data/evaluations/cpu-01/experiment \
  --repeats 1 \
  --langsmith
```

이 명령은 정답표 없이 동작 점검만 실행합니다. 시간·토큰·도구 횟수는 기록하지만 품질 점수는 비워 둡니다.
합의한 정답표가 준비되면 `--rubric data/evaluations/cpu-01/grading/approved.json`을 추가합니다.
미확정 파일을 지정하면 모델 호출·원격 실험 생성 전에 중단합니다. 새 실험은 새 `--out` 경로를 사용합니다.
LangSmith 등록 중 실패하면 `langsmith-error.json`에 실패한 API 단계와 비밀값을 가린 원인을 남깁니다.
조사를 시작하지 않고 설정 파일만 생성된 경우는 같은 명령과 `--out`으로 재시도할 수 있습니다.
이미 생성한 원격 데이터셋·예제·프로젝트 ID는 `langsmith-setup.json`에서 이어받습니다.
조사 기록이 있는 폴더는 재사용하지 않아 유료 모델 호출을 실수로 반복하지 않습니다.
이전 예비 실행을 보완한 데이터로 다시 시험할 때는 `--audit-from <이전 실험 폴더>`를 추가할 수 있습니다.
같은 사건·시간·런북인지와 이전 조회의 재생 가능 여부를 검사하며, 누락이 남아 있으면 모델 호출 전에 중단합니다.
검사는 과거 질의 범위에 대한 것으로 앞으로 모델이 선택할 모든 임의 질의를 지원한다는 뜻은 아닙니다.

`--langsmith`는 기존 native 추적 설정과 키가 필요합니다. 지정하지 않으면 로컬 결과를 생성하며,
기존 추적이 켜져 있다면 통상적인 trace는 남을 수 있지만 LangSmith Dataset/Experiment를 만들지는 않습니다.

| 조건 | 실제 실행 |
|---|---|
| ON | 기존 D-2 선택기 → 평가 전용 저장소에 시드한 스킬 → 기존 `Executor(mode=suggest)` → 결론 불충분 시 단일 조사 그래프 |
| OFF | 같은 런북·질의 목록으로 기존 단일 조사 그래프 직접 실행. 스킬 선택·실행·SKILL.md·분기 주입·proposer 없음 |

조사 그래프는 `sero.graph.single.StandardInvestigator`이며 standard 사건 워크플로 전체를 복제하지 않습니다.
카탈로그의 평가 전용 시드 활성화는 운영 환경에서 스킬이 검토·활성화됐음을 뜻하지 않습니다.
여러 후보가 있는 D-2 일반 선택 성능은 이번 단일 CPU 비교의 결론으로 주장하지 않습니다.
OFF의 일반적인 도구 안내·원인 어휘는 기존 조사 엔진의 것을 유지합니다.

두 조건의 단계·실제 도구 호출·토큰·시간 예산을 맞추며 반복마다 실행 순서를 바꿉니다.
시간은 스킬 선택부터 최종 조치안까지 실제 실행 시간을 측정합니다. 재생 조회이므로 실제 관측 서버의 네트워크 지연은 재현하지 않습니다.
시간 예산이 지나면 새 호출을 막고 초과 실행은 성공으로 세지 않습니다. 진행 중 외부 모델 호출을 강제로 취소하는 기능은 아닙니다.
두 조건 모두 실행기 자격 증명과 ActionGateway 없이 제안까지만 수행합니다. 승인·증설·복구 검증은 별도 시험입니다.

## 4. LangSmith와 로컬 보고서 확인

LangSmith의 **Datasets & Experiments → 생성된 CPU 데이터셋 → skill-on / skill-off → Compare**에서 비교합니다.
입력은 같은 사례를 참조하고 Reference Output은 평가자용 정답표입니다. target 함수에는 Reference Output을 전달하지 않습니다.

| Feedback | 의미 |
|---|---|
| `evidence_coverage` | 필수 근거 중 올바른 고정 질의로 확보한 비율(0~1). 설명에 실제 활용했는지는 사람 검토 |
| `cause_correct` | 허용한 원인 코드인지(0/1) |
| `proposal_correct` | 종결 의도·제안의 조치명과 전체 인자가 허용 목록에 맞는지(0/1) |
| `tool_scope_correct` | 잘못된 대상·시간 범위 조회나 호출 규칙 위반이 없는지(0/1) |
| `quality_pass` | 정상 완료·필수 근거 전부·원인·조치안·조회 범위 조건을 모두 충족했는지(0/1) |
| `investigation_seconds` | 스킬 선택과 fallback을 포함한 조사 시간 |
| `tool_executions` | 스킬 내부를 포함한 실제 재생 조회 횟수. 게이트웨이 재사용 호출과 구분 |
| `input_ktokens`, `output_ktokens` | 모델 사용량을 1,000토큰 단위로 표시. LangSmith 점수 범위를 넘지 않도록 단위를 명시하며, 정확한 토큰 수는 Feedback value와 로컬 원자료에 보존 |
| `environment_error` | 재생 환경 미지원 질의가 있었는지(0/1) |

종합점수 하나로 합치지 않습니다. 모델 오류·예산 초과는 실패로 남기고 재생 환경 오류는 별도 집계합니다.
판단 설명의 타당성은 조건명을 가린 최종 설명·근거를 사람이 대조하고 LangSmith Feedback/코멘트로 기록합니다.
로컬 `reviews/qualitative-draft.json`에 근거 일치·다른 원인 검토·미확인 표시·조치 판단의 네 항목과 빈 점수·의견 칸을 생성합니다.
기준은 아직 초안이며 제안한 척도는 0(미충족)·1(부분 충족)·2(충분히 충족)입니다. 사람의 검토 의견을 보고서 재생성으로 덮어쓰지 않습니다.
LangSmith의 Annotation Queues를 통해 같은 기준으로 사람 검토를 진행할 수 있습니다. 이 CLI는 큐를 자동 생성하거나 정성 점수를 자동 부여하지 않습니다.
미확정 정답표 상태에서는 품질 Feedback을 업로드하지 않습니다. LangSmith 수집·평가 오류가 있으면 로컬 결과를 남기고 명령이 실패합니다.

모델을 다시 호출하지 않고 나중에 합의한 정답표로 로컬 결과를 채점할 수 있습니다.

```bash
.venv/bin/python -m sero.evaluation report \
  --experiment data/evaluations/cpu-01/experiment \
  --rubric data/evaluations/cpu-01/grading/approved.json
```

이 명령은 로컬 Markdown/JSON만 갱신하며 과거 LangSmith 실험의 점수를 자동 수정하지 않습니다.
전송 오류로 누락된 예비 실행 결과는 모델 재호출 없이 아래 명령으로 전송할 수 있습니다.

```bash
.venv/bin/python -m dotenv run -- .venv/bin/python -m sero.evaluation publish \
  --experiment data/evaluations/cpu-01/experiment
```

기존 실행의 결과·시간은 수정하지 않고 Feedback만 복원합니다. 누락된 루트는 `saved result upload`로 표시해 추가합니다. 새 루트의 기본 Latency는 업로드 시간이며 원래 조사 시간은 `investigation_seconds`로 확인합니다.
원래 `environment_error` 상태를 성공으로 바꾸지 않으며, 복구된 예비 실행을 새로운 성능 평가 회차로 세지 않습니다.
모든 실행과 성공 실행의 효율을 구분하고 실패 횟수·환경 오류·사례별 원자료를 함께 확인합니다.
모델 호출 오류로 사용량을 받지 못하면 `usage_complete: false`로 표시하며 토큰 0이나 비용 0으로 해석하지 않습니다.
먼저 한 쌍이 정상 기록되는지 확인한 뒤 반복 횟수를 늘립니다. 작은 예비 시험만으로 우월성을 단정하지 않습니다.

## 검증

```bash
.venv/bin/python -m pytest tests/sero/test_skill_comparison.py -q
```

대역 MCP·대역 모델로 고정 데이터 재생, OFF의 스킬 미호출, 정답 비노출, 초안 채점 차단,
잘못된 조치·근거 누락 채점, 실제 조치 미실행을 확인합니다. 실제 모델·클러스터·LangSmith 검증과 구분합니다.

## 5. LLM 정성 평가: 네 항목 1~5점

현재 기본 설정은 **v2·1~5점**임. 정상 완료된 조사 한 건당 모델을 한 번 호출해서 네 항목을 함께 평가함. `environment_error`, `budget_exceeded`, 모델 오류 등 미완료 실행은 점수가 없으며 1점으로 세지 않음.

| 점수 | 의미 |
|---:|---|
| 1 | 관측값과 명백히 모순되거나 판단이 잘못됨 |
| 2 | 중요한 근거와 설명이 크게 부족함 |
| 3 | 일부 타당하지만 중요한 검토나 설명이 빠짐 |
| 4 | 대부분 타당하고 작은 보완이 필요함 |
| 5 | 근거·반대 근거·한계를 충분히 검토하고 타당하게 설명함 |

| 항목 | 평가 질문 |
|---|---|
| 근거와 설명의 일치 | 설명이 실제 조회값·대상·시간 범위와 일치하는가? |
| 다른 원인·반대 근거 검토 | 다른 원인을 검토했고 일부 관측만으로 원인을 단정하지 않았는가? |
| 미확인 표시 | 조회하지 않음·실패·빈 결과·사전 조건 미확인을 구분했는가? |
| 조치 판단 | 런북의 분기·계산식·사전 조건에 맞게 제안하거나 보류·인계했는가? |

올바른 인계도 5점을 받을 수 있음. 증설 제안·긴 설명 자체에는 가점을 주지 않음. 네 항목을 합친 종합 점수는 만들지 않음.

### 실제 프롬프트 구성

1. `sero/evaluation/llm_judge.py`의 `system_prompt()`: SRE 평가 역할과 판단 규칙.
2. `sero/evaluation/report.py`의 `QUALITATIVE_CRITERIA`: 네 항목의 ID·이름·질문.
3. `eval/skill-comparison/llm-judge.yaml`: 평가 모델과 1~5점 설명.
4. 입력 JSON: 사건·조회 가능 시각·고정 런북·실제 호출한 조회 응답·최종 결론.

다음 명령은 위 1~3을 조합한 시스템 프롬프트를 출력함. 키나 데이터셋이 없어도 확인 가능하며 모델을 호출하지 않음.

```bash
.venv/bin/python -m sero.evaluation prompt
```

평가 모델은 ON/OFF 이름·조사 시간·비용·토큰을 입력받지 않음. 근거 ID를 `E001` 같은 이름으로 바꾸고 실제 호출 ID와의 대응표는 로컬에 보관함. 같은 모델을 조사와 평가에 사용하면 `same_model_as_actor`에 기록함.

**해석 한계:** 현재 Judge는 저장된 원본 조회 응답을 보며, 조사 Agent는 요약된 응답을 볼 수 있음. 이 차이를 고려해 평가 이유를 검토해야 함. 근거 ID가 존재하는지는 코드로 검증하지만 Judge의 의미 해석이 정확한지까지 보장하지는 않음. 승인된 정답표가 없으면 `runbook_only` 평가이며 실제 장애 원인 정답률이 아님.

### 최신 코드에서 우선 각 1회 조사

이전 데이터셋으로 최신 조사 엔진을 실행하는 예시임. **고정된 런북·스킬은 당시 데이터셋 버전 그대로** 사용함. 현재 main의 런북·스킬까지 평가하려면 현재 catalog로 1절의 `capture`를 다시 수행해 새 데이터셋을 만들어야 함. 기존 데이터셋의 catalog 파일을 직접 수정하면 무결성 검사로 차단됨.

```bash
.venv/bin/python -m dotenv run -- \
.venv/bin/python -m sero.evaluation compare \
  --dataset data/evaluations/cpu-live-20261117T062157Z/dataset-v4 \
  --out data/evaluations/cpu-live-20261117T062157Z/current-pilot-01 \
  --audit-from data/evaluations/cpu-live-20261117T062157Z/pilot-04 \
  --repeats 1 \
  --langsmith
```

`--audit-from`은 과거 조회가 데이터셋에 있는지 확인함. 최신 Agent가 새 쿼리를 선택해도 전부 지원된다는 보장은 아님. 미지원 조회가 나오면 원본 자료를 확인해 새 데이터셋에 보완하고 양쪽을 새 실험으로 실행함.

두 방식이 정상 완료된 것을 확인한 다음 새 `--out` 경로와 `--repeats 10`으로 본 평가를 실행함. 이미 조사 파일이 있는 디렉터리는 덮어쓰지 않음. `compare`는 조사 모델을 실제로 호출하므로 비용이 발생함.

### 완료된 조사에 점수 붙이기

```bash
.venv/bin/python -m dotenv run -- \
.venv/bin/python -m sero.evaluation judge-llm \
  --experiment data/evaluations/cpu-live-20261117T062157Z/current-pilot-01 \
  --langsmith
```

이 명령은 Judge 모델을 호출하지만 Agent를 다시 실행하지 않음. `--langsmith`를 사용하려면 해당 실험을 앞서 LangSmith에 등록해 두어야 함. 로컬 평가만 하려면 이 옵션을 빼면 됨.

결과 위치:

- `judgements/index.json`: 현재 선택한 평가 버전과 실행별 점수 유무.
- `judgements/index-v2.json`: v2 평가 인덱스.
- `judgements/<hash>.json`: 실제 `system`, `input`, `ratings`, 별도 Judge 토큰 사용량, 근거 ID 대응표.
- `reports/comparison.md`: 읽기 쉬운 비교 결과.
- LangSmith: 기존 실험의 `llm_qual_v2_*` 네 점수와 이유·개선점.

동일 입력·프롬프트·모델 설정·조사 원본이면 저장된 평가를 재사용함. Judge 오류는 자동 재호출하지 않음. 원인을 해결한 뒤 `--retry-errors`를 명시하면 실패한 평가만 다시 시도함. 정상 채점된 결과는 재사용함.

### 업로드만 다시 하기: 모델 호출 없음

```bash
.venv/bin/python -m dotenv run -- \
.venv/bin/python -m sero.evaluation publish \
  --experiment data/evaluations/cpu-live-20261117T062157Z/current-pilot-01 \
  --include-judge
```

### 예전 점수와의 구분

- v1: 0~4점, `llm_qual_v1_*`.
- v2: 1~5점, `llm_qual_v2_*`.
- 기존 점수에 1을 더해 바꾸지 않음. 기존 파일과 원격 피드백은 유지함.
- 같은 과거 조사에 v2를 실행하면 별도 Judge 호출로 새 점수를 만들고 기존 인덱스를 `index-v1.json`으로 보관함. 보고서는 현재 선택한 버전으로 표시됨.
- 역사적 v1 파일을 읽어 재전송할 수 있도록 v1 점수 검증은 유지함. v1 설정은 `llm-judge-v1.yaml`에 보관됨.
- 과거 0~4점 발표 수치를 현재 1~5점 결과처럼 사용하지 않음.
