# 실검증 기록 — LLM · 실환경(kind) · OTLP (2026-10-10)

2차 플랜 완료 뒤 사용자가 준비물(Anthropic 키·크레딧, docker)을 갖춰 대기 중이던 실검증 3건을 진행했다.
LLM 상세는 [phase-23 §5](https://github.com/team-sero/sero-agent/blob/main/docs/devlog/phase-23.md), 실환경 버전·수정 표는 [realenv.md §6](../guide-realenv/).

## 결과
| 항목 | 결과 |
|---|---|
| LLM (`claude-sonnet-5-5`) | 분기 초안 3건 채택·5건 검증 강등 / 추출 3/3 / D-3 진단문 closed·recovered |
| 실환경 연결 점검 `70-verify.sh` | PASS 12 · WARN 0 · FAIL 0 (K8s·Prometheus·Loki·Tempo·Argo CD·flagd·불변식) |
| 실환경 D-3 (`scripts/realenv/diagnose.py`, 장애 주입 중) | `rb.pod-restart#branch-oom-leak` · `memory_leak_suspected` · `notify.developer` 드라이런 — 기대와 일치. 복구 검증은 드라이런이라 실패→에스컬레이션(의도) |
| 장애 해제 후 | 재시작 없이 11분 유지, `inv.pod.no-restart-loop` OK |
| OTLP → Tempo | `sero run` 트레이스 조회됨: service `sero-agent`, 스팬 20(루트 1·노드 12·도구 8), trace_id 가 이벤트와 일치 |

## 1) 오류
1. LLM 400 — 크레딧 부족이었는데 오류 메시지에 상태 코드만 있어 원인이 안 보였다.
2. LLM 400 — 최신 모델은 강제 `tool_choice` 를 거부한다. 이어서 구조화 출력 스키마 제약(닫힌 객체 필수, 타입 배열+enum 불가, 유니온 수·복잡도 한도)에 차례로 걸렸다.
3. Loki CrashLoop(읽기 전용 루트에 `/var/loki`), 컬렉터 CrashLoop(docker-compose 판 리시버·옛 이름 `spanmetrics`), `agent` 파드 고착(없는 ConfigMap).
4. **sero 코드 결함** — url 만 환경변수로 준 엔드포인트 절에서 `token_env` 기본값이 사라져 인증 헤더가 빠졌다(K8s 403·ArgoCD 401, curl 은 200).
5. `prom.request_rate` 비어 있음 — span_metrics 간격 약 60초인데 `rate(...[1m])`.
6. 장애 주입 무반응 — flagd 는 ConfigMap 을 init 컨테이너로 복사해 읽는다. flagd 를 재시작하면 반영되지만 서비스들의 flag 스트림이 끊겨 기본값(false)으로 떨어졌다.
7. 누수 상황인데 `cause_unknown` — 내가 한 `rollout restart` 와 컬렉터 설정용 umbrella 앱 sync 가 recommendation 의 "최근 배포"로 잡혀 누수 분기 조건(`deployed_recently == false`)이 막혔다. sero 는 근거가 맞지 않자 추측하지 않고 멈췄다(설계대로).
8. (내 실수) 편집 스크립트에서 빈 문자열 치환으로 `llm.py` 를 망가뜨림 → 커밋 전이라 `git checkout` 으로 복구 후 Edit 로 재적용. ArgoCD 비밀번호가 로그에 남았다고 잘못 보고했다가 정정(스크립트는 확인 명령만 출력).

## 2) 결정사항
- 구조화 출력은 `output_config.format`; **API 전송용 스키마와 로컬 검증용 스키마를 분리**(전송용은 축소, 검증은 원래 스키마).
- 분기 초안 `args` 는 `[{name, value}]` 쌍(이름 enum)으로 받고 복원 — L-5.
- `deploy.history`: 템플릿 동일 RS 는 restart, umbrella 앱 sync 는 RS 기준 — R-8.
- 장애 주입은 flagd-ui 사이드카로 파일 직접 갱신(재시작 없음) — R-8.
- 차트 버전을 버전표에 고정값으로 기록(`*_VERSION`).

## 3) 수정사항
- `sero/contracts/llm.py` (output_config, `_api_schema`, `_api_error_detail`), `sero/convert/branches.py` (`llm_schema`, `pairs_to_args`, `coerce_llm_args`)
- `sero/config.py` (`DEFAULT_TOKEN_ENVS`, `EnvConfig` 검증기), `sero/realenv/normalize.py` (restart·umbrella 판단), `sero/realenv/adapter.py`·`sero/sim/adapters.py` (rate 2m)
- `scripts/realenv/values-loki.yaml`·`values-otel-demo.yaml`·`80-inject-fault.sh`, 새 `scripts/realenv/diagnose.py`
- 회귀 시험: LLM 스키마 4, 분기 쌍 인자 1, 설정 토큰 1, deploy 판단 2

## 4) 알아야 할 개념
- **구조화 출력 vs 강제 도구 호출**: 디코딩 단계에서 JSON 모양을 강제한다. 대신 스키마 표현력 제한이 있어 "보내는 스키마"를 단순하게 만든다.
- **rate 창 ≥ 수집 간격 × 2**: 창 안에 샘플이 2개 이상 있어야 `rate()` 가 값을 낸다.
- **emptyDir + init 복사 패턴**: ConfigMap 을 쓰기 가능한 볼륨으로 복사해 쓰는 앱은 ConfigMap 변경만으로 반영되지 않는다.
- **배포 vs 재시작**: 새 ReplicaSet 이 생겨도 파드 템플릿이 같으면 스펙 변경이 아니다(`kubectl.kubernetes.io/restartedAt`).
- **umbrella 앱**: 여러 서비스를 한 Argo CD 앱으로 묶으면 sync 이력만으로는 어느 서비스가 바뀌었는지 알 수 없다.
