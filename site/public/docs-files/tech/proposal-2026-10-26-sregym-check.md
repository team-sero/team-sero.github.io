# SREGym 사전 확인 (2026-10-26)

> 목적: 실제성 있는 테스트베드로 SREGym 을 쓸 수 있는지, 우리 에이전트를 붙이는 데 무엇이 필요한지 설치 전에 확인한다.
> 방법: 저장소(github.com/SREGym/SREGym, dea6148 2026-10-25)를 받아 **읽기만** 했다. 클러스터·코드 실행 없음.
> 상태: 확인 완료. 붙이는 작업은 별도 플랜(26102604, 대기)으로 한다.

## 1. 확인한 사실

| 항목 | 내용 | 근거(저장소) |
|---|---|---|
| 에이전트 등록 | `agents.yaml` 에 `kickoff_command`(실행 명령)·`kickoff_env`·`install_script` 를 둔다. 기본은 Docker 컨테이너 안에서 실행하고, `container_isolation: false` 면 호스트에서 실행한다(예: tierzero) | `agents.yaml` |
| 문제 정보·단계 | 진행자(conductor) HTTP API: `GET /get_app`(app_name·namespace(s)·descriptions), `GET /status`(stage = diagnosis ｜ mitigation) | `clients/claudecode/driver.py` |
| 제출 | MCP `submit(ans, stage)` — 진단 답과 복구 완료를 단계별로 제출 | `mcp_server/submit_server.py` |
| MCP 전송 | **SSE**(예전 방식: `GET <서버>/sse` + `POST <서버>/messages/`). 서버별 경로 `/kubectl`·`/jaeger`·`/loki`·`/prometheus`·`/submit` | `mcp_server/sregym_mcp_server.py` |
| 도구 | Prometheus `get_metrics(query)`·`get_alerts()` / Loki `get_logs(query, last_n_minutes)`·`get_labels`·`get_label_values` / Jaeger `get_services`·`get_operations`·`get_traces(service, last_n_minutes)`·`get_dependency_graph` / kubectl `exec_kubectl_cmd_safely(cmd)`·`rollback_command`·`get_previous_rollbackable_cmd` | `mcp_server/*.py` |
| kubectl 보호 | MCP 서버가 K8s API 필터링 프록시를 거쳐 kubectl 을 실행한다(부하 발생기·장애 주입 리소스를 숨김) | `sregym_mcp_server.py` |
| 판정자 | `--judge-backend claudecode` 가능 — `CLAUDE_CODE_OAUTH_TOKEN`(구독) | `README.md` |
| 경량판 | 문제 17개, kind(컨트롤 플레인 1 + 워커 3), 최소 8 vCPU·16GB·디스크 100GB | `docs/SREGym-Lite.md` |
| 요구 소프트웨어 | Python 3.12+, Docker, kind, kubectl, **Helm 4.0+**, **uv** | 같은 문서 |
| 호스트 설정 | **`sudo sysctl` 로 inotify 한도 올리기 필요**(`max_user_instances=1024`, `max_user_watches=1048576`) | 같은 문서 |

경량판 17개는 hotel_reservation·social_network·astronomy_shop 앱에 걸친다. 장애 종류는 NetworkPolicy 차단·환경변수 가림·DNS 실패·잘못된 파드 선택·네임스페이스 메모리 한도·Kafka 독 메시지·시크릿 교체 후 오래된 자격 증명·롤링 업데이트 설정 오류·재시도 붕괴 등이다.

## 2. 이 기계 상태

| 항목 | 지금 | 필요 |
|---|---|---|
| CPU·메모리 | 24코어, 30GB(재걸 k3d 테스트베드가 떠 있을 때 13GB 여유) | 8 vCPU·16GB → **SREGym 을 돌릴 때는 k3d 테스트베드를 잠시 멈춘다** |
| 디스크 | 여유 825GB | 100GB |
| docker·kind | 29.1·0.33 | 있음 |
| Helm | 3.22 | **4.0+ 설치 필요**(사용자 폴더) |
| uv·Python 3.12 | 없음 | **uv 설치 → uv 가 Python 3.12 를 받는다** |
| inotify | 기본값 | **sudo 필요 — 사용자가 직접 실행** |

## 3. 우리 에이전트를 붙이려면 (새로 만들 것)

1. **MCP SSE 전송** — 지금 `McpClient` 는 streamable-http 만 지원한다. SSE 수신 연결 + 메시지 POST 를 추가한다.
2. **여러 MCP 서버 + 도구 이름 매핑** — 서버 5개, 도구 이름·인자가 테스트베드 v1 과 다르다. A3 에서 미뤄 둔 "실행 환경 설정"(서버 목록·역할별 허용 도구·조회 규칙)을 이때 만든다.
3. **역할 프롬프트의 도구 안내를 환경별로** — 지금은 테스트베드 v1 도구 형식(`TOOL_GUIDE`)이 고정돼 있다.
4. **kubectl 보호** — `exec_kubectl_cmd_safely` 는 임의 명령이다.
   - 진단 단계: 읽기 명령만(get·describe·logs·top·events)
   - 복구 단계: 가드레일(`guardrails.yaml`) 검사 + 실행 모드·승인(평가용 승인자)을 게이트웨이에서 적용(원칙 4)
5. **드라이버** — `sero` 쪽 실행 명령. 진행자 API 로 문제·단계를 받아 사건을 만들고, 다중 에이전트로 조사한 뒤 진단 답을 `submit` 한다. 복구 단계는 통제를 거쳐 조치하고 `submit` 한다.
   - `container_isolation: false`(호스트 실행)로 시작하면 컨테이너에 우리 패키지와 CLI 인증을 넣는 일을 미룰 수 있다.
6. **LLM** — claude CLI 공급자(플랜 26102603)를 그대로 쓴다. 판정자도 `--judge-backend claudecode`.

## 4. 판단
- 실제성·도구·채점·비교 기준이 모두 있어 **주 테스트베드로 적합**하다.
- 다만 붙이는 데 1~5 를 새로 만들어야 한다(약 4~5 Phase 규모).
- 순서: CLI 공급자(26102603) → 프로파일 상한(26102602) → **SREGym 연동(26102604)**. 26102604 는 설치 전에 사용자의 `sudo sysctl` 실행과 k3d 테스트베드 일시 정지 확인이 필요하다.
