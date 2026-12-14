
## 본문 <!-- body -->

## 무엇을 하나

sero-pm 은 팀이 서로의 코드 관계와 흐름을 이해하도록 돕는 프로젝트 관리 도구다. 각 저장소의 변경을 raw 로 추출하고 knowledge 문서로 재구성한다. 저장소에서 변경이 생기면 `notify-sero-pm.yml` 이 `team-sero/sero-pm` 에 신호를 보내 이 과정을 시작시킨다. 수신 측은 code → raw → knowledge, 사전·사후 영향도를 갱신한다고 설명돼 있다. (⚠확인 필요)

| 구성 요소 | 역할 | 저장소·식별자 |
|---|---|---|
| 변경 신호 워크플로 | main push·PR·이슈 변경 시 sero-pm 에 dispatch 전송 | `.github/workflows/notify-sero-pm.yml`, `repo-changed` |
| 인증 시크릿 | dispatch 전송용 fine-grained PAT | `SERO_PM_DISPATCH_TOKEN` |
| sero-pm 서버 | 로컬 FastAPI 서버. 팀원이 각자 clone 해 실행 | `seropm/server.py` |
| viz 프록시 | `/viz/` 를 선택한 viz 서버로 넘겨 같은 출처 iframe 제공 | `viz_proxy` |
| PR 없는 커밋 추출 | 마지막 추출 이후 묶음 1건으로 raw 화 | `code/<repo>/push_state.json`, `raw/<repo>/pushes/` |
| knowledge | 카테고리마다 overview, 필요 시 하위 문서 | `knowledge/<카테고리>/` |
| 일지 | 팀 공유용 전체 공개 기록 | `journal/`, pm-journal 스킬 |

## 흐름

저장소 변경이 sero-pm 으로 전달되는 길은 하나의 짧은 job 이다. 권한과 실행을 최소로 둬서 신호만 보낸다.

1. 저장소에서 main push, PR 이벤트, 이슈 이벤트가 발생한다. 변경을 감지하는 시작점이다.
2. `notify` job 이 `GH_TOKEN` 존재를 확인한다. 시크릿 등록 전에도 실패 표시가 생기지 않게 하려는 것이다.
3. `gh api repos/team-sero/sero-pm/dispatches` 로 `event_type=repo-changed` 를 보낸다. `client_payload` 는 `repo`, `event`, `action`, `number`, `sha` 이다.
4. sero-pm 이 신호를 받아 raw 추출과 knowledge 재구성을 시작한다. 이 단계는 수신 측 동작이며 이 raw 에서는 확인되지 않는다. (⚠확인 필요)

| 경우 | 결과 | 이유 |
|---|---|---|
| `SERO_PM_DISPATCH_TOKEN` 없음 | `SERO_PM_DISPATCH_TOKEN 없음 — 건너뜀` 출력 후 `exit 0` | 병합 후 시크릿을 등록하는 순서를 허용한다 |
| dispatch 성공 | `repo-changed` 전달 | 정상 경로 |
| dispatch 실패 | 메시지만 남기고 성공 종료 | sero-pm 의 정기 확인(6시간)이 따라잡는다고 본 것으로 추정한다. (⚠확인 필요) |

## 규칙·한도

신호 워크플로는 범위를 좁게 잡았다. 기존 워크플로(`ai-review.yml`, `spec-check.yml`)는 건드리지 않고 새 파일 하나만 추가했다. 아래는 합의된 운영 결정과 워크플로 한도다.

### notify-sero-pm.yml

| 항목 | 값 | 이유·근거 |
|---|---|---|
| `push` | 브랜치 `main` | 기본 브랜치 변경 감지 |
| `pull_request` types | `opened`, `synchronize`, `reopened`, `ready_for_review`, `closed` | `edited` 는 없다 |
| `issues` types | `opened`, `edited`, `closed`, `reopened` | 이슈 변경 감지 |
| `permissions` | `{}` | checkout·코드 실행·PR 코드 읽기 없음. 공격면 최소화 |
| job `notify` | `ubuntu-latest`, `timeout-minutes: 2`, 단계 1개 | 신호만 보내는 job |
| PAT | fine-grained, 대상 `team-sero/sero-pm` 하나, Contents = Read and write | `repository_dispatch` 전송에 필요한 최소 범위 |
| 외부 액션 | 사용 안 함 | 커밋 SHA 고정 대상 없음 |

