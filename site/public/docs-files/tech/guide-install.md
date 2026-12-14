# 설치 안내 (G-10)

> 대상: 이 저장소를 처음 받은 팀원. 끝까지 따라 하면 `scripts/check.sh` 가 PASS 하고 `sero viz` 화면이 열린다.
> **현재 범위는 시뮬레이터 기준**이다(실 Kubernetes·관측 스택 없이 `sero/sim/` 가 장애·신호를 재현). 실환경(A-2) 전환 시 필요한 것은 §6.
> 실행 순서: [설치(이 문서)](../guide-install/) → [시연](../guide-demo/) → 막히면 [문제 해결](../guide-troubleshooting/) → [재현 기록](../guide-reproduction/)
> 테스트베드(sero-testbed 규격 v1) 연결과 MVP 실행은 [testbed.md](../guide-testbed/).

## 1. 요구 사양

| 항목 | 최소(시뮬레이터 기준) | 실측값(작성자 머신, 2026-10-09) |
|---|---|---|
| OS | Linux / macOS (bash 4+ — `mapfile` 사용) | Ubuntu 22.04.5 LTS, Linux 6.8 x86_64 |
| CPU | 1코어로 동작(테스트는 단일 프로세스) | Ryzen 9 7845HX 24스레드 — 전체 pytest 중 CPU 사용률 54%(1코어 미만) |
| 메모리 | 1 GB 여유 | 전체 pytest 최대 RSS 157 MB, `sero viz` 서버 수십 MB |
| 디스크 | 300 MB | `.venv` 97 MB, 저장소(코드·문서·테스트) 약 8 MB, `data/` 수백 KB(시연 반복 시 증가) |
| 네트워크 | 설치 때만(PyPI, ensurepip 없으면 bootstrap.pypa.io) | 실행·테스트는 오프라인 동작(LLM 기본 offline, JS 라이브러리 벤더링) |
| 필수 도구 | Python ≥ 3.10, git, bash, curl 또는 wget | Python 3.10.12, git 2.34.1 |
| 선택 도구 | node(앱 JS 문법 검사만), 브라우저(시각화) | node v12.22.9 |
| 불필요(시뮬레이터 모드) | docker · kubectl · kind · Prometheus 등 | 설치 안 됨 — 시뮬레이터로 대체. `env.mode: real` 일 때만 필요([realenv.md](../guide-realenv/)) |

소요 시간(실측): `scripts/setup.sh` 새 clone·새 venv 11.5초(pip 캐시 35 MB 가 있던 상태 — 캐시 없는 첫 설치는 네트워크 속도에 따라 더 걸림, 미측정),
재실행 2.5초 ·
`scripts/check.sh` ≈ 7초 · `scripts/check.sh --full` ≈ 4분 · 전체 pytest 983개(+2 skip) ≈ 4분 30초(2026-10-10, 2차 플랜 이후) · 시나리오 1회(`sero run`) ≈ 2초.

## 2. 버전 고정표

### 2.1 Python·패키지 (작성자 `.venv` 의 `pip freeze`, 2026-10-09)

`pyproject.toml` 은 하한만 둔다(`fastapi>=0.110` 등). 아래는 **실제로 테스트를 통과한 조합**이다 — 재현이 안 되면 이 버전으로 맞춘다.

