# 문제 해결 (G-10)

> 실제로 겪은 문제부터 적는다. 각 항목: **증상 → 원인 → 해결**. "재현 확인"은 이 문서 작성 중(2026-10-09) 다시 실행해 본 것.
> 새 문제를 만나면 같은 형식으로 맨 아래 해당 절에 추가한다.

## 1. 설치

### 1-1. `python3 -m venv .venv` 가 ensurepip 오류로 실패 (작성자 머신, Phase 1)
- 증상: `The virtual environment was not created successfully because ensurepip is not available` / `No module named 'ensurepip'`
- 원인: Ubuntu 시스템 Python 에 `python3-venv`(`python3.10-venv`) 패키지가 없음.
- 해결: `scripts/setup.sh` 가 자동 처리(`venv --without-pip` + `get-pip.py`). 손으로는 [install.md §4](../guide-install/#4-설치--손으로-스크립트가-막힐-때) (b).
  관리자 권한이 있으면 `sudo apt install python3.10-venv` 가 더 간단하다. 재현 확인: 새 clone 에서 setup.sh 가 이 경로로 성공.

### 1-2. get-pip.py 를 받을 수 없음
- 증상: setup.sh 2단계에서 `curl: (6) Could not resolve host` 등, 또는 `curl/wget 이 없어 …`
- 원인: 오프라인·프록시 환경.
- 해결: 프록시 환경변수(`https_proxy`) 설정 후 재실행, 또는 1-1 의 apt 경로. (미확인 — 오프라인 설치는 시험하지 않음)

### 1-3. 새로 설치했더니 패키지 버전이 다름
- 증상: 작성자 환경과 `pip freeze` 가 다름(2026-10-09 새 clone: fastapi 0.143.0, pydantic 2.14.0 — 작성자는 0.142.2, 2.13.5).
- 원인: `pyproject.toml` 은 하한만 고정.
- 해결: 이번 재현에서는 새 버전으로도 check.sh(--full) 가 통과했다([reproduction.md](../guide-reproduction/)). 깨지면
  [install.md §2.1](../guide-install/#21-python패키지-작성자-venv-의-pip-freeze-2026-10-09) 버전으로 맞춘다. 잠금 파일 도입은 **팀 합의 필요**.

### 1-4. `.env` 에 쓴 값이 반영되지 않음
- 증상: `.env` 의 `SERO_STORE_PATH` 등을 바꿨는데 `sero` 명령이 기본 경로(`data/…`)를 씀.
- 원인: `sero` 는 `.env` 를 직접 읽지 않는다(`sero.yaml` + 환경변수만). `scripts/*.sh` 만 `.env` 를 불러온다.
- 해결: `set -a; . ./.env; set +a` 후 `sero` 실행, 또는 스크립트 사용.

## 2. 실행

### 2-1. 포트 충돌 — `sero viz` / `sero serve` 가 바로 종료
- 증상(재현 확인): `ERROR: [Errno 98] error while attempting to bind on address ('127.0.0.1', 8000): address already in use`, 종료 코드 3.
- 해결: `--port 8100` 등 다른 포트. 이미 떠 있는 서버 확인: `ss -ltnp | grep 8000`. 시각화는 서버 하나가 작업 공간 하나를 쓰므로
  같은 작업 공간으로 서버를 두 개 띄우지 않는다(`--workspace` 로 분리).

### 2-2. JS·CSS 를 고쳤는데 화면이 그대로 (Phase 16)
- 원인: 정적 파일 캐시. Phase 16 에서 `/viz/`·`/viz/static` 응답에 `Cache-Control: no-cache` 를 넣어 해결했다.
- 그래도 안 바뀌면: 강력 새로고침(Ctrl+Shift+R), 브라우저 개발자 도구 Network 의 "Disable cache".

### 2-3. 지식 저장소·DB 경로 권한 오류
- 증상(재현 확인): `sero seed` → `PermissionError: [Errno 13] Permission denied: '<경로>'`(트레이스백),
  `sero run --events-db <경로>` → `이벤트 DB 를 열 수 없습니다: … unable to open database file`.
- 해결: `SERO_STORE_PATH`·`SERO_DB_PATH` 를 쓰기 가능한 곳으로. 상대경로는 `sero.yaml` 위치 기준이다 — 다른 디렉터리에서 실행해도 같다.
  실제 `data/` 를 건드리고 싶지 않으면 [TRY_IT.md §0](../guide-try-it/) 처럼 `/tmp/...` 로 돌린다(`check.sh` 는 자동으로 임시 경로 사용).

### 2-4. git 사용자 정보(user.name) 미설정
- 지식 저장소(`GitStore`)는 전역 git 설정을 읽지 않고 author=요청자, committer=`sero-bot` 을 스스로 지정한다
  (`GIT_CONFIG_GLOBAL=/dev/null`) — `git config user.name` 이 없어도 seed·등록이 동작한다.
- 코드 저장소에 커밋할 때는 각자 `git config user.name/email` 이 필요하다(일반 git 규칙).
- git 대신 파일 백엔드: `SERO_STORE_BACKEND=fs`(재현 확인: `sero seed` 생성 8). 자세한 교체 방법은 [README](../agent-readme/#저장소-백엔드-교체).

### 2-5. `scripts/trace.py` 가 사건을 못 찾음
- 원인: `sero run` 은 `--events-db` 가 없으면 이벤트를 메모리에만 둔다.
- 해결: `sero run … --events-db data/demo-out/demo.db` 후 `SERO_DB_PATH=data/demo-out/demo.db .venv/bin/python scripts/trace.py`.

### 2-6. 시각화 개선 루프가 `SKILL_VERSION_EXISTS`(409)로 실패
- 증상(재현 확인): 같은 작업 공간에서 런북을 다시 변환·활성화(→ `sk.pod-restart@1.1.0`)한 뒤 개선 데모를 돌리면
  `sk.pod-restart@1.1.0 가 이미 다른 내용으로 있습니다`.
- 해결: 화면의 [작업 공간 초기화] 또는 `curl -XPOST http://127.0.0.1:8000/viz/workspace/reset`, 서버가 꺼져 있으면 `scripts/reset.sh --viz-only --yes`.

## 3. 개발 과정

### 3-1. 전체 pytest 가 오래 걸림 / 도구 타임아웃
- 실측: 983개(+2 skip), 4분 30초(2026-10-10, 단일 프로세스, CPU 1코어 미만 사용). 에이전트·CI 의 명령 타임아웃을 5~10분으로 잡는다.
- 빠르게 볼 때: `scripts/check.sh`(7초), 바꾼 모듈만 `.venv/bin/python -m pytest -q tests/sero/test_<모듈>.py`.

### 3-2. 작업 중 Claude 사용량 한도(HTTP 429)로 중단 (Phase 5, 11, 15)
- 증상: 구현 에이전트가 도중에 멈춤. Phase 11 은 파일 저장 전이라 처음부터 다시 구현.
- 대응: Phase 를 작게 나누고 중간 산출물을 자주 파일로 남긴다. 재개 전 `git status` 로 남은 파일을 확인한다.
  ([REVIEW_CHECKLIST](../review-checklist/) A-2)

### 3-3. GitHub 에 push 불가
- 원인: 계정 권한이 pull only 였다(2026-10 초). 그동안 로컬 브랜치 `feat/yunjae-runbook-skill-pipeline` 에만 커밋했다.
- 해결(2026-10-22): 권한을 받아 카드별 브랜치로 push 했다. 그 로컬 브랜치는 원격에 없으니 `docs/G-10-install-demo`(스택 맨 위)를 받는다. ([REVIEW_CHECKLIST](../review-checklist/) A-1)

### 3-4. 선택 기능(2차) 오류 메시지 → 원인
| 메시지·증상 | 원인 | 해결 |
|---|---|---|
| `LLMConfigError: 환경변수 ANTHROPIC_API_KEY 가 설정되지 않았습니다` / anthropic 패키지 없음 | `llm.provider: anthropic` 인데 키·SDK 없음. offline 으로 조용히 바꾸지 않는 것이 의도 | `pip install -e '.[llm]'` + 키 설정, 또는 `SERO_LLM_PROVIDER=offline` ([llm-real.md](../guide-llm-real/)) |
| 임베딩 결과 `fallback_reason: extra_missing` / `embed_failed: …` | `local` 인데 `fastembed` 없음·모델 내려받기 실패(오프라인) | `pip install -e '.[embed]'`, 모델을 `model_dir` 로 미리 복사. 폴백(TF-IDF)으로 검색은 계속 동작 |
| `SERO_TELEMETRY_EXPORTER=console` 인데 스팬이 안 보임 | `otel` extra 미설치 → `NoopTracer`(경고 로그에 `sdk_missing`) | `pip install -e '.[otel]'` |
| `env.mode: real` 에서 `URL 은 http(s)://host[:port] 형식` / `자격 증명(user:pass@)` 오류 | 엔드포인트 URL 형식 검증 | 주소만 쓰고 토큰은 `SERO_ENV_*_TOKEN` 환경변수로 |
| `env.gitops.live: true` 에서 ConfigError | 실제 쓰기 경로는 아직 없음(드라이런만) | `live` 를 false 로 — [REVIEW_CHECKLIST](../review-checklist/) R-2 |
| 분기 편집 PUT 이 422 `AUTHOR_INVALID` / `PARAMS_INVALID` | author 에 줄바꿈·백틱·80자 초과, 기준값 문자열에 줄바꿈·백틱 | 한 줄 값으로 (런북 키 라인 주입 방지) |

## 4. 4주차 결함 — **팀 기록 필요** (실환경 항목, 이 머신에서 재현 불가)

카드 G-10 이 지정한 항목이다. 작성자 환경에는 docker·kubectl·kind 가 없어 직접 겪지 않았다 — 겪은 팀원이 증상·원인·해결을 채운다.

| 항목 | 증상 | 원인 | 해결 | 기록자 |
|---|---|---|---|---|
| 이미지 태그 | (팀 기록 필요) | | | |
| flag 이름 불일치 | (팀 기록 필요) | | | |
| Windows 에서 docker subprocess | (팀 기록 필요) | | | |

시뮬레이터 쪽 대비: flag 이름 불일치는 `scripts/check.sh` 의 "flag 키 검증"이 시나리오가 쓰는 키(`paymentFailure` 등)가 `flagd.get_flags`
에 있는지 확인한다. 실 flagd 로 바꾸면 같은 검사가 실제 키와 대조한다(OTel Demo 서비스 코드가 조회하는 키로 다시 확인 필요 — `rb.http-5xx` 미확인 사항).
Windows 는 bash 스크립트(`scripts/*.sh`) 실행 미확인 — WSL2 권장(미확인).

**실환경 연동(2차 Phase 7)**: kind 클러스터·관측 스택·연결 점검(`python -m sero.realenv.check`) 문제는 [realenv.md](../guide-realenv/) §8 표를 본다
(401/403·연결 실패·빈 결과·장애 주입이 되돌려짐 등). 이 머신에서는 실행해 보지 않아 *예상 원인*이다.

### 4-1. 실제 테스트베드에서 겪은 것 (2026-10-22, 작성자 실측)

> 작성자 기계(우분투 22.04.5, docker 29, k3d 5.8.3)에서 [testbed.md §3.4](../guide-testbed/#34-내-기계에-실제-테스트베드를-띄워-재현-k3d-2026-10-22-확인) 절차로 겪은 것.
> 근거 기록: [devlog/v2-p0-card-split.md](https://github.com/team-sero/sero-agent/blob/main/docs/devlog/v2-p0-card-split.md) '실제 환경 재확인'. 해결은 코드·스크립트에 반영된 상태다.
> API 크레딧이 없어 에이전트 경로는 실측하지 못했다 — 에이전트 쪽 증상은 이 표에 없다.

| 증상 | 원인 | 해결 |
|---|---|---|
| 수신기를 켠 지 얼마 안 돼 장애를 냈더니 스킬이 원인을 못 정하고 `escalated`. 게이트웨이에 `gateway_blocked` | 조사 질의 시작 시각은 `RUN_STARTED_AT + 구간` 보다 앞설 수 없다(시험 규칙). 재시작 횟수는 `increase[10m]` 이라 수신기를 켠 지 10분 안에는 질의가 막힌다. 실측은 45초 만에 부하를 줘서 겪었다 | 수신기를 켠 지 10분 뒤, 앞 시나리오가 끝난 지 10분 뒤에 `scripts/testbed/scenario.sh` 를 쓴다. 스크립트가 어기면 `n초 더 기다리세요` 를 내고 종료 코드 3(`FORCE=1` 로 무시 가능, 권장 안 함) |
| 클러스터 안 k6 Job 으로 부하를 줬더니 지표에 k6 이름·이미지가 남아 부하 시험인 게 드러남 | 클러스터 안 파드의 이름·이미지가 수집 지표에 들어간다 | 호스트 docker 의 k6(`grafana/k6:0.54.0`)로 입구 `http://127.0.0.1:8081` 에 건다. 이미 `scenario.sh` 가 그렇게 한다 |
| 조회 도구가 `datasource with UID 'loki' not found` → `unavailable` | 이 테스트베드에는 Loki 데이터 소스가 없다 | 오류가 아니라 **모름(UNKNOWN)** 으로 처리한다(근거도 반증도 아님). `check_logs` 가 `esc_unknown` 으로 빠지던 것은 수정됨. 로그가 필요한 판단은 테스트베드 확장 대기(P3) |
| 앞선 발생의 `resolved` 가 새 `firing` 웹훅에 섞여 와서 사건 구성원이 순서에 따라 달라짐 | Grafana 알림 그룹이 앞선 발생의 resolved 를 남긴다 | 사건 시작 전 `startsAt` 의 resolved 는 구성원으로 넣지 않는다(수정됨). 실측 웹훅 원문은 `tests/sero/fixtures/testbed/live_webhooks_20261020.json` |
| kind 에서 `port-forward` 로 order-api 에 부하를 줬더니 파드 하나만 받음 | `port-forward` 는 서비스 뒤의 파드 하나에만 붙는다 | k3d 의 입구(traefik, `-p 8081:80@loadbalancer`)로 건다. 입구는 두 파드에 나눠 준다 |
| README 의 `READ_RATE=2200` 으로는 CPU 알럿이 안 울림 | 이 기계에서는 파드당 limit 의 약 0.40 까지만 오른다 | `READ_RATE=8000`(스크립트 기본). 기계마다 다르니 부하 1분 뒤 `kubectl top pod -n baemin` 이 1000m 근처가 되게 조절 |
| `ANTHROPIC_API_KEY` 가 없어 에이전트 경로가 안 돎 | 이 기계에는 API 크레딧이 없다 | `--routes auto` 는 키가 없으면 스킬(빠른 경로)만 돈다. 에이전트 실측은 키가 있는 사람이 한다 |

## 5. 알려진 한계 (동작은 하지만 결과 해석에 주의)

[REVIEW_CHECKLIST.md](../review-checklist/) 요약:
- **F-039 (B-1)**: 메모리 누수에 잘못된 조치(limit 상향)를 사람이 승인하면, 재발이 약 20분 뒤라 10분 관찰로는 "복구 성공"으로 판정된다.
- **V-5**(2차 Phase 3 에서 대응): 업로드·초안 출처 스킬은 재변환 PATCH 버전도 실제 재시험 없이 승인되지 않는다. 카탈로그 런북 사본처럼 출처 표시가 없는 런북은 예전 규칙(PATCH 는 replay 불필요) 그대로라, 같은 알럿·같은 프로파일에 둘이 활성이면 여전히 D-2 AMBIGUOUS — 활성화 응답의 `warnings` 로 미리 보인다.
- **V-6**: `catalog/profiles.yaml` 의 프로파일별 자율도(`autonomy`)·한도(`limits`)를 코드가 읽지 않는다 — 프로파일은 스킬 선택에만 영향.
- **V-2**: 시각화 policy-auto 세션은 정책 불허로 approve 강등된 조치를 `viz-auto-approver` 가 자동 승인한다(`auto_approve_downgraded=false` 로 끔).
- 타 담당 카드 스텁(`sero/contracts/*`, `sero/sim/`, `sero/viz/explore.py`)의 결과는 실제 시스템 동작이 아니다 — [README](../agent-readme/#타-담당-스텁과-교체-방법).