### 팀 합의(agreed)

| 항목 | 값 | 이유·근거 |
|---|---|---|
| 운영 형태 | 로컬 FastAPI 서버 + git 마크다운 리비전 | viz 내장, 첨부 업로드, git 병합·Actions 필요 |
| LLM | `claude-sonnet-5-5`, effort medium | raw 추출·knowledge 재구성·AI 리뷰 공통. 1차 opus high 는 비용이 컸다 |
| 실험·개발 기록 종류 | 7개: 테스트·조사·복구·트러블슈팅·환경 점검·지표 비교·외부 계약 변경 | `pm.yaml` `experiments.kinds` |
| PR 없는 커밋 | 마지막 추출 이후 묶음 1건(raw-push). 병합 PR 소속 커밋은 제외 | testbed·order-api·payment-mock 은 PR 0건 |
| knowledge 구조 | 카테고리마다 overview 1개. 모듈 묶음 3개 이상이거나 길면 하위 문서 | 빠진 하위 문서는 지우지 않고 retired 리비전 |
| viz 내장 | `/viz/` 같은 출처 프록시, viz 브랜드 줄만 숨김, sero-agent 수정 없음 | embed 모드는 sero-agent PR 이 필요 |
| 일지 | 전체 공개, 개인 메모 분리 없음 | 비밀값·개인정보는 쓰지 않는다 |

## 다른 영역과의 관계

신호 워크플로는 sero-agent 의 다른 워크플로와 독립이다. 같은 파일을 다른 저장소에도 두는 것이 파일 주석상 의도다.

| 영역 | 이어지는 계약(API·이벤트·설정·알럿) | 영향 |
|---|---|---|
| sero-agent 워크플로 | `ai-review.yml`, `spec-check.yml` | 변경 없음. 독립 동작 |
| sero-pm 수신 측 | `repository_dispatch` `repo-changed` | raw·knowledge 갱신 시작 |
| sero-testbed·sero-order-api·sero-payment-mock | 같은 `notify-sero-pm.yml` | 파일 주석상 배치 대상 |
| 설정 | `pm.yaml` `llm.model`, `llm.effort`, `experiments.kinds` | 모델과 기록 종류 결정 |
| viz | `seropm/server.py` `viz_proxy` | 화면 워크플로우 시각화 |

## 미합의·확인 필요

- PR 의 `edited` 이벤트를 뺀 것이 의도인지 누락인지 알 수 없다. 자동 리뷰 지적에 답이 없다. (⚠확인 필요)
- PR 병합 시 `pull_request.closed` 와 main push 신호가 중복된다. sero-pm 이 합치는지 확인되지 않았다. (⚠확인 필요)
- 6시간 정기 확인이 sero-pm 에 구현돼 있는지 확인할 수 없다. (⚠확인 필요)
- 다른 세 저장소에 같은 파일이 배포됐는지 확인되지 않았다. (⚠확인 필요)
- 이 PR 은 카테고리를 추정으로 정했고 카드 번호가 없다. (⚠확인 필요)
- `notify-sero-pm.yml` 은 병합 전 실행되지 않았다. 수신은 sero-pm run `39206687681` 에서 수동 dispatch 로만 확인했다.

## 확인 필요 <!-- questions -->

- PR 의 edited 이벤트를 의도적으로 뺀 것인가, 누락인가?
- PR 병합 시 pull_request.closed 와 main push 신호가 중복되는데 sero-pm 이 중복을 합치는가?
- 6시간 정기 확인은 sero-pm 에 이미 구현돼 있는가?
- 다른 저장소(sero-testbed·sero-order-api·sero-payment-mock)에도 같은 파일이 배포됐는가?
- dispatch 실패 시 성공 처리하는 이유가 PR 에 명시되지 않았다.