| 구분 | 패키지 | 버전 |
|---|---|---|
| 런타임 | Python | 3.10.12 |
| 런타임 | fastapi / starlette | 0.142.2 / 1.7.0 |
| 런타임 | uvicorn (+ httptools 0.8.0, uvloop 0.23.0, watchfiles 1.3.0, websockets 16.1.1) | 0.54.0 |
| 런타임 | pydantic / pydantic_core | 2.13.5 / 2.46.5 |
| 런타임 | PyYAML | 6.0.3 |
| 런타임 | jsonschema / referencing | 4.26.0 / 0.37.0 |
| 런타임 | markdown-it-py | 4.2.0 |
| 런타임 | python-multipart | 0.0.32 |
| 개발 | pytest | 9.1.1 |
| 개발 | httpx | 0.28.1 |
| 개발 | ruff | 0.16.10 |
| 도구 | pip | 26.2.1 |
| 선택(`.[llm]`) | anthropic | 실호출 검증 완료(1.13, 2026-10-10) — 절차 `docs/llm-real.md` |
| 선택(`.[embed]`) | fastembed | 미설치(`>=0.3` 하한만) — 모델 내려받기 필요, [config.md §4](../guide-config/#4-텍스트-임베딩-f-2-사례-탐색-extra-embed) |
| 선택(`.[otel]`) | opentelemetry api·sdk·exporter-otlp-proto-http | 미설치(`>=1.24`; 간접 의존으로 api 1.45.1 은 이미 있음) — [config.md §3](../guide-config/#3-opentelemetry-스팬-d-3-extra-otel) |

- 간접 의존성: `opentelemetry-api 1.45.1`(fastapi 가 요구), `python-dotenv 1.2.4`(`uvicorn[standard]` 묶음) — sero 코드는 직접 쓰지 않는다.
- **하한만 고정이라 새로 설치하면 더 새 버전이 들어온다**: 2026-10-09 새 clone 재현에서 fastapi 0.143.0, pydantic 2.14.0 /
  pydantic_core 2.50.0, tomli 2.5.0 이 설치됐다(결과는 [reproduction.md](../guide-reproduction/)).
- 같은 조합으로 고정 설치하려면: `.venv/bin/pip freeze --exclude-editable > /tmp/constraints.txt` 를 만든 사람에게 받아
  `pip install -c /tmp/constraints.txt -e '.[dev]'`. (잠금 파일을 저장소에 둘지는 **팀 합의 필요**.)

### 2.2 프런트엔드·시드·LLM

| 항목 | 고정값 | 근거 |
|---|---|---|
| cytoscape | 3.30.2 (sha256 `83e8c54a…`) | `sero/viz/static/vendor/README.md` |
| dagre | 0.8.5 (sha256 `62eb9787…`) | 같은 곳 |
| cytoscape-dagre | 2.5.0 (sha256 `bf70fe40…`) | 같은 곳 |
| kube-prometheus runbooks 원문 | 커밋 `a685d14cf5128bb30e2bf935c3983decd772d885` (2024-10-03) | `catalog/seeds/upstream/kube-prometheus/NOTICE` |
| LLM 공급자 | `offline` (결정적 규칙, 키 불필요) | `sero.yaml llm.provider` |
| LLM 모델 설정값 | `claude-sonnet-5-5` (`anthropic` 선택 시만 사용, 스냅샷 고정 여부 미확인) | `sero.yaml llm.model` |

### 2.3 실환경 도구

> **A-2 확정 전 1차 값.** 이 기계(2026-10-22~23)에서 실제로 쓴 값이다. 팀의 A-2 값이 정해지면 바꾼다([검토 문서](https://github.com/team-sero/sero-agent/blob/main/docs/devlog/v2-p2-review.md) A7).
> 실제 테스트베드 절차는 [testbed.md §3.4](../guide-testbed/#34-내-기계에-실제-테스트베드를-띄워-재현-k3d-2026-10-22-확인), 쓰는 법은 [playbook.md](../playbook/).

| 도구 | 버전 | 확인 명령 / 출처 |
|---|---|---|
| OS | Ubuntu 22.04.5 LTS (`/etc/os-release`) | 작성 의뢰서에는 24.04 라고 되어 있었으나 이 기계에서 확인한 값은 22.04.5 |
| Python (`.venv`) | 3.10.12 | `.venv/bin/python -V` |
| docker | 29.1.3 | `docker --version` |
| k3d | v5.8.3 (`~/.local/bin/k3d`) | `k3d version` |
| 클러스터 이미지 | `rancher/k3s:v1.36.5-k3s1` | `scripts/testbed/up.sh` |
| kubectl (클라이언트) | v1.37.1 (Kustomize v5.8.1) | `kubectl version --client` |
| helm | v3.22.0 | `helm version --short` |
| k8s-monitoring 차트 | 4.5.3 | `scripts/testbed/up.sh` (`--version 4.5.3`) |
| Grafana | 13.2.3 | 테스트베드 기록(`docs/testbed.md` 머리말) |
| mcp-grafana | 2.0.2 (`grafana/mcp-grafana:2.0.2`) | `scripts/testbed/up.sh` |
| 부하 도구 k6 | `grafana/k6:0.54.0` | `scripts/testbed/scenario.sh` |

kubectl 은 클러스터(v1.36.5)보다 한 단계 높다. 이 기계에서는 문제가 없었다.

| 도구 | 상태 (시뮬레이터 모드는 불필요) |
|---|---|
| OpenTelemetry Demo(Helm 차트·이미지 태그) | A-2 확정 후 기입 — 시뮬레이터는 서비스·flag 이름만 흉내 |
| Loki | **이 테스트베드에 없음**([troubleshooting.md §4-1](../guide-troubleshooting/#4-1-실제-테스트베드에서-겪은-것-2026-10-22-작성자-실측)) |
| ArgoCD · flagd | A-2 확정 후 기입 — 조치 이름 `argocd.*`·`pr.*`, 시뮬레이터 `flagd.*` 만 맞춤(D-003) |

## 3. 설치 — 스크립트(권장)

```bash
git clone https://github.com/team-sero/sero-agent sero-agent && cd sero-agent
git checkout docs/G-10-install-demo   # 카드 스택 맨 위(카드 22장 전부). main 에는 아직 없다
scripts/setup.sh          # 여러 번 실행해도 안전
scripts/check.sh          # 동작 확인 — 마지막 줄 "결과: PASS"
```

`scripts/setup.sh` 가 하는 일(단계마다 `==> [n/6]` 출력):

1. Python ≥ 3.10·git 확인 (`PYTHON=python3.11 scripts/setup.sh` 로 인터프리터 지정 가능)
2. `.venv` 생성 — 이미 있으면 그대로 사용. ensurepip 가 있으면 `python3 -m venv .venv`,
   없으면 `python3 -m venv --without-pip .venv` + `get-pip.py` 부트스트랩(§4)
3. `pip install -e '.[dev]'` (`--skip-install` 로 생략)
4. `.env` 가 없으면 `.env.example` 복사(있으면 건드리지 않음)
5. 지식 저장소 seed — `sero seed` (런북 4·스킬 4 → `active@default`; 두 번째부터는 "건너뜀 8")
6. 시각화 작업 공간 준비 — `sero viz --prepare-only` (`data/viz`, 서버는 띄우지 않음)

## 4. 설치 — 손으로 (스크립트가 막힐 때)

```bash
# (a) ensurepip 가 있는 Python (python3 -c 'import ensurepip' 가 오류 없이 끝남)
python3 -m venv .venv

# (b) ensurepip 가 없는 Python (예: Ubuntu 에 python3-venv 패키지 없음 — 작성자 머신이 이 경우)
python3 -m venv --without-pip .venv
curl -fsSL https://bootstrap.pypa.io/get-pip.py -o /tmp/get-pip.py
.venv/bin/python /tmp/get-pip.py
#   (관리자 권한이 있으면 대신 sudo apt install python3.10-venv 후 (a))

.venv/bin/pip install -e '.[dev]'          # 선택 기능: '.[dev,llm,embed,otel]' 중 필요한 것 (docs/config.md §2)
cp -n .env.example .env
.venv/bin/sero seed
.venv/bin/sero viz --prepare-only
```

## 5. 설정·비밀값 규칙

> 모든 설정 키·환경변수 표와 선택 기능(extras) 안내는 **[config.md](../guide-config/)** 가 단일 출처다. 아래는 핵심 규칙과 자주 쓰는 키만.

- 우선순위: **코드 overrides > 환경변수 `SERO_*` > `sero.yaml` > 기본값**. 상대경로는 `sero.yaml` 이 있는 디렉터리(또는 `SERO_ROOT`) 기준.
- `.env.example` = 키 이름과 **예시값만**(커밋 대상). 실제 값은 `.env`(`.gitignore` 에 있음 — 커밋되지 않음)에만 쓴다.
- **주의: `sero` 명령은 `.env` 를 직접 읽지 않는다.** `scripts/*.sh` 는 `.env` 를 읽어 *아직 설정되지 않은* 변수만 export 한다.
  손으로 `sero` 를 부를 때는 `set -a; . ./.env; set +a` 로 먼저 불러온다. (자동 로딩을 넣을지는 **팀 합의 필요**)

| 키 | 기본/예시값 | 의미 | 비밀 |
|---|---|---|---|
| `SERO_ROOT` | (생략 = `sero.yaml` 위치) | 프로젝트 루트 | |
| `SERO_STORE_BACKEND` | `git` | 지식 저장소 백엔드 `git` \| `fs` | |
| `SERO_STORE_PATH` | `data/knowledge` | 지식 저장소(자체 git repo) | |
| `SERO_DB_PATH` | `data/sero.db` | 이벤트·사건·KG SQLite | |
| `SERO_LLM_PROVIDER` | `offline` | `offline` \| `anthropic` | |
| `SERO_LLM_MODEL` | `claude-sonnet-5-5` | `anthropic` 일 때 모델 | |
| `ANTHROPIC_API_KEY` | (빈 값) | `anthropic` 일 때만 필요 | **예** |
| `SERO_EXECUTOR_MODE` | `approve` | 조치 실행 모드 기본값 `suggest` \| `approve` \| `policy-auto` | |
| `SERO_CONSISTENCY_BLOCK_APPROVE` | `true` | C-10 일관성 error 시 C-9 승인 거부 | |
| `SERO_CATALOG` · `SERO_SCHEMAS` · `SERO_SCENARIOS` | `catalog` · `schemas` · `scenarios` | 디렉터리 위치 | |
| `SERO_TELEMETRY_EXPORTER` · `SERO_EMBEDDING_PROVIDER` · `SERO_ENV_MODE` 외 | `none` · `tfidf` · `sim` | OTel 스팬·임베딩·실환경 선택 — [config.md §5](../guide-config/#5-설정-키환경변수-표) | |

- 스크립트 전용 변수: `PYTHON`(setup 의 기준 인터프리터), `SERO_VENV`(기본 `.venv`). 시각화 작업 공간은 환경변수가 없고 `sero viz --workspace`·`sero.yaml viz.workspace` 로만 바꾼다.
- 비밀값을 로그·이슈·커밋에 붙이지 않는다. 키가 없으면 LLM 기능은 offline 규칙으로 동작한다(테스트도 키 없이 통과).

## 6. 실환경(A-2)으로 전환할 때 필요한 것 (미확인 — 시뮬레이터 기준 문서)

> 2차 Phase 7 에서 실 읽기 어댑터·드라이런 조치·kind 구성 스크립트를 *작성*했다(실행 검증 대기): **[realenv.md](../guide-realenv/)** 가 사전 준비(docker 설치 명령 포함)·실행 순서·검증 체크리스트를 다룬다.
> 설정 키: `SERO_ENV_MODE`(sim|real)·`SERO_ENV_{KUBERNETES,PROMETHEUS,LOKI,TEMPO,ARGOCD}_URL`·`SERO_ENV_KUBERNETES_CA_FILE`·`SERO_ENV_ARGOCD_APP`, 토큰(비밀)은 `SERO_ENV_{K8S,PROM,LOKI,TEMPO,ARGOCD}_TOKEN`. 아래 목록은 그 이전의 일반 전환 항목이다.


이 문서의 절차는 실클러스터에서 **실행해 보지 않았다**. 전환 시 할 일:
- §2.3 버전 고정표 채우기(A-2 실측값), 요구 사양에 클러스터 노드 사양 추가
- 도구 어댑터: `catalog/tools.yaml` 의 `adapter: sim` → 실 어댑터(D-1·D-8 담당), `scripts/sim_check.py` 의 `build_sim()` runner 교체
- 조치 실행: `sero/contracts/gateway.py`·`actions.py` 스텁 → E-1/E-7 실제 구현(GitOps PR·ArgoCD)
- 시나리오 주입·초기화: `scenarios/*.yaml` 의 `inject`/`reset` → A-8 실제 주입 스크립트(flagd 변경·이미지 교체 등)
- 비밀값: kubeconfig·Grafana/ArgoCD 토큰 등의 키 이름을 `.env.example` 에 추가(값은 `.env`)
