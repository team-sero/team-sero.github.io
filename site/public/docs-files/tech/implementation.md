# sero-agent

AI-assisted incident response with runbook-driven skills and continuous improvement.

S.E.R.O 는 사람이 쓴 **런북**(Markdown)을 실행 가능한 **스킬**(노드·분기 그래프)로 바꾸고, 알럿이 오면 맞는 스킬을 골라
읽기 도구로 원인을 좁혀 가며(가설 보드), 조치안을 사람 승인 또는 정책 자동으로 실행한 뒤 불변식으로 복구를 확인하고,
그 사건 기록에서 런북·스킬의 결함을 찾아 개선안 → 검토 → 재시험 → 적용까지 되돌리는 시스템이다.
이 브랜치(`feat/yunjae-runbook-skill-pipeline`)는 조윤재 담당 카드(C·D-2·D-3·F·G-8·G-10)의 구현과, 그 흐름 전체를 보는
**개발용 워크플로우 시각화**(`sero viz`)를 담는다. 실 Kubernetes·관측 스택 대신 **시뮬레이터**(`sero/sim/`)로 장애를 재현한다.

2차 플랜(`feat/yunjae-runbook-skill-pipeline` 후반)에서 더한 것:
- **Scoutflo SRE Playbooks 가져오기** — K8s Playbooks 232편을 확인 순서·원인별 분기 후보로 정규화(`sero convert`, 시드 `catalog/seeds/upstream/scoutflo/`).
- **분기 초안·편집** — 패턴(결정적) → LLM 초안, 화면·API(`/branches`)·CLI(`sero branches`)로 조건·원인·조치·승인 등급 편집.
- **sandbox 재시험 → 활성화** — 업로드 스킬을 정답 시나리오에 자동 재시험해 통과하면 검토·활성화(`/qualify`).
- **선택 기능** — OpenTelemetry 스팬(`otel`), 실제 텍스트 임베딩(`embed`), 실제 LLM(`llm`), 실환경 읽기 어댑터(kind + OTel Demo, `env.mode: real`).
  전부 기본 꺼짐이고 테스트는 키·모델·클러스터 없이 통과한다. 설정·준비물은 [docs/config.md](https://github.com/team-sero/sero-agent/blob/main/docs/docs/config.md).

## 빠른 시작

```bash
scripts/setup.sh            # venv(ensurepip 없으면 get-pip) → pip install -e '.[dev]' → .env → seed → 시각화 작업 공간 (멱등)
scripts/check.sh            # 동작 확인 약 7초 — 세 신호·flag 키·검증기·일관성·시나리오 1회 (--full: + ruff·node·pytest 약 4분)
.venv/bin/sero viz          # http://127.0.0.1:8000/viz/
scripts/reset.sh            # 시연 후 초기화(확인 프롬프트, --yes 로 생략)
```
요구 사항: Python ≥ 3.10, git, bash, curl/wget(설치 때만 네트워크). docker·kubectl 은 **실환경 모드를 쓸 때만** 필요([docs/realenv.md](https://github.com/team-sero/sero-agent/blob/main/docs/docs/realenv.md)). 자세히 → [docs/install.md](https://github.com/team-sero/sero-agent/blob/main/docs/docs/install.md)
선택 기능 설치: `.venv/bin/pip install -e '.[dev,llm,embed,otel]'` 중 필요한 것만 — 표는 [docs/config.md §2](https://github.com/team-sero/sero-agent/blob/main/docs/docs/config.md#2-선택-설치optional-extras)

## 문서 지도

| 문서 | 내용 |
|---|---|
| [docs/install.md](https://github.com/team-sero/sero-agent/blob/main/docs/docs/install.md) | 요구 사양(실측)·버전 고정표·venv 두 경로·`.env`·비밀값 규칙 |
| [docs/config.md](https://github.com/team-sero/sero-agent/blob/main/docs/docs/config.md) | optional extras(`llm`·`embed`·`otel`)·설정 키/환경변수 전체 표·OTel/임베딩 사용법·**준비되면 할 일** |
| [docs/llm-real.md](https://github.com/team-sero/sero-agent/blob/main/docs/docs/llm-real.md) | 실제 LLM(anthropic) 연동 계약·스모크 절차 (실검증 대기) |
| [docs/realenv.md](https://github.com/team-sero/sero-agent/blob/main/docs/docs/realenv.md) | 실환경(kind + OTel Demo + 관측 스택 + ArgoCD) 준비·실행·검증 체크리스트 (실검증 대기) |
| [docs/demo.md](https://github.com/team-sero/sero-agent/blob/main/docs/docs/demo.md) | 시연 순서: G-1 첫 시나리오(CLI·화면) → 같은 장애·다른 프로파일 → 개선 루프 → 백업, 기대 출력·소요 시간 |
| [docs/viz.md](https://github.com/team-sero/sero-agent/blob/main/docs/docs/viz.md) | 시각화 화면 구성·패널별 개념·화면이 부르는 API |
| [docs/TRY_IT.md](https://github.com/team-sero/sero-agent/blob/main/docs/docs/TRY_IT.md) | 기능별 CLI·API 직접 해 보기 |
| [docs/troubleshooting.md](https://github.com/team-sero/sero-agent/blob/main/docs/docs/troubleshooting.md) | 겪은 문제·해결, 4주차 결함(팀 기록 필요), 알려진 한계 |
| [docs/reproduction.md](https://github.com/team-sero/sero-agent/blob/main/docs/docs/reproduction.md) | 재현 기록 양식 + 기록 |
| [docs/REVIEW_CHECKLIST.md](https://github.com/team-sero/sero-agent/blob/main/docs/docs/REVIEW_CHECKLIST.md) | 권한·사용자 판단·팀 합의가 필요한 항목 |
| [docs/decisions.md](https://github.com/team-sero/sero-agent/blob/main/docs/docs/decisions.md) | 결정 기록(F-/D- 번호) |
| [docs/devlog/](https://github.com/team-sero/sero-agent/blob/main/docs/docs/devlog) | Phase 별 오류·결정·수정·개념, 2차 회고 [plan2-summary](https://github.com/team-sero/sero-agent/blob/main/docs/docs/devlog/plan2-summary.md) |
| [docs/formats/](https://github.com/team-sero/sero-agent/blob/main/docs/docs/formats) | C-6 런북·스킬 형식, 텔레메트리, 비신뢰 입력 감싸기 |
| [docs/reports/](https://github.com/team-sero/sero-agent/blob/main/docs/docs/reports) · [docs/reviews/](https://github.com/team-sero/sero-agent/blob/main/docs/docs/reviews) | 변환 비교·일관성·생성 LOO·결함·개선 루프 리포트, C-1~C-4·D-2 재현 검토표 |

## 카드 ↔ 모듈

| 카드 | 내용 | 경로 |
|---|---|---|
| C-1~C-4 | 런북 4종(Pod 재시작·자원 사용·5xx·배포 실패) + 사람이 쓴 스킬 | `catalog/runbooks/`, `catalog/skills/`, 시드 원문 `catalog/seeds/upstream/` |
| C-5 | 런북 등록·조회·수정 | `sero/runbooks/`, `sero/api/routers/runbooks.py` |
| C-6 | 런북·스킬 형식, 검증기, 조건식 | `schemas/`, `sero/formats/`, `tools/validate.py`, `docs/formats/` |
| C-7 | 런북 → 스킬 변환, 오픈소스 런북 정규화 | `sero/convert/` |
| C-7 (2차) | Scoutflo 가져오기(`scoutflo.py`·`patterns.py`), 분기 초안(`branches.py`)·원인→조치 표(`remedies.py`)·편집(`branch_edit.py`) | `sero/convert/`, `sero/api/routers/branches.py`, `sero branches` |
| C-9 · G-8 (2차) | 업로드 스킬 sandbox 자동 재시험 → 활성화 | `sero/lifecycle/`, `sero/replay/`, `sero/api/routers/qualify.py` |
| C-8 | 런북 신규 생성 | `sero/generate/` |
| C-9 | 스킬 검토·버전·활성 포인터 | `sero/lifecycle/` |
| C-10 | 런북·스킬 일관성 검사 | `sero/consistency/` |
| D-2 | 적용 스킬 선택 | `sero/selection/`, `catalog/context.yaml` |
| D-3 | 스킬 기반 조사 실행 (+ OpenTelemetry 스팬 `tracing.py`) | `sero/executor/` |
| F-1 · F-3 | 운영 지식그래프 · 스킬 관계 | `sero/kg/` (`store.py`, `build.py`, `loaders.py`, `query.py`, `relations.py`) |
| F-2 · F-4 | 사례 탐색(+ 실제 텍스트 임베딩 `embedding.py`) · 지식 staleness | `sero/kg/cases.py`, `sero/kg/embedding.py`, `sero/kg/staleness.py` |
| F-5 · F-6 | 개선점 추출 · 개선안 생성 | `sero/improve/` |
| F-7 | 개선안 검토·승인 | `sero/review/` |
| G-8 | 재시험(기록 재생·재현 실행) | `sero/replay/` |
| F-8 | 판정·적용·복원 | `sero/apply/` |
| G-10 | 설치·실행·시연 문서 | `docs/install.md`, `docs/demo.md`, `docs/troubleshooting.md`, `docs/reproduction.md`, `scripts/{setup,check,reset}.sh`, `scripts/sim_check.py` |
| (시각화) | 워크플로우 시각화 | `sero/viz/` (백엔드), `sero/viz/static/` (화면) |
| (실환경) | 실 읽기 어댑터·Prometheus 불변식·드라이런 조치, kind 구성 스크립트 | `sero/realenv/`, `scripts/realenv/` |
| (공통) | 설정·저장소·CLI·API | `sero/config.py`, `sero.yaml`, `sero/store/`, `sero/cli.py`·`sero/cliutil.py`, `sero/api/` |
| (공통) | 카드별 확장점 — 카드가 CLI 명령·API 서비스·라우터를 스스로 등록 | `sero/plugins/<카드 모듈>.py` (`add_cli`·`build_services`·`routers`·`setup_app`) |

### 변경안 v2 (테스트베드 규격 v1, 2026-10-19)

| 카드 | 내용 | 경로 |
|---|---|---|
| C-6 | 테스트베드 경계 형식: PromQL 최소 파서, v1 호출 규칙, 결과 정규화, 레시피, 가짜 테스트베드(시험용 대역) · 조건식 `known/ceil/floor` · 진단 `closure`·`route` · `rule_violation` · 어휘집 `OrderApi*` 별칭 | `sero/testbed/{promql,rules,normalize,recipes,fake}.py`, `catalog/recipes.yaml`, `catalog/vocab.yaml` |
| C-1 · C-2 | 짧은 재시작 후 자연 회복(조치 없음) · `SeroContainerCpuHigh` 용량 부족(레플리카 증가 상한 4) · 노이즈 unknown 금지 | `catalog/runbooks/`, `catalog/skills/` |
| C-5 | 런북 frontmatter 알럿 별칭 lint(`LINT_ALERT_ALIAS`) | `sero/runbooks/service.py` |
| C-7 | 변환 결과 check → 레시피·unavailable 매핑(`--testbed`), 종결 verify 노드 변환 | `sero/convert/testbed.py`, `sero/convert/build.py` |
| C-10 | 궤적 규격 검사(규격 밖 도구·_meta 누락·시작 하한), verify 노드별 비교 | `sero/consistency/trajectory.py` |
| D-2 | TB-1 Grafana 웹훅 사건 구성원, 조사 경로(cache·agent) | `sero/testbed/webhook.py`, `sero/api/routers/webhooks.py`, `sero/selection/select.py` |
| D-3 | MCP 클라이언트·게이트웨이·실행 문맥(RUN-1)·오케스트레이터·조사 에이전트·마스킹·토큰 예산 | `sero/testbed/{mcp,gateway,env}.py`, `sero/agent/`(루프 엔진 — 삭제됨(S-A2), 표준 엔진은 `sero/graph/`), `sero/executor/masking.py` |
| F-1 | 테스트베드 서비스 토폴로지(관측 불가 외부 의존 포함) | `catalog/topology/testbed.yaml`, `sero/kg/topology.py` |
| G-8 | MVP 판정(정답 은닉 `eval/mvp/answers.yaml`) | `sero/replay/mvp.py`, `docs/reports/G-8-mvp.md` |
| G-10 | 테스트베드 연결·MVP 실행 문서 | `docs/testbed.md` |

### 카드별 브랜치(스택)

카드 브랜치는 main 위에 카드 순서대로 쌓는다(앞 카드 + 자기 카드). 순서:
C-6 → C-1 → C-2 → C-3 → C-4 → C-5 → C-9 → C-10 → D-2 → D-3 → C-7 → C-8 → F-1 → F-3 → F-2 → F-4 → F-5 → F-6 → F-7 → G-8 → F-8 → G-10.
각 브랜치는 그 시점의 파일만으로 `pytest tests/sero` 가 통과한다. PR 은 앞 카드 브랜치를 기준(base)으로 보면 그 카드의 변경만 보인다.

## 타 담당 스텁과 교체 방법

다른 담당 카드가 아직 없어서 **교체 가능한 인터페이스 + 스텁**을 두었다. 각 파일 머리 docstring 에 담당 카드와 교체 방법이 있다.
원칙: 실제 구현이 같은 프로토콜·시그니처를 지키면 호출 쪽 코드는 바뀌지 않고, 스텁은 테스트 더블로 남긴다.

| 스텁 | 담당 카드 | 교체 지점 |
|---|---|---|
| `sero/contracts/tools.py` + `catalog/tools.yaml` | D-1·D-8 (김재걸) | `ToolAdapter.call(tool_id, args) -> dict` 구현, 도구의 `adapter:` 값 |
| `sero/contracts/actions.py` + `catalog/actions.yaml` | E-2 (김재걸) | `ActionExecutor.execute(name, args) -> ActionResult` |
| `sero/contracts/gateway.py` | E-1·E-7·E-9 (김성언) | `ActionGateway` 프로토콜(`request_approval`, `execute`) |
| `sero/contracts/invariants.py` + `catalog/invariants.yaml` | E-9 (김성언) | `SignalSource`(쿼리 키 → PromQL)만 실 Prometheus 로 |
| `sero/contracts/events.py` | B-12 (김성언) | `EventStore` 같은 메서드(append/query/get/count) |
| `sero/contracts/incident.py` | B-10 (김성언) | `IncidentStore.receive/get/list` |
| `sero/contracts/llm.py` | D-9 (김성언) | `AnthropicProvider` 구현 있음(실호출 검증 대기, [llm-real.md](https://github.com/team-sero/sero-agent/blob/main/docs/docs/llm-real.md)). 다른 공급자는 `LLMProvider` 상속 + `register_provider` |
| `sero/contracts/scenarios.py` + `scenarios/*.yaml` | A-8 (김재걸) | 같은 필드(alert·ground_truth·inject·reset) 유지 |
| `sero/contracts/profiles.py` + `catalog/profiles.yaml` | 도메인 프로파일 스키마 (김성언) | `Profile` 모델 (현재 D-2 는 `id` 매칭만 사용) |
| `sero/sim/` | A-2 (실 클러스터·관측 스택) | `sero/realenv/` 에 제안 구현(실검증 대기) — `env.mode: real` 이면 `build_env(config)` 가 실 runner/signal source 를 주입 |
| `sero/viz/explore.py` | D-4 (김재걸) | `Explorer.run(service, namespace, on_step=) -> ExploreResult` |

## 저장소 백엔드 교체

런북·스킬·포인터·검토 기록은 `VersionedStore` 추상화(`sero/store/base.py`) 뒤에 있고, 코드는 Git 을 직접 부르지 않는다.

```yaml
# sero.yaml
store:
  backend: git            # git(기본, GitStore) | fs(FsStore — 디렉터리 + .sero-history 스냅샷)
  path: data/knowledge
```
- 환경변수로: `SERO_STORE_BACKEND=fs SERO_STORE_PATH=/tmp/k .venv/bin/sero seed` (명령별 `--backend`·`--store-path` 도 있음)
- 새 백엔드: `VersionedStore` 를 구현하고 `sero.store.register_backend("이름", factory)` 로 등록 → `store.backend: 이름`.
  두 백엔드 공통 계약 테스트는 `tests/sero/test_store.py`(파라미터화) — 새 백엔드도 여기에 추가한다.
- 백엔드를 바꿔도 기존 데이터는 옮겨지지 않는다 — 새 경로에 `sero seed` 부터 다시 한다(이전 이력 이전 도구 없음).
