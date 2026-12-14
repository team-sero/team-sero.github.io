# S.E.R.O CLI 시연

실제 알럿 수신 → C-2 스킬 조사 → 운영자 승인 → 파드 수 증가 → 같은 부하에서 복구 확인 → 개선 초안 작성 흐름입니다.

## 코드 위치

- `film_demo.py`: 시연 화면, 승인 입력, 실제 증설, 복구 확인, 개선 초안 저장
- `launch_ai.py`: 조사 엔진과 OpenAI·Grafana MCP 연결
- `c2_skill_agent.py`: 기존 스킬 그래프 실행 및 실제 LLM 설명 연결
- `operator_checks.py`: 조치 실행 전 노드·quota·DB 확인
- `openai_provider.py`: OpenAI Responses API 호출
- `prepare_c2.py`: 촬영용 C-2 카탈로그와 알럿 설정 준비
- `../sero/testbed/recipes.py`: PromQL 구성 및 Mimir 데이터 소스 선택
- `../sero/testbed/mcp.py`: Grafana MCP 호출 클라이언트
- `../catalog/`: 기존 런북·스킬·쿼리 원본

CLI는 루트의 `sero/`, `catalog/`, `scripts/`를 사용합니다.

## 런북과 스킬

이번 시연은 **C-2 CPU·메모리 자원 사용량 대응**입니다. C-1 Pod 재시작 런북을 사용하는 시연과 구분합니다.

| 문서 | 위치 | 역할 |
|---|---|---|
| 시연용 런북 | [rb.resource-usage.md](https://github.com/team-sero/sero-agent/blob/main/demo-cli/catalog-c2-demo/runbooks/rb.resource-usage.md) | 조사 항목과 판단·대응 절차 |
| 시연용 스킬 설명 | [SKILL.md](https://github.com/team-sero/sero-agent/blob/main/demo-cli/catalog-c2-demo/skills/sk.resource-usage/SKILL.md) | Agent에 제공하는 조사 지침 |
| 시연용 실행 그래프 | [skill.yaml](https://github.com/team-sero/sero-agent/blob/main/demo-cli/catalog-c2-demo/skills/sk.resource-usage/skill.yaml) | 실제 조회 단계·조건·조치안 분기 |
| 시연용 조회 레시피 | [recipes.yaml](https://github.com/team-sero/sero-agent/blob/main/demo-cli/catalog-c2-demo/recipes.yaml) | MCP에 전달할 PromQL 및 결과 집계 |

`catalog-c2-demo/`에 위 파일들이 들어 있습니다. `prepare_c2.py`가 루트 `catalog/`를 복사하고 시연 설정을 반영합니다. 준비 시 다시 생성하므로 수정할 기준은 `prepare_c2.py`입니다. 시연에서 사용하는 런북·스킬·레시피는 이 브랜치에 포함합니다. 그 외 생성 카탈로그는 Git 제외 대상입니다.

## 시연 기준

- 초기 주문 API: **2파드**. 승인 후 최대 **4파드**.
- CPU 알럿: CPU limit 대비 **80% 초과, 30초 지속**, CPU 계산은 1분 rate.
- 증설안 계산 목표: CPU 사용률 **40%**, 최대 4개 제한. 40% 도달을 보장하는 설정은 아닙니다.
- 복구 확인: 같은 부하가 계속 실행되는 상태에서 모든 파드 Ready, `/readyz` 200, 관측된 모든 파드 CPU 80% 미만, 알럿 해제를 **60초 유지**하고 주문 생성·조회를 확인합니다.
- 요청량·지연·오류율 데이터가 없으면 미확인으로 표시합니다. 실제 조회 도구는 외부 Grafana MCP이며 Mimir를 조회합니다.

## 준비

1. OrbStack 및 `k3d-sero` 클러스터를 시작합니다.
2. 주문·결제·DB·관측 스택을 준비합니다. 부하 스크립트는 형제 저장소 `sero-testbed/k6/orders.js`를 사용합니다.
3. Grafana `http://127.0.0.1:3000`과 Grafana MCP `http://127.0.0.1:8099/mcp` 연결을 준비합니다. CLI 웹훅 수신기는 실행 중 8010 포트를 사용합니다.
4. 루트 `.env`에 `OPENAI_API_KEY`, Grafana 설정용 `SERO_GRAFANA_ADMIN_PASSWORD`를 설정합니다. 사용자 이름은 `SERO_GRAFANA_ADMIN_USER`로 지정하며 기본값은 admin입니다. 토큰은 기존 `~/.config/sero-testbed/demo_grafana_token`, `demo_mcp_token`을 사용합니다. 키·토큰 값은 문서나 코드에 넣지 않습니다.
5. Grafana에서 주문 API 대시보드의 CPU 패널을 엽니다.

Python 환경을 먼저 준비합니다. CLI는 인프라를 자동으로 시작하지 않습니다.

```bash
python3 -m venv demo-cli/.venv
demo-cli/.venv/bin/python -m pip install -e . python-dotenv
```

## 촬영 순서

저장소 루트에서 실행합니다.

```bash
# 런북·스킬 전체 내용 보기 (부하를 시작하지 않음)
./demo-cli/run --runbook

# 서비스·Grafana·실행 전 조건 점검
./demo-cli/run --check

# 이전 시연에서 4파드로 남았다면 초기 2파드로 복원
./demo-cli/run --reset
# 확인 질문에 restore 2 입력

# 실제 시연
./demo-cli/run --read-rate 6000
```

1. CLI의 녹화 안내에서 녹화를 시작하고 Enter를 눌러 런북을 표시합니다.
2. 다시 Enter를 누르면 수신기를 연결하고 실제 k6 부하를 시작합니다.
3. Grafana 알럿을 수신하면 선택한 스킬·실제 도구 호출·관측 결과·AI 설명을 확인합니다.
4. 증설안이 나오면 대상과 파드 수를 확인하고 **`증설`** 또는 표시된 `approve N`을 입력합니다. 입력 전에는 증설하지 않습니다.
5. 같은 부하에서 CPU 하락과 알럿 해제를 확인합니다. 기준을 만족해야 복구 완료를 표시합니다.
6. 개선 초안 작성 질문에 **`yes`**를 입력하면 실제 LLM이 런북·스킬 Markdown 개선 초안과 diff를 저장합니다. 기존 활성 버전은 교체하지 않습니다.
7. 촬영을 마친 뒤 안내에 따라 Enter를 누르면 부하를 종료합니다. 승인해 늘린 파드 수는 유지하므로 다음 시연 전에 필요하면 `--reset`을 실행합니다.

6000은 요청 목표값이며 머신 성능에 따라 실제 처리량과 CPU가 달라집니다. 조치안이 없거나 복구 기준을 만족하지 못하면 성공으로 표시하지 않고 중단합니다. Ctrl+C로도 종료할 수 있습니다.

## 결과물

실행 기록은 `demo-cli/film-날짜/`에 저장됩니다.

- 조사·조치·승인 기록
- 복구 확인 결과: `recovery.json`
- 개선 초안: `improvement-draft/`의 런북·스킬 Markdown과 `changes.diff`

개선 초안은 기존 실행 버전을 교체하지 않고 별도 파일로 저장됩니다.
