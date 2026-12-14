# S.E.R.O 배정 카드 작업 세부사항 (C·D·F·G)

Oct 3, 2026 · @yunjae CHO

## 요약과 결정 요청

C-1·C-4는 kube-prometheus 공식 런북, C-2는 OTel Demo 공식 시나리오를 시드로 쓸 수 있고, C-3(5xx)는 공개 런북이 없어 재구성해야 한다. 형식은 "런북(마크다운) → 스킬(Agent Skills 폴더 + 그래프 YAML)" 2층으로 나누고, 런북의 지식(프로파일·불변식·장애 패턴)은 스킬 밖 지식베이스로 분리한다. 순서는 팀 결정대로 "런북 → 스킬 → KG"이며, KG는 문서에서 추출하지 않고 스킬 실행 기록으로 키우는 경험 그래프로 둔다. C 카드 외에 D-2·D-3, F-1\~F-8, G-8·G-10의 작업 세부사항도 이어서 정리했다.

| # | 결정할 것 | 선택지 | 권장 | 이유 |
| --- | --- | --- | --- | --- |
| D1 | 런북 조치 절의 표현 | 아키텍처 그림의 kubectl·HTTP API·등록 Action / 설계안 v2의 GitOps PR → ArgoCD sync | v2 기준(PR 템플릿 이름)으로 쓰되, MVP 시연용 등록 Action은 같은 이름 체계로 매핑 | 그림과 v2가 충돌. 4주차 구현은 docker compose 직접 실행이라 셋 다 다름 |
| D2 | 런북 원본 저장소 | Git / DB | Git (C-5 API는 그 위 얇은 계층) | 버전·리뷰·출처 추적이 PR로 해결되고 C-9와 같은 흐름 |
| D3 | 스킬 1개의 범위 | 알럿 1개 단위 / 원인 카테고리 단위 | 알럿 1개 단위 + 공통 단계는 공유 노드 | kube-prometheus·SkillForge(하위 시나리오 단위)와 일치, 알럿에서 바로 매칭 가능 |
| D4 | 분기 조건 표현 | 근거 신호에 대한 조건식 / GraphSkillEvo식 자연어 "Use when" | 조건식 (자연어 설명 병기) | C-10에서 기계적으로 비교 가능. 참고 논문에 없는 우리 선택이라 근거는 약함 |
| D5 | Skill 스키마 담당 경계 | 설계안 v2는 Skill 스키마 v1을 김성언에게 배정 / 보드는 C-6을 조윤재에게 배정 | 팀 회의에서 경계 확정 | 중복 작업 위험 |
| D6 | KG의 출처와 용도 (순서는 런북 → 스킬 → KG로 확정) | 문서에서 추출한 그래프 위에서 추론 / 실행 기록으로 만든 경험 그래프로 스킬·조치 후보 선택 | 실행 기록 기반 | 최근 연구(SkillGraph, HiSkill)는 실행 기록으로 그래프를 키우고 선택·검색에 씀. Bian Que가 향후 과제로 남긴 스킬 라우팅과 맞물림 |
| D7 | C-3 작성 방식 | 공개자료 기반 재구성으로 명시 | 동의 요청 | 권위 있는 LGTM 5xx 공개 런북을 찾지 못함 |
| D8 | 스킬 실행 중 데이터 조회 주체 | 고정 어댑터 / LLM 도구 호출 | 스킬 안에서는 고정 어댑터, 스킬 밖 조사 에이전트만 읽기 도구 허용 | 비신뢰 입력과 도구 권한의 결합을 줄임. v2의 "조사 에이전트 조치안은 승인 등급 상향"과 맞물림 |
| D9 | 여러 스킬이 동시에 맞을 때 | 하나만 실행 / Bian Que처럼 합쳐서 실행 | 주 스킬 하나만 실행하고, 다른 매칭 스킬은 check 노드(읽기 전용)만 보조 조사로 허용 | Bian Que는 진단만 하므로 합쳐도 되지만, 우리는 조치가 있어 스킬끼리 조치가 충돌할 수 있음 |
| D10 | decide 노드에서 필요한 근거가 없을 때 | 미해결로 표시하고 escalate / LLM이 추정해서 분기 | 미해결 + escalate | 근거 없는 분기는 잘못된 조치안으로 이어짐. LG U+ 발표의 "미확정은 추측하지 않고 미해결로 남긴다" 원칙 |
| D11 | 그래프 저장소 | 그래프 DB(Neo4j 등) / 관계형 DB의 노드·엣지 테이블 + Python 탐색 | MVP는 관계형 테이블 + Python 탐색, 질의가 복잡해지면 그래프 DB로 이전 | 테스트베드 규모(OTel Demo 서비스 수십 개)가 작고 그래프는 재생성 가능한 파생물이라 이전 비용이 낮음. Bian Que도 운영 환경 지식베이스를 그래프 DB가 아닌 Redis KV·KKV와 벡터 인덱스로 구현. 로컬 클러스터 자원이 v2의 미결정 사항이라 구성 요소를 줄이는 쪽이 안전 |
| D12 | 사례 탐색 방식 | 피처 매칭만 / 임베딩만 / 단계형 혼합 | 단계형 혼합: MVP는 피처 + 텍스트 임베딩·BM25, 그래프 임베딩은 사례가 쌓인 뒤 연구 실험 | 피처만으로는 처음 보는 신호에 재현율이 0이고 v2의 그래프 임베딩 기여 지점이 사라짐. 임베딩만으로는 메트릭 표현이 약하고 원인이 다른 유사 증상을 섞을 위험. Bian Que·LG U+ 사례 모두 구조 인덱스와 벡터 검색을 함께 씀 |
| D13 | 스킬 관계를 누가 반영하나 | 항상 사람 검토 / 조건부 자동 반영 | 사람 작성이 원본. alternative\_to·follow\_up만 환경별 auto 허용(사후 검토), requires·conflicts\_with·shares는 항상 검토 | 조언성 관계는 잘못돼도 후보 추가 수준이지만, 나머지는 실행 순서·충돌 판단·스킬 구조에 직접 영향 |
| D14 | 조치 실행 모드 | suggest / approve / policy-auto | 운영은 approve(v2 결정 유지), 샌드박스·평가는 policy-auto. 운영의 policy-auto는 팀·멘토 합의 필요 | G-8 재시험을 사람 승인 없이 반복해야 함. 승인 시점을 정책 등록으로 옮겨 v2 원칙과의 충돌을 줄임. 자율성은 측정된 성과로 넓힌다는 원칙. 확정되면 E 에픽 담당자와 승인 흐름을 맞춰야 함 |
| D15 | 오래된 지식이 걸린 스킬의 실행 | 표시만 / 실행 차단 | broken은 실행 차단, needs\_review는 경고와 함께 실행 허용 | 참조가 사라진 스킬은 잘못된 근거로 분기하거나 존재하지 않는 대상에 조치안을 만듦. 리비전 변경만으로 막으면 배포가 잦을 때 스킬이 계속 멈춤 |
| D16 | 지식의 최근성 기준 | 만든 시점 / 마지막 성공 사용 시점 | 마지막 성공 사용 + 중요도 + 고정 지식 | 계속 쓰이는 지식은 살리고, 드물지만 치명적인 지식과 불변식은 감쇠에서 보호 |
| D17 | 정답 원인이 없는 사건(운영)에서 개선 근거 | 사람의 수정·거절을 근거로 인정 / 정답 레이블이 있는 사건만 사용 | 인정하되 근거 출처를 human\_correction으로 표시하고, 같은 위치에서 2건 이상 쌓일 때만 근거 충분으로 판정 (2건은 제안값) | 운영에서는 정답이 없어 사람 판단 외에 신호가 없음(v2도 승인·거절·수정 내역을 학습 신호로 기록하기로 함). 다만 사람도 틀릴 수 있어 단건으로는 확정하지 않음 |
| D18 | 개선안 후보 수 | 1개 / 여러 개를 만들어 재시험으로 고름(GraphSkillEvo식 집단 탐색) | MVP는 1개, 여러 후보는 연구 실험으로 | 후보마다 G-8 재시험 비용이 들고 사례 수가 적음. GraphSkillEvo는 집단 탐색이 단일 자기수정보다 낫다고 보고했지만 벤치마크가 SRE가 아님 |
| D19 | 개선안 검토 화면 | GitHub PR 리뷰 / 자체 웹 화면 | 승인은 PR 리뷰, 웹 화면은 조회용 | 이력·권한·diff 비교를 새로 만들 필요가 없고 D2(Git)와 같은 흐름. 카드의 "검토 화면"은 조회 화면으로 충족 |
| D20 | 적용 후 퇴행이 감지됐을 때 복원 | 자동 복원 / 사람 승인 후 복원 | 이전 활성 버전으로의 복원만 자동 허용하고 즉시 알림 | 이전 버전은 이미 재시험·운영을 거친 버전이라 되돌리는 위험이 낮음. 새 버전으로 바꾸는 쪽과 달리 지식 변경을 새로 만들지 않음 |
| D21 | 재시험 방식 | 기록 재생만 / 실환경 재현만 / 변경 유형별 혼합 | 변경 유형별 혼합: 조사 경로 변경은 기록 재생, 새 조회·조치 변경은 실환경 재현 | 기록 재생은 빠르고 환경 잡음이 없지만 새 노드가 볼 데이터가 없음. 실환경 재현은 느리지만 조치와 불변식 회복을 확인할 수 있음 |

## C-1\~4 공개 런북 조사

Pod 재시작·배포 실패는 kube-prometheus 공식 런북을 시드로 바로 쓸 수 있고, 자원 사용량은 OTel Demo 공식 시나리오가 우리 테스트베드와 정확히 맞는다. 5xx는 LGTM(Prometheus·Loki·Tempo)으로 메트릭→로그→트레이스를 따라가는 권위 있는 공개 런북을 **찾지 못했다**. 개인 데모 저장소만 있어 신뢰도가 낮다.

| 카드 | 1순위 공개 자료 | 보완 자료 | 그대로 못 쓰는 부분 |
| --- | --- | --- | --- |
| C-1 Pod 재시작 | [KubePodCrashLooping](https://runbooks.prometheus-operator.dev/runbooks/kubernetes/kubepodcrashlooping/) (kube-prometheus) — Meaning·Impact·Diagnosis·Mitigation 4절, kubectl 조회 위주 | 같은 사이트의 Kube Container Waiting, Kube Pod Not Ready / [Fractal-Techware/prometheus-alert-rules](https://github.com/Fractal-Techware/prometheus-alert-rules) — 알럿마다 진단(kubectl+PromQL)·완화·에스컬레이션 런북과 promtool 테스트 포함 | 원문 Mitigation이 "개발자와 상의" 수준이라 OOM·설정 오류·의존성 대기 분기는 직접 작성해야 함. 메모리 상향을 근거별로 판단하는 분기는 없음 |
| C-4 배포 실패 | [KubeDeploymentReplicasMismatch](https://runbooks.prometheus-operator.dev/runbooks/kubernetes/kubedeploymentreplicasmismatch/) — 레플리카 수·스케줄링·HPA·오토스케일러 확인 순서 | 같은 사이트의 Kube Deployment Generation Mismatch / Kubernetes Deployment 문서의 progressDeadlineSeconds·ProgressDeadlineExceeded 조건 ([KEP-2804](https://www.kubernetes.dev/resources/keps/2804/)) | 원문은 kubectl 직접 조작 기준. v2 결정(GitOps PR→ArgoCD sync)과 충돌하므로 "정상 버전 복원"은 git revert PR·ArgoCD revision 롤백으로 다시 써야 함. ArgoCD 롤백 공식 절차는 이번에 열어보지 못함(확인 필요) |
| C-2 자원 사용량 | [OTel Demo: Using Metrics and Traces to diagnose a memory leak](https://opentelemetry.io/docs/demo/scenarios/recommendation-cache/) — 대시보드 지표 이상 → 트레이스 필터 → 캐시 원인 확인 | kube-prometheus의 CPU Throttling High, Kube HPA Maxed Out, Kube Memory/CPU Overcommit, Kube Quota Almost Full | 시나리오는 Jaeger 기준이라 Tempo(TraceQL)로 옮겨야 함. 공식 문서도 메트릭은 Prometheus, 지연·오류율은 Collector Span Metrics로 만든다고 명시 → B-2 수집 설계와 맞춰야 함 |
| C-3 5xx | 찾지 못함 (권위 있는 공개 런북 없음) | OTel Demo feature flag(결제·광고 실패 등)로 재현 가능 / kube-prometheus의 Kube API Error Budget Burn(멀티 윈도 번레이트 패턴 참고용) / [Grafana Loki 메타 모니터링 문서](https://grafana.com/docs/enterprise-logs/latest/manage/meta-monitoring/metrics/)는 Loki 자체의 5xx만 다룸 | 팀이 "공개자료 기반 재구성"으로 작성해야 함. 근거는 kube-prometheus 4절 템플릿 + OTel Demo 시나리오의 메트릭→트레이스 추적 방식 |

대량 시드가 더 필요하면 [Scoutflo-SRE-Playbooks](https://www.libhunt.com/l/python/topic/runbooks)(MIT, AWS·K8s 마크다운 플레이북, 별 71개)와 Robusta 빌트인 플레이북이 후보다. Scoutflo는 존재와 라이선스만 2차 출처로 확인했고 저장소 본문은 열지 못했다.

주의할 점 두 가지. 첫째, kube-prometheus 런북은 모두 "조회·진단"까지가 강하고 조치는 약하다. 우리 카드의 완료 기준(원인별 조치·전달 기준)은 우리가 채워야 하는 부분이다. 둘째, 아키텍처 그림의 조치 경로(kubectl·HTTP API)와 설계안 v2의 GitOps 결정이 다르다. 런북 조치 절은 v2 기준으로 쓰는 것을 전제로 했다.

## C-6 참고자료의 런북·스킬 형식

런북은 "알럿 1개 = 마크다운 1개, 의미·영향·진단·완화"가 사실상의 공통 형식이고, 스킬은 Agent Skills(SKILL.md + references) 위에 절차를 얹는 방식이 주류다. 그래프 계열 논문은 형식이 둘로 갈린다. 스킬 **내부** 절차를 그래프로 쓰는 쪽(GraphSkillEvo)과 스킬 **사이** 관계를 그래프로 쓰는 쪽(SkillGraph, HiSkill, SkillTrace, Graph-of-Skills)이다. 런북·스킬의 업계 표준 스키마는 **찾지 못했다**.

| 출처 | 단위 | 형식·필드 | 확인 수준 |
| --- | --- | --- | --- |
| [kube-prometheus runbooks](https://runbooks.prometheus-operator.dev/runbooks/kubernetes/kubepodcrashlooping/) | 알럿 1개 | 마크다운, Meaning·Impact·Diagnosis·Mitigation 4절. 알럿 규칙의 runbook\_url로 연결 | 원문 열람 |
| [Fractal-Techware/prometheus-alert-rules](https://github.com/Fractal-Techware/prometheus-alert-rules) | 알럿 1개 | meaning·impact·diagnosis(kubectl+PromQL)·mitigation·escalation + 알럿별 promtool 단위 테스트 2개(발화/비발화) | README 검색 결과만 |
| [Agent Skills 스펙](https://agentskills.io/specification.md) | 폴더 1개 | SKILL.md = YAML frontmatter(name·description 필수, license·compatibility·metadata·allowed-tools 선택) + 마크다운 본문. scripts/·references/·assets/ 선택. name은 폴더명과 같아야 하고 본문은 500줄 이하 권장 | 스펙 페이지 |
| [SkillForge](https://arxiv.org/pdf/2604.08618) (SIGIR'26 Industry) | 하위 시나리오 1개 (예: DNS 해석 실패) | Agent Skills에서 scripts/ 제외, references/tools.json에 검증된 도구 스키마만. SKILL.md 5절: Background Knowledge / Case-Type Triage(결정 트리) / Per-Case-Type Handling(적용 조건·분기 워크플로·도구 안내·실패원인-해결 쌍·에스컬레이션, 스킬당 4\~8개) / FAQ(티켓 5% 미만) / Reference Index. 모든 절차는 실제 해결 경로로 추적 가능해야 함. 500줄·1만 자 초과 시 references로 분리. 수정은 VFS로만, 결과를 Skill\_v(n+1)로 커밋 | PDF 원문 |
| [GraphSkillEvo](https://arxiv.org/html/2609.21749) | 과제 유형 1개 | Global Guidance / Node Lists(노드 = 실행 단계 + 그 단계의 규칙) / Task Graphs(워크플로마다 "Use when" 조건 + 노드 이름 순서). 연속 노드가 방향 엣지. 검증기가 "워크플로의 노드는 모두 정의됨, 정의된 노드는 최소 1개 워크플로에서 사용됨"을 확인 | HTML 원문 |
| [SkillGraph](https://arxiv.org/html/2605.12039) | 스킬 라이브러리 | 스킬 = 노드, 타입 엣지(prerequisite·enhancement·co-occurrence)와 가중치. 성공 경로 강화, 감쇠, 임계 미만 가지치기. RL 학습 맥락 | 검색 결과만 |
| [HiSkill](https://arxiv.org/pdf/2607.25853) | 스킬 라이브러리 | 스킬 노드 + AtomicOp 노드, decomposes\_to·compatible\_with·support·recovers\_with 엣지 | 검색 결과만 |
| [SkillTrace](https://arxiv.org/pdf/2608.02356) | 라이브러리 검색 | 쿼리 계층 → 쿼리-스킬 매칭 → 스킬 의존 그래프 순회로 조합. 저장 형식이 아니라 검색 방식 | 결론부만 |
| Graph-of-Skills (arXiv 2604.05333) | 라이브러리 검색 | 대규모 라이브러리의 의존성 기반 구조 검색 | GraphSkillEvo 관련연구 서술로만 확인, 원문 미열람 |
| HyperSkill (arXiv 2608.16114) | 경험 메모리 | 서브태스크·스킬 노드 + 실행 1회를 묶는 하이퍼엣지 | 노션 4주차 정리본 기준, 이번에 재확인 못함 |
| [Flow-of-Action](https://arxiv.org/abs/2502.08224v1) (WWW'25 Companion) | SOP | SOP flow + action set + 멀티에이전트. SOP가 핵심 지점에서 LLM을 제약 | 초록만. SOP 필드 스키마는 찾지 못함 |
| [RCAFlow](https://underline.io/lecture/140362-rcaflow-a-workflow-informed-hierarchical-planning-multi-agent-system-for-root-cause-analysis) (AAAI'26) | 문서 → 워크플로 | 반구조 문서를 behavior tree 스타일 워크플로로 변환 | 초록만. 형식 상세 미확인 |
| [RunbookAI](https://github.com/runbook-agent/runbookai) | 런북 파일 | .runbook/runbooks/의 마크다운, 서비스·증상으로 매칭 | README 일부. 노션 표의 frontmatter 필드(services·symptoms·severity)는 원문에서 확인 못함 |
| SRE Agent Swarm | 원인 카테고리 1개 | YAML: matches(root\_cause\_category, confidence\_minimum) + actions(type, risk, approval\_required) | 노션 5주차 정리본 기준, 원문 재확인 못함 |

찾지 못한 것: HolmesGPT·Aurora·Bian Que의 런북/스킬 파일 스키마(이번 조사에서 원문 미확인), 런북을 스킬로 바꿀 때의 필드 매핑 규칙을 공개한 자료.

## C-6 제안: 런북과 스킬을 분리한 2층 형식

제안은 **사람이 쓰는 런북(마크다운)** 과 **에이전트가 실행하는 스킬(Agent Skills 폴더 + 그래프 YAML)** 을 분리하고, 스킬의 모든 노드가 런북의 어느 절에서 왔는지 출처를 달게 하는 것이다. 골드패스(런북 작성 규칙)는 C-6 검증 규칙으로 코드화한다. 아래는 조사 결과를 바탕으로 한 **제안**이며 팀 확정 전이다.

### 런북 형식 (사람용 원천 문서)

kube-prometheus 4절을 뼈대로 쓰고, 우리 카드 완료 기준이 요구하는 절을 더한다. Git에 마크다운 + YAML frontmatter로 둔다.

- frontmatter: id, title, alerts(적용 알럿 이름), services, profile(배민·금융 등), invariants(보호하는 불변식), owner, sources(근거 링크), last\_validated
- 본문 절: 의미 / 영향 / 확인 순서 / 원인별 분기 / 조치(등록된 조치 또는 PR 템플릿 이름으로만) / 승인·전달 기준 / 복구 확인(지표·불변식 + 안정 유지 시간) / 미확인 사항

골드패스를 검증 규칙으로 바꾼 예: 모든 분기는 판단 근거 신호를 적는다, 조치는 등록된 이름으로만 쓴다, 복구 확인 절은 필수다, 출처 없는 절차는 "미확인"으로 표시한다. 이 규칙은 SkillForge가 생성 단계에서 강제한 제약(모든 절차는 실제 해결 경로로 추적 가능, 분기는 선형이 아닌 조건부, 케이스마다 에스컬레이션 필수)과 같은 방향이다.

### 스킬 형식 (에이전트 실행용)

Agent Skills 폴더 규약을 따르되 SkillForge처럼 scripts/를 빼고 등록된 도구만 참조한다. 절차 구조는 GraphSkillEvo의 노드·워크플로 구조를 기계가 검사할 수 있는 YAML로 둔다.

```
skills/pod-restart/
├── SKILL.md        # name·description + skill.yaml에서 렌더링한 안내문 (LLM이 읽음)
├── skill.yaml      # 노드·엣지·조치·복구 기준 (실행기·검증기·KG가 읽음)
└── references/     # 런북 원문 사본, 쿼리 예시
```

```yaml
schema_version: 0.2
id: pod-restart
version: 1.2.0
status: active            # draft | reviewed | active | deprecated
source_runbook: {id: rb-pod-restart, commit: a1b2c3d}
applies_when:
  alerts: [KubePodCrashLooping]
  profile: [baemin]
inputs: [namespace, pod, container, starts_at]
context:                  # 지식은 스킬 밖에 두고, 불러올 것만 선언 (고정 어댑터가 조회)
  profile: [investigation_order, approver, report_rule]  # 프로파일별 확정 지식
  relations: [invariant_impact]                         # 불변식-원인 관계
  recent_cases: {same_signal: true, limit: 3}           # 최근 사례(작업 메모리)
  required: [profile]
limits:                   # 생략 시 프로파일 기본값 사용 (숫자는 예시)
  max_steps: 20
  max_tool_calls: 10
  timeout: 5m
  max_node_visits: 2
nodes:
  - id: check_termination_reason
    kind: check            # check | decide | act | verify | escalate | record
    tool: k8s.get_pod_status   # D-8 도구 레지스트리 ID, 읽기 전용
    out: [last_reason, exit_code]
    interpret:             # 선택. 원시 결과를 out 형식으로 변환할 때만
      out_schema: {last_reason: enum[OOMKilled, Error, Completed, Unknown]}
    on_error: escalate_oncall
    from: "rb-pod-restart#확인-순서-1"
  - id: decide_cause
    kind: decide
  - id: propose_memory_limit_pr
    kind: act
    action: pr.update_resources   # 등록된 조치 템플릿, 승인 필수
    approval: oncall
    max_autonomy: policy-auto     # 이 조치가 올라갈 수 있는 최고 모드 (D14)
    policy: pol-mem-limit-small   # policy-auto일 때 참조할 사전 승인 정책
edges:
  - {from: check_termination_reason, to: decide_cause}
  - {from: decide_cause, to: propose_memory_limit_pr,
     when: "last_reason == 'OOMKilled' and mem_trend == 'rising_before_kill'"}
verify:
  maintains: [order_reaches_store]          # 보호 불변식
  postconditions:
    - "checkout_success_rate >= baseline * 0.99"   # 지표 이름은 예시
  stable_for: 10m
approval:
  bind: [pr_diff_hash, tool_chain, target]  # 승인 후 바뀌면 실행 거부
outputs:
  cause_candidates:
    fields: [cause, evidence_links, counter_evidence, status]  # confirmed | inferred | unresolved
telemetry:
  span_attributes: [skill_id, skill_version, node_id]
relations:                # F-3. 스킬 이름은 예시
  requires:
    - {skill: recent-change-check, version: "^1.0", provides: [last_deploy_at, revision_diff]}
  alternatives:
    - {skill: pod-restart-finance, when: "profile == 'finance'"}
  follow_up:
    - {skill: dependency-5xx, when: "cause == 'dependency_wait'"}
  conflicts_with: [scale-down-cost]
escalate: {timeout: 15m, to: lead}
```

### 근거

- 런북·스킬 분리: SkillForge는 스킬을 원천 문서가 아니라 "생성·개선 대상 산출물"로 다루고 버전마다 커밋한다. 원천(런북)과 산출물(스킬)을 나눠야 C-7 변환, C-9 버전, C-10 비교가 각각 성립한다.
- scripts 제외 + 등록 도구만: SkillForge가 운영 안정성과 실패 진단 단순화를 이유로 같은 선택을 했고, 설계안 v2의 "인프라 직접 조작 금지"와도 맞는다.
- 그래프 구조 본문: GraphSkillEvo에서 같은 내용을 구조 없이 풀어 쓰면 성공률이 0.75\~4.52pp 떨어졌고, 작은 모델(GPT-5.4-nano)에서 이득이 더 컸다. v2의 폐쇄망 소형 모델(vLLM·Ollama) 지원과 연결되는 근거다. 다만 벤치마크가 SRE 도메인은 아니다.
- 명시적 엣지와 조건식: GraphSkillEvo는 분기를 "Use when" 자연어 조건으로 둔다. 우리는 C-10에서 런북 분기와 스킬 분기를 기계적으로 비교해야 하므로 조건을 근거 신호에 대한 식으로 쓰는 쪽을 제안한다. 이 부분은 참고 논문에 없는 우리 선택이다.
- 노드별 출처(from): SkillForge의 추적성 원칙을 노드 단위로 내린 것이다. C-10 누락 검사와 F(KG) 적재의 연결 키가 된다.
- 지식과 절차 분리(context): [Bian Que](https://arxiv.org/html/2604.26805v2)는 스킬이 지식을 담지 않고 불러올 데이터·지식 조회만 선언하게 했고, 지식베이스는 업무·시나리오별 확정 지식(KV), 모듈 간 영향(KKV), 유사 검색(벡터)으로 나눴다. 같은 알럿이라도 프로파일에 따라 다른 지식을 불러오는 v2 시연 시나리오가 이 구조에서 나온다. 다만 Bian Que에는 조치 실행이 없으므로 절차 부분은 SkillForge·GraphSkillEvo 근거를 유지한다.

## C-7 변환 방식과 그래프화 검토

런북은 두 갈래로 나뉜다. 절차(확인 순서·분기·조치·승인·복구 기준)는 스킬로, 지식(프로파일·불변식·장애 패턴·지표 해석)은 지식베이스로 간다. 그래프는 문서에서 뽑지 않고 스킬 실행 기록으로 키운다. 문서 링크 그래프가 스킬 생성에 효율적이라는 근거는 **찾지 못했고**, 최근 연구는 실행 기록 기반 그래프를 선택·검색 층으로 쓰는 쪽으로 움직였다.

| 그래프 | 무엇을 담나 | 근거 | 판단 |
| --- | --- | --- | --- |
| 실행 절차 그래프 (스킬 내부) | 확인·판단·조치·검증 단계와 분기 | [GraphSkillEvo](https://arxiv.org/html/2609.21749), [RCAFlow](https://underline.io/lecture/140362-rcaflow-a-workflow-informed-hierarchical-planning-multi-agent-system-for-root-cause-analysis), [Flow-of-Action](https://arxiv.org/abs/2502.08224v1) | 채택. C-7의 1차 산출물 |
| 문서 추출 그래프 | 런북 간 언급·엔티티 연결 | [RAG vs GraphRAG](https://arxiv.org/html/2502.11371v3), [When to use Graphs in RAG](https://arxiv.org/abs/2506.05690) | 미채택. 구축 품질에 민감하고 세부 질의에 불리 |
| 실행 기반 경험 그래프 | 신호·상황별로 실제 쓴 도구와 조치, 결과 | [SkillGraph](https://arxiv.org/html/2605.12039)(성공 경로 강화·감쇠·가지치기), [HiSkill](https://arxiv.org/pdf/2607.25853)(복구 엣지), HyperSkill(실행 단위 묶음, 노션 정리본 기준) | 채택. F 에픽의 KG |

### 제안 구조

1. **런북 → 스킬 + 지식 (C-7)**: 절차는 결정적 파서와 LLM 추출로 skill.yaml을 만들고 스키마 검증·사람 검토를 거친다. 프로파일·불변식 관계·장애 패턴은 지식베이스 항목으로 따로 적재한다. 미등록 도구와 불명확한 조건은 검토 항목으로 남긴다.
2. **실행 기록 → 경험 그래프 (F 에픽)**: 노드는 Signal(메트릭·로그 패턴), Context(프로파일·서비스), ToolCall, Action, Outcome. 엣지는 실제 사건에서 생기고 성공 여부·승인/거절을 가중치로 단다. 초기 그래프는 런북에서 변환한 스킬의 노드로 시드하고, B-12 사건 기록과 C-9 검토 기록으로 자란다.
3. **새 알럿 → 스킬 선택 (C-8)**: 경험 그래프에서 같은 Signal·Context를 공유하는 경로를 찾아 스킬·도구·조치 후보를 고른다. 맞는 스킬이 없으면 그 경로들의 노드로 초안을 만들고, 초안은 C-9 검토 전 실행 금지.

### 검증 계획

SRE 도메인에서 이 구조의 직접 근거가 없으므로 평가로 확인한다. 비교 1은 런북 원문 검색 / 구조화 스킬 / 스킬 + 경험 그래프다. 비교 2는 스킬 선택을 키워드 매칭(Bian Que 방식)과 경험 그래프 라우팅으로 각각 했을 때의 선택 정확도이며, 같은 방식으로 F-2 사례 탐색도 1단계(피처 매칭) / 1+2단계(+ 텍스트 임베딩·BM25) / 1+2+3단계(+ 그래프 임베딩)를 비교한다. 지표는 조치안 적중률, 첫 유효 조치까지 도구 호출 수, 검토 항목 수다. OTel Demo에는 사례가 거의 없으므로 A-8 장애 주입을 반복해 사례를 일부러 쌓는 작업이 선행돼야 한다.

## C-8\~C-10 확장·버전·일관성

버전 단위는 **스킬 폴더 1개(skill.yaml 1개)** 로 하고, 무엇이 바뀌었는지에 따라 MAJOR·MINOR·PATCH를 매겨 검토 강도를 다르게 하는 것을 제안한다. SkillForge도 스킬 전체 상태를 Skill\_v(n+1)로 커밋하고, Agent Skills도 폴더가 배포 단위다. 노드 단위 변경은 버전 기록 안의 diff로 남긴다.

### C-9 버전 기준 (제안)

| 등급 | 무엇이 바뀌면 | 검토 | 활성화 조건 |
| --- | --- | --- | --- |
| MAJOR | 적용 범위(applies\_when·profile), 입출력 계약, 조치 추가·삭제, 승인 등급, 복구 판정 기준 | 리드급 검토 | 기록된 사건 재실행(replay) 통과 |
| MINOR | 확인 노드·분기 추가, 근거 신호 추가, 에스컬레이션 시간 변경 | 담당자 검토 | replay 통과 |
| PATCH | 문구, 의미가 같은 쿼리 수정, references 갱신 | 간단 검토 | 스키마 검증 통과 |

- 상태: draft → reviewed → active → deprecated. (스킬 id, 프로파일)마다 active는 하나만 둔다.
- C-8에서 생성되거나 F 개선 루프에서 나온 스킬은 무조건 draft로 들어온다.
- 각 버전은 원천 런북의 커밋을 기록한다. 런북이 바뀌면 연결된 스킬에 "원천 변경됨" 표시를 띄우고 C-10 검사를 돌린다.
- 저장은 Git을 권장한다. 개선안이 곧 PR이고, merge가 검토 완료이며, 태그가 버전이 된다. 설계안 v2의 "모든 변경은 Git PR" 원칙과도 같은 흐름이다.

### C-8 신규 런북 생성의 위치

C-8은 스킬이 아니라 **런북 초안**을 만들고, 이후 C-7 변환을 그대로 탄다. 생성 경로가 하나여야 C-9·C-10 검사가 빠지지 않는다. 검토 게이트가 필수인 근거로, SkillForge가 인용한 SkillsBench 결과(사람이 다듬은 스킬은 성공률 평균 +16.2pp, 모델이 스스로 만든 스킬은 효과 없음)를 쓸 수 있다. 초안의 각 절은 근거(제공 문서·B-12 사건 기록)를 달고, 근거 없는 절은 "미확인"으로 둔다.

### C-10 일관성 검사 항목

GraphSkillEvo의 구조 검증기(정의 안 된 노드 참조 금지, 미사용 노드 금지)를 런북-스킬 비교로 넓힌다.

- 런북 "확인 순서"의 각 항목에 대응하는 check 노드가 있는가 (from 앵커로 매칭)
- 런북 "원인별 분기"마다 when 조건을 가진 엣지가 있는가
- 런북의 조치마다 act 노드가 있고 승인 등급이 같은가
- 복구 확인(verify)이 있는가
- from이 없는 노드(원문에 근거 없는 단계)가 있는가 → 환각 후보로 표시

## 추가 고려사항: 스키마 주변 설계

스키마만으로는 스킬 품질이 정해지지 않는다. 실행 기록이 스킬 노드와 연결되고, 신호가 같은 식별자로 불리고, 근거와 정답 신호가 있어야 경험 그래프와 C-9·C-10이 작동한다. 아래는 PyTorchKR 정리 글과 [AWSKRUG DevOps 소모임](https://github.com/awskrug/devops-group) 발표 자료에서 가져온 고려사항이다.

| 영역 | 정할 것 | 반영 카드 | 근거 |
| --- | --- | --- | --- |
| 기록 | OTel 스팬 속성에 skill\_id·skill\_version·node\_id를 넣고, 조치는 요청·승인·실행·검증을 별도 이벤트로 남긴다 | C-6, B-12, F | NeMo Relay: 모델의 도구 요청과 실제 실행 성공은 다른 기록에서 확인해야 함 |
| 식별 | Signal 어휘집: 알럿명과 라벨, 메트릭 계열, 로그 템플릿, 서비스 ID를 정규화한 공통 식별자 | C-6, F | LG U+ 코드베이스 발표: 결정론적 추출 + 공통 식별자로 관점 연결 |
| 근거 | 진단 출력과 KG 노드에 상태(확인·추론·미해결)를 두고, 원인 후보마다 근거 링크와 반대 근거를 단다 | C-6, C-8 | LG U+ 두 발표 |
| 완료 | verify를 보호 불변식의 사후 조건으로 정의한다. 명령 성공은 복구가 아니다 | C-1\~C-4, C-6 | LG U+: 롤백 성공 후에도 결제 실패율 18.7% / OpenProse의 Maintains |
| 실행 안전 | 승인 대상(PR diff, 도구 체인, 대상)의 해시를 기록하고 실행 직전 재확인, 다르면 거부 | C-9, D·E | SlackOps |
| 실행 안전 | 로그·알럿 본문은 비신뢰 입력으로 감싸 지시로 해석하지 않는다. 비공개 데이터, 비신뢰 입력, 외부 통신을 한 실행에 결합하지 않는다 | C-6, D-8 | SlackOps (OWASP Agentic Top 10) |
| 실행 안전 | context 블록의 데이터 조회는 고정 어댑터가 한다. 읽기 도구 자유 호출은 스킬 밖 조사 에이전트에만 허용 | C-6, D-8 | SlackOps 고정 읽기 어댑터, Bian Que LoadDataSchema |
| 진화 | 같은 원인·같은 조치가 반복되면 결정론적 자동화(테스트·정책·도구)로 승격을 제안한다 | C-9, F | LG U+ |
| 진화 | schema\_version과 이관 절차를 둔다 | C-6, C-9 | OpenProse: 문법 변경 시 이전 실행 기록 폐기 |
| 정답·측정 | A-8 주입 기록을 정답 레이블로 쓴다. 첫 근거 도착 시간과 사람 수정량을 기록한다. 하네스 변경은 하나씩 바꿔 반복 실행한다 | G, C-9 | Datadog 대리 레이블의 한계, LG U+ 측정 제안, NeMo Relay 평가 절차 |
| 검토 | LLM 검토는 별도 세션이어도 같은 오해를 공유할 수 있으므로 사람 검토를 대체하지 않는다 | C-9, C-10 | LG U+ Spotter 실험 |

## 불변식 구현

불변식은 문장이 아니라 관측 데이터로 계산되는 상태값으로 만든다. 불변식마다 정의 파일 하나를 두고, 평가기가 주기적으로 계산해 OK·AT\_RISK·VIOLATED·UNKNOWN 네 상태의 시계열로 남긴다. 스킬과 다른 모듈은 이 상태값만 본다.

**네 가지 유형**

| 유형 | 형태 | OTel Demo 예시 | 주 데이터 |
| --- | --- | --- | --- |
| 비율형 | 좋은 요청 / 전체 ≥ 목표 (구간 기준) | checkout 주문 요청의 성공 비율 | 메트릭 (span metrics) |
| 보존형 | 앞 단계 수 ≈ 뒤 단계 수 (지연 허용) | 결제 성공 건수 ≈ 주문 이벤트 발행 건수 ≈ 하위 소비 건수 | 트레이스·메트릭 |
| 지연형 | 처음부터 끝까지 걸린 시간 ≤ 상한 | 주문 요청부터 하위 소비까지 p99 | 트레이스 |
| 금지형 | 일어나면 안 되는 일의 건수 = 0 | 같은 주문 ID로 결제가 두 번 | 로그·트레이스 속성 |

보존형이 가장 중요하다. 오류율은 정상인데 주문이 조용히 사라지는 장애는 비율형으로 잡히지 않고 보존형으로만 잡힌다. v2의 하드 에스컬레이션 조건인 "주문 유실"이 이 유형이다. OTel Demo에는 가게 수신·라이더 배차가 없으므로 v2에 적힌 대로 checkout·결제 흐름으로 재해석한다.

**정의 파일 예시**

```yaml
id: order_reaches_store
type: conservation                 # ratio | conservation | latency | never
description: 결제에 성공한 주문은 하위 처리까지 도달한다
upstream:   {backend: prometheus, query: "<결제 성공 건수 쿼리>"}
downstream: {backend: prometheus, query: "<하위 소비 건수 쿼리>"}
lag_tolerance: 2m                  # 하위 처리 지연 허용
window: 5m
threshold: {at_risk: 0.995, violated: 0.98}   # downstream / upstream 비율
min_traffic: 20                    # 이보다 적으면 UNKNOWN
severity: critical
profiles: [baemin, finance]
```

쿼리는 비워 둔다. OTel Demo는 버전마다 메트릭·스팬 이름이 달라서, 4주차 flag 이름 사례처럼 사용할 버전에서 실제 이름을 확인한 뒤 채운다. 숫자는 예시다.

**평가기**

1. 정의 파일의 쿼리를 주기적으로 실행해 비율·차이·지연·건수를 계산한다.
2. 기준값과 비교해 네 상태 중 하나로 판정한다.
3. 트래픽이 min\_traffic보다 적으면 OK가 아니라 UNKNOWN으로 둔다. 요청이 0건이면 오류율도 0이라 OK처럼 보이지만 실제로는 판단 불가다. 시연 때는 OTel Demo 부하 생성기로 트래픽을 유지한다.
4. 결과를 메트릭으로 내보내 Grafana 대시보드·알림과 같은 값을 쓴다.

비율형·보존형은 Prometheus recording rule로 만들어 평가기 없이 처리할 수 있다. 트레이스·로그 속성이 필요한 지연형·금지형만 평가기에서 계산하면 구성이 가벼워진다.

**쓰이는 곳**

| 위치 | 쓰는 방식 |
| --- | --- |
| 전조 감지 | AT\_RISK가 VIOLATED보다 먼저 온다. 예를 들어 Kafka 소비 지연이 늘면 보존형이 먼저 흔들린다. v2 사전 대응형 흐름의 트리거 |
| D-2 스킬 선택·우선순위 | 위협받는 불변식이 Signal에 붙어 심각도와 승인자를 정한다 |
| verify (C-6) | 스킬의 maintains가 가리키는 불변식이 stable\_for 동안 OK를 유지해야 복구로 판정한다. 롤백 명령이 성공해도 불변식이 VIOLATED면 복구가 아니다 |
| F-1 그래프 | Service -affects→ Invariant, 스킬이 보호하는 불변식 관계의 원본 |
| 배포 검증 (v2 후보) | 같은 쿼리를 카나리 분석 지표로 써서 배포 안전성을 불변식으로 판단 |

**담당**

불변식 목록 초안은 설계안 v2 Phase 0에 "비즈니스 불변식 목록 초안 5–8개, 측정 쿼리 가능 여부 표시, 조윤재 + 김재걸"로 배정돼 있다. 배정 카드 중에서는 C-6(verify 형식)과 F-1(Invariant 노드)이 정의 파일을 참조한다. 평가기 자체의 담당 카드는 받은 자료에서 확인하지 못했다(B·E 에픽일 가능성).

## 카드별 작업 세부사항

선행 관계상 C-6을 가장 먼저 끝내야 나머지가 같은 형식으로 쌓인다. 권장 순서는 다음과 같다.

1. C-6 형식 정의
2. C-1, C-4 (공개 런북 시드가 있는 K8s 계열)
3. C-2, C-3 (B-1·B-2 수집이 잡힌 뒤)
4. C-5 관리 API, C-9 버전 관리
5. C-7 변환, C-10 일관성 검사
6. C-8 신규 생성

### C-6. 런북·스킬 형식 정의

- [ ] 런북 frontmatter와 필수 절을 JSON Schema로 정의 (위 C-6 제안 기준)
- [ ] skill.yaml JSON Schema 정의: schema\_version, nodes(kind·tool·out·from), edges(when), context, actions(approval), approval(bind), verify(maintains·postconditions·stable\_for), outputs, telemetry, limits, escalate, 노드별 interpret·on\_error·max\_autonomy·policy, relations
- [ ] 구조 검증기 작성: 정의 안 된 노드 참조, 미사용 노드, from 누락, approval 없는 act 노드, verify 누락을 오류로 처리
- [ ] 골드패스(런북 작성 규칙)를 lint 규칙 목록으로 정리하고 검증기에 반영
- [ ] 예시 1쌍(pod-restart 런북 + 스킬)을 작성해 검증기 통과 확인
- [ ] 김성언의 Skill 스키마 v1·도메인 프로파일 스키마 v0(설계안 v2 Phase 0\~1)와 필드 경계 합의
- [ ] Signal 어휘집 v0: OTel Demo 알럿·메트릭·로그 템플릿·서비스 ID 정규화 규칙
- [ ] 트레이스 속성 규칙과 조치 이벤트 4종(요청·승인·실행·검증) 정의 (B-12와 합의)
- [ ] 진단 출력 스키마: 원인 후보·근거 링크·반대 근거·상태
- [ ] 비신뢰 입력 감싸기 규칙과 승인 해시 필드 정의

* 산출물: schemas/runbook.schema.json, schemas/skill.schema.json, tools/validate.py, examples/

### C-1. \[Alert 1\] Pod 재시작 대응 런북

- [ ] 시드: kube-prometheus KubePodCrashLooping·Kube Container Waiting·Kube Pod Not Ready, 출처 표기
- [ ] 확인 순서: 종료 사유와 exit code → 재시작 시점과 최근 배포·sync 이력 비교 → 종료 직전 메모리 추세 → 요청량 → 프로브 설정 → 의존 서비스 상태
- [ ] 원인별 분기: OOMKilled + 사용량 점진 상승(누수 의심, 상향 대신 개발자 전달) / OOMKilled + 요청 급증(스케일 아웃 PR) / limit이 평상시 사용량보다 낮음(리소스 PR) / 배포 직후 오류 종료(롤백 PR) / 프로브 실패(프로브 설정 PR) / 의존성 대기(해당 서비스 런북으로 위임)
- [ ] A-8 시나리오로 재현 사례 2개 이상 실행하고, 메모리 부족과 다른 원인이 서로 다른 분기로 가는지 표로 검토

* 완료 확인: 카드 완료 기준 두 줄을 재현 표로 증명

### C-4. \[Alert 4\] 배포 실패 대응 런북

- [ ] 시드: Kube Deployment Replicas Mismatch·Generation Mismatch·Kube Container Waiting(ImagePullBackOff)
- [ ] 확인 순서: Deployment 조건(Progressing=False·ProgressDeadlineExceeded, ReplicaFailure) → 이벤트(이미지 pull, 스케줄링, 쿼터) → 새 ReplicaSet 파드 readiness → ArgoCD 앱 상태와 직전 리비전 diff
- [ ] 복원 조건: 새 리비전에서만 실패하고 이전 리비전이 정상이면 git revert PR 또는 ArgoCD 이전 리비전. 쿼터·노드 부족 같은 클러스터 원인은 복원하지 않고 전달
- [ ] 복구 확인: 목표 replicas 가용 + 보호 불변식이 정해진 시간 동안 유지
- [ ] ArgoCD 롤백 공식 절차 확인 후 반영 (이번 조사에서 미확인)

### C-2. \[Alert 2\] 자원 사용량 대응 런북

- [ ] 시드: OTel Demo 메모리 누수 시나리오(recommendation cache) + kube-prometheus CPU Throttling High·HPA Maxed Out·Overcommit
- [ ] 조사 항목: 자원(CPU·메모리·스로틀링)과 요청량, 지연·오류율을 같은 시간 축으로 확인
- [ ] 원인·영향 분기: 요청 증가에 비례 / 요청과 무관한 증가(누수·캐시) / 설정 한계(limit·HPA max) / 서비스 영향 없음(노이즈 알럿 → 알럿 튜닝 제안)
- [ ] Jaeger 기준 시나리오를 Tempo(TraceQL)·Prometheus 쿼리 예시로 옮김 (B-2 메트릭 이름 확정 후)
- [ ] 조치 제안과 담당자 전달 기준 명시

### C-3. \[Alert 3\] 5xx 대응 런북

- [ ] 공개 런북이 없으므로 문서 상단에 "공개자료 기반 재구성"과 참고 출처 명시
- [ ] 조사 순서: 오류율이 오른 서비스·엔드포인트(span metrics) → 시작 시점과 배포·설정·feature flag 변경 비교 → 오류 트레이스(status=error) → trace\_id로 Loki 로그 → 하위 의존 서비스로의 전파 여부
- [ ] 분기: 배포 직후(롤백 PR) / 설정·flag 변경(설정 PR) / 하위 의존 장애(해당 런북) / 원인 불명(전달)
- [ ] OTel Demo 결제·광고 실패 flag로 재현. 4주차에 겪은 것처럼 flag 이름은 서비스 코드가 실제로 조회하는 키로 확인
- [ ] 선행 확인: Tempo↔Loki trace\_id 연결 설정(B-1과 협의)

### C-5. 런북 등록·조회·수정

- [ ] API: 등록, 조건 조회(alert·profile·service), 수정, 이력 조회
- [ ] 저장 방식 결정 후 구현 (아래 결정 요청 D2)
- [ ] 등록·수정 시 C-6 런북 스키마 검증, 수정 사유와 근거 필수
- [ ] 이력 API에서 수정 전후 diff와 근거를 함께 반환

### C-9. 스킬 검토·버전 관리

- [ ] 상태(draft·reviewed·active·deprecated)와 전이 규칙 구현
- [ ] diff로 MAJOR·MINOR·PATCH를 자동 제안하는 판정기 (위 기준표)
- [ ] 활성 버전 조회 API: 실행기는 이 API만 사용
- [ ] 검토 기록: 검토자, 결정, 사유, 근거 diff, replay 결과
- [ ] 원천 런북 변경 시 연결 스킬에 표시
- [ ] 반복 승격 규칙: 같은 원인·같은 조치가 정해진 횟수 이상이면 결정론적 자동화 제안

### C-7. 런북 스킬 변환

- [ ] 입력·출력 계약: 런북 md + 도구 레지스트리(D-8) → skill.yaml, SKILL.md, review\_items.json
- [ ] 결정적 파서(frontmatter·절)와 LLM 추출(분기 조건·도구 매핑, JSON 출력 강제) 분리 구현
- [ ] 스키마 검증 → C-10 비교 → 검토 항목 생성
- [ ] C-1\~C-4 런북 4개를 변환해 사람이 쓴 스킬과 비교

### C-10. 런북·스킬 일관성 검사

- [ ] 위 C-10 검사 항목 5개 구현, 결과는 JSON + 사람이 읽는 요약
- [ ] 분기 하나를 일부러 지운 스킬, 출처 없는 노드를 넣은 스킬로 검출 테스트
- [ ] 결과를 C-9 검토 기록에 첨부

### C-8. 런북 신규 생성

- [ ] 근거 선택: B-12 사건 기록(같은 Signal·Cause), 제공 문서 검색, KG 이웃 스킬
- [ ] 런북 초안 생성 → 절마다 출처, 근거 없는 절은 "미확인"
- [ ] 생성물은 C-7로 넘기고 status=draft 강제, 실행 차단 테스트
- [ ] 평가: 기존 런북 하나를 가리고 재생성해 원본과 비교 (leave-one-out)

## D 카드: 조사·원인 분석

### D-2. 적용 가능한 스킬 선택

1차 선택은 LLM이 아니라 결정론적 조건 매칭으로 한다. 같은 알럿에 같은 스킬이 골라져야 "일치·불일치 사례 시험"이 성립하고, 선택 근거도 조건 목록으로 바로 제시할 수 있다. Bian Que도 운영 환경에서 이벤트 메타데이터에 대한 키워드 매칭으로 스킬을 골랐고, 더 정교한 라우팅은 향후 과제로 남겼다. 경험 그래프 기반 선택은 F 에픽 이후 이 매처와 비교하는 대상으로 둔다(C-7 검증 계획의 비교 2).

**선택 순서**

1. 정규화: B-10 사건 객체를 Signal 어휘집(C-6) 기준으로 바꾼다. 알럿 이름, 서비스, 네임스페이스, 프로파일.
2. 후보 필터: C-9 활성 버전 조회 API에서 active 스킬만 받는다. applies\_when의 알럿·프로파일 조건을 확인하고, context의 required 항목을 실제로 조회할 수 있는지 확인한다.
3. 순위: 더 많은 조건이 맞는 스킬(더 구체적인 스킬)을 우선한다. 동률이면 선택하지 않고 동률 사유로 반환한다.
4. 결과 반환: 선택 스킬과 버전, 맞은 조건 목록, 탈락 후보별 탈락 이유.

**맞는 스킬이 없을 때**

| 사유 코드 | 뜻 | 후속 경로 |
| --- | --- | --- |
| NO\_ALERT\_MATCH | 이 알럿을 다루는 스킬이 없음 | 스킬 밖 조사 에이전트(읽기 전용, 조치안은 승인 등급 상향) + C-8 런북 생성 요청 |
| PROFILE\_MISMATCH | 알럿은 맞지만 프로파일이 다름 | 같은 경로. 다른 프로파일 스킬을 그대로 쓰지 않음 |
| ONLY\_DRAFT | 맞는 스킬이 draft·reviewed 상태뿐 | 실행하지 않고 검토 대기 안내 |
| CONTEXT\_UNAVAILABLE | 필수 지식·데이터를 불러올 수 없음 | 실행하지 않고 누락 항목 안내 |
| AMBIGUOUS | 같은 구체성의 후보가 둘 이상 | 후보 목록과 함께 사람에게 선택 요청 |
| STALE\_KNOWLEDGE | 맞는 스킬이 broken 상태의 참조를 씀 | 실행하지 않고 깨진 참조 목록 안내, F-4 검토 큐에 등록 |

**작업 세부사항**

- [ ] 입력 계약: B-10 사건 객체 → 정규화된 Signal (C-6 어휘집과 합의)
- [ ] 매처 구현: active 필터 → applies\_when → profile → required context 확인
- [ ] 순위 규칙과 동률 처리
- [ ] 출력 스키마: selected(skill\_id, version), matched\_conditions, rejected\[{skill\_id, reason}\], no\_match\_reason
- [ ] 사유 코드 5종과 후속 경로 연결 (D8 결정과 맞춤)
- [ ] 선택 결과를 트레이스 속성으로 기록 (skill\_id, skill\_version, 선택 사유)
- [ ] 시험셋: C-1\~C-4 알럿별 일치 사례 4개 + 불일치 사례(알럿 없음, 프로파일 다름, draft만 존재, 필수 context 없음, 동률) 각 1개 이상. A-8 시나리오로 생성

* 완료 확인: 카드 완료 기준 두 줄을 시험셋 결과표로 증명
* 선행 확인: C-9 활성 버전 API, B-10 사건 객체 형식, C-6 Signal 어휘집

### D-3. 스킬 기반 조사 실행

실행기는 skill.yaml 그래프를 따라가는 결정론적 상태 기계로 만들고, LLM은 원시 데이터를 정해진 형식으로 해석하는 자리와 최종 진단문 작성에만 쓴다. 분기(decide 노드)는 근거 키에 대한 조건식을 코드가 평가한다. 다음 단계를 유연하게 고르는 탐색은 스킬 안이 아니라 D-2의 "스킬 밖 조사 에이전트"가 맡는다. LG U+ 발표의 "유연한 탐색은 AI, 확정된 실행은 코드" 구분을 스킬 경계에 맞춘 것이다.

**노드별 실행 방식**

| 노드 | 실행 주체 | 하는 일 |
| --- | --- | --- |
| check | 고정 어댑터 (D8) | 등록된 읽기 도구 호출, 결과를 out 키로 저장. interpret가 있으면 LLM이 원시 결과를 정해진 out 형식으로 변환하며, 원시 로그·알럿은 비신뢰 입력으로 감싼다 |
| decide | 코드 | edges의 when 조건식 평가. 필요한 키가 없으면 추측하지 않고 "미해결"로 표시한 뒤 escalate로 간다 (D10) |
| act | 코드 | 조치를 실행하지 않고 조치안(PR 템플릿 + 인자 + 승인 해시 대상)을 만들어 E 단계로 넘긴다 |
| verify | E 단계 | D-3에서는 검증 조건만 조치안에 첨부 |
| escalate | 코드 | 담당자·사유·지금까지의 근거를 묶어 전달 |

**실행 상태**

selected → investigating → proposing(조치안 생성) → handed\_off(E로 전달) / escalated / stopped(한도 초과) / closed(조치 불필요)

**중단·종료 조건**

- 정상 종료: act·escalate 노드 도달, 또는 조치 불필요로 판정
- 한도 초과: 최대 단계 수, 최대 도구 호출 수, 전체 제한 시간, 토큰 예산 중 하나라도 넘으면 즉시 멈추고 부분 기록을 남긴다
- 반복 방지: 같은 노드 재방문 횟수 상한
- 도구 오류: 일시 오류는 1회 재시도, 이후에는 노드를 실패로 기록하고 on\_error 엣지 또는 escalate로 간다

한도를 명시하는 근거로, Datadog은 교사 모델 조사도 8턴, 도구 5개, 64K 컨텍스트로 일부러 제약했고 SlackOps는 1회 실행 비용(약 $0.15)을 공개했다.

**기록 (카드 완료 기준 "단계·도구 결과·판단 이력")**

노드마다 이벤트 하나: node\_id, 입력, 도구 요청과 실제 실행 결과(상태 포함), out 값, 선택한 엣지와 그 이유(평가한 조건식과 값), 시각. 같은 내용을 OTel 스팬(skill\_id·skill\_version·node\_id 속성)으로도 보낸다. 실행이 끝나면 원인 후보·근거 링크·반대 근거·상태를 담은 진단 출력을 만든다.

**조치 실행 모드 (D14)**

| 모드 | 동작 | 허용 환경 |
| --- | --- | --- |
| suggest | 조치안만 만들고 실행하지 않음 | 모든 환경 |
| approve (기본) | 조치마다 사람이 승인한 뒤 실행 (v2 결정) | 운영 |
| policy-auto | 사람이 미리 승인한 정책(조치 템플릿, 대상 범위, 횟수·규모 한도) 안에서는 자동 실행하고, 벗어나면 approve로 전환 | 샌드박스·평가(G-8 재시험)의 기본값. 운영은 팀·멘토 합의 시에만 |

policy-auto도 사람 승인을 없애는 게 아니라 승인 시점을 "매 실행"에서 "정책 등록 시"로 옮기는 것이다. 조건은 다음과 같다.

- 정책에 등록할 수 있는 조치는 되돌릴 수 있고 영향 범위가 제한된 것만
- 승인 해시는 정책 ID와 정책 내용에 묶고, 정책이 바뀌면 자동 실행 중단
- verify 사후 조건이 실패하면 자동 실행을 멈추고 approve 모드로 전환 후 사람 호출
- 자동 실행도 요청·승인(정책 ID)·실행·검증 이벤트를 똑같이 기록

모드는 프로파일에서 환경별로 정하고(`autonomy: {sandbox: policy-auto, production: approve}`), act 노드의 max\_autonomy가 그 조치의 상한이다.

**작업 세부사항**

- [ ] 상태 기계 구현: 실행 상태 7종과 전이 규칙
- [ ] 노드 실행기: check(어댑터 호출 + interpret), decide(조건식 평가), act(조치안 생성), escalate
- [ ] 조건식 평가기: 키 누락 시 미해결 처리, 평가 과정 기록
- [ ] 한도·반복 방지·도구 오류 처리
- [ ] 노드 이벤트 기록과 OTel 스팬 연결 (B-12 저장 형식과 합의)
- [ ] 진단 출력 생성 (LLM, D-9 연결 설정 사용)
- [ ] 조치 실행 모드 3종과 정책 범위 검사
- [ ] 사후 조건 실패 시 approve 전환
- [ ] 시험: C-1\~C-4 시나리오 정상 실행 / 도구 응답 지연으로 한도 초과 / 필수 키 누락 / 도구 오류 / 로그에 지시문을 심은 인젝션 사례에서 지시를 따르지 않는지

* 선행 확인: D-1 읽기 도구 목록, D-2 출력 형식, D-9 LLM 설정

## F 카드: KG·지식 개선

### F-1. 운영 지식그래프 구성

그래프는 원본이 아니라 다시 만들 수 있는 파생물로 둔다. 원본은 세 곳이다. 런북·스킬은 Git, 사건·실행 기록은 B-12, 자원 상태는 Kubernetes·ArgoCD API다. 그래프는 이 셋에서 결정론적으로 적재하고, LLM이 노드나 관계를 직접 만들지 않는다. LG U+ 코드베이스 발표의 "자산은 문서가 아니라 다시 만드는 과정", "AI가 사실을 만들지 않게 해야 틀렸을 때 고칠 수 있다"는 원칙을 따른다.

**세 개의 층**

| 층 | 노드 | 적재 원본 |
| --- | --- | --- |
| 자원 | Service, Workload(Deployment 등), ConfigRevision(배포·설정 리비전), Invariant | K8s·ArgoCD API, 프로파일 정의 |
| 절차 | Alert, Signal, Runbook, Skill, SkillNode, Profile | Git (런북·스킬), C-6 Signal 어휘집 |
| 경험 | Incident, Execution, ToolCall, Action, Outcome | B-12 사건 기록, D-3 실행 이벤트 |

Pod는 수명이 짧아 독립 노드로 계속 두지 않고, 사건에 묶인 근거로만 기록한다(Incident-observed→Pod 스냅샷).

**주요 관계**

| 관계 | 뜻 |
| --- | --- |
| Workload -part\_of→ Service | 자원 소속 |
| Workload -running→ ConfigRevision | 특정 시점에 돌던 리비전 |
| Service -affects→ Invariant | 이 서비스 장애가 위협하는 불변식 |
| Alert -emits→ Signal | 정규화된 신호 |
| Skill -applies\_to→ Alert / Profile | 적용 조건 (applies\_when에서 적재) |
| Skill -derived\_from→ Runbook | 원천 런북과 커밋 |
| Skill -contains→ SkillNode | 스킬 내부 단계 |
| Incident -triggered\_by→ Alert, -involves→ Workload | 사건과 자원 |
| Execution -ran→ Skill(버전), -visited→ SkillNode | 실행 경로 |
| ToolCall -at→ SkillNode, Action -at→ SkillNode | 실행 기록과 스킬 노드 연결 (telemetry 속성으로 자동 생성) |
| Execution -resulted\_in→ Outcome | 승인·거절·복구 여부 |
| Service -calls→ Service | 서비스 간 호출 (Tempo 트레이스에서 적재) |

**모든 관계에 붙는 속성 (카드 완료 기준 "근거·유효 시점·버전")**

source(원본 위치: Git 커밋, B-12 사건 ID, API 조회 시각), observed\_at, valid\_from, valid\_to(현재 유효하면 비움), version(스킬·런북 버전 또는 리비전), status(확인·추론·미해결). F-4의 "오래된 지식" 판단은 valid\_to와 ConfigRevision 변화로 한다.

**기준 질의 (완료 확인용)**

1. 사건 X와 관련된 서비스·워크로드·당시 리비전·적용 가능 스킬
2. 사건 X에서 실행된 스킬 버전과 방문한 노드, 실행한 도구, 결과
3. 관계 R의 원본, 관찰 시각, 유효 기간, 버전
4. 불변식 I를 위협하는 서비스와 이를 보호하는 스킬

**작업 세부사항**

- [ ] 노드·관계 스키마 정의 (위 표 기준, C-6 스키마의 ID 체계와 맞춤)
- [ ] 적재기 3종: Git(런북·스킬), B-12(사건·실행), K8s·ArgoCD(자원·리비전)
- [ ] 관계 공통 속성(source·observed\_at·valid\_from·valid\_to·version·status) 구현
- [ ] 전체 재생성 스크립트: 그래프를 지우고 원본에서 다시 만들어도 같은 결과인지 확인
- [ ] 기준 질의 4개 구현
- [ ] 예제 사건 연결: OTel Demo cart 장애 주입 사건 1건을 적재해 질의 1\~3 확인

* 선행 확인: C-6 ID 체계·Signal 어휘집, B-12 저장 형식, B-4 배포·설정 이력

### F-2. 관련 자원·사례 탐색

과거 사례는 그래프의 명시적인 공통점과 텍스트 유사도를 단계적으로 써서 찾고, 왜 골랐는지와 현재와 무엇이 다른지를 항상 함께 돌려준다. 과거 원인은 현재 진단에 "가설"로만 들어간다. Bian Que도 최근 사례를 추론 직전에 작업 메모리로 불러와 반복 패턴을 알아보게 하는 용도로 썼고, 판정 근거로 쓰지는 않았다.

**탐색 입력**

현재 사건의 Signal 집합, 서비스·워크로드, 당시 리비전, 프로파일, 선택된 스킬(D-2)과 지금까지의 근거(D-3 중간 결과).

**후보 점수 (결정론적, 피처별로 설명 가능)**

| 피처 | 뜻 |
| --- | --- |
| shared\_signal | 정규화된 Signal이 같다 |
| same\_service | 같은 서비스·워크로드 |
| path\_overlap | 같은 스킬에서 방문한 노드가 겹친다 |
| change\_before | 두 사건 모두 직전에 리비전 변경이 있었다 |
| outcome | 과거 조치가 승인·복구에 성공했는지 |
| recency | 마지막 성공 사용 이후 경과 시간 기준 감쇠 (F-4 지식 가중치) |
| importance | 연결된 사건의 심각도와 보호 불변식 여부 (F-4 지식 가중치) |

**단계형 탐색 (D12)**

| 단계 | 방식 | 시점 | 역할 |
| --- | --- | --- | --- |
| 1 | 구조 필터 + 피처 매칭 | MVP | 확실한 후보, 선택 이유를 피처로 설명 |
| 2 | 텍스트 임베딩(사건 요약, 로그 템플릿) + BM25 혼합 | MVP | 처음 보는 표현·다른 서비스의 유사 사례로 후보 확장 |
| 3 | 그래프 임베딩(경험 그래프) | 사례가 쌓인 뒤 연구 실험 | v2 기여 지점. "같은 불변식을 위협하는 사례" 묶기 |
| 공통 | 피처로 재정렬, 어느 단계에서 찾았는지 표시 | 전 단계 | 임베딩으로만 찾은 후보는 신뢰도 낮음으로 표시 |

피처 매칭만으로는 Signal 어휘집에 있는 신호끼리만 연결되어, 처음 보는 알럿이나 다른 서비스의 유사 장애처럼 과거 사례가 가장 필요한 상황에서 재현율이 0이 된다. 반대로 임베딩만 쓰면 숫자 시계열인 메트릭을 잘 표현하지 못하고, 증상 문장은 비슷하지만 원인이 다른 사례를 섞을 위험이 커진다. LG U+ 코드베이스 사례도 Dense + BM25 + RRF 하이브리드 검색을 별도 벡터 DB 없이 프로세스 안에서 계산했고, Bian Que도 KV·KKV 인덱스와 벡터 인덱스를 함께 썼다. 그래프 임베딩을 MVP에서 빼는 이유는 데이터 양이다. A-8 주입으로 쌓을 사례는 수십\~수백 건 규모라 학습된 그래프 임베딩이 불안정할 가능성이 높다.

**사례별 출력**

case\_id, retrieved\_by(1·2·3단계), 선택 이유(맞은 피처), 현재와의 차이(리비전·프로파일·Signal·시간대), 과거 원인(상태 "과거 사례 기준, 현재 미확인"), 과거 조치와 결과, 원본 링크(B-12 사건).

**과거 원인을 확정 원인으로 쓰지 않는 장치 (카드 완료 기준)**

- D-3 진단 출력의 원인 후보에 출처 필드를 두고, 과거 사례에서 온 후보는 source=past\_case, status=inferred로 고정한다.
- 현재 사건의 근거가 붙기 전에는 inferred에서 confirmed로 올릴 수 없다.
- 진단문 생성 시 과거 사례 내용은 비신뢰 입력과 같은 방식으로 구분해 넣는다.

**관련 자원 탐색**

같은 서비스의 워크로드·현재 리비전·직전 리비전, 영향받는 불변식, 이 서비스가 호출하거나 호출받는 서비스(F-1의 Service -calls→ Service).

**평가 누수 방지**

G-8 재시험이나 C-7 비교 실험에서 사건을 다시 돌릴 때는 그 사건 자신과 그 이후 사건을 탐색 대상에서 뺀다(시점 기준 차단). 그렇지 않으면 정답을 미리 본 결과가 된다. Datadog도 평가 사건을 학습 데이터 생성 이후 시점으로 분리했다.

**작업 세부사항**

- [ ] 탐색 입력 계약 정의 (D-2·D-3 출력과 맞춤)
- [ ] 피처 7종 계산과 점수 규칙
- [ ] 사건 요약·로그 템플릿 텍스트 저장과 임베딩 모델·버전 기록
- [ ] 2단계 하이브리드 검색(임베딩 + BM25) 구현
- [ ] 사례별 출력 스키마: retrieved\_by·선택 이유·차이·과거 원인 상태·원본 링크
- [ ] D-3 진단 출력에 source 필드 추가와 inferred 고정 규칙
- [ ] 관련 자원 질의 (Service -calls→ Service 포함)
- [ ] 시점 기준 차단 옵션
- [ ] skill.yaml의 context.recent\_cases가 이 기능을 호출하도록 연결
- [ ] 시험: 같은 장애를 두 번 주입해 두 번째 사건에서 첫 사건이 선택되고 차이가 표시되는지 / 원인이 다른 장애를 주입했을 때 과거 원인이 확정으로 올라가지 않는지

* 선행 확인: F-1 기준 질의, B-12 사건 요약 필드

### F-3. 스킬 관계 정의·조회

스킬 관계는 skill.yaml의 relations 블록에 사람이 작성하고 Git 리뷰를 거친 것이 원본이다. 경험 그래프(F-1)가 관계를 제안할 수 있고, 관계 유형과 환경별 모드에 따라 review 또는 auto로 반영한다. SkillDAG는 에이전트가 실행 근거와 함께 엣지를 바로 커밋하게 했지만, 우리는 관계가 실행 순서와 조치 충돌 판단에 쓰이므로 위험한 관계는 항상 사람 검토를 거친다.

**관계 유형**

| 우리 관계 | 뜻 | 사용처 | 참고 문헌의 대응 관계 |
| --- | --- | --- | --- |
| requires (선행) | A를 실행하기 전 B의 출력이 필요 (예: 최근 변경 확인) | D-3 실행 전 선행 스킬의 check 노드를 먼저 실행 | SkillGraph prerequisite |
| shares (공용) | 여러 스킬이 같은 하위 단계를 씀 | D3 결정의 "공통 단계는 공유 노드" 구현 | HiSkill decomposes\_to |
| alternative\_to (대체) | 같은 신호에 대한 다른 접근, 조건부 | D-2가 CONTEXT\_UNAVAILABLE·PROFILE\_MISMATCH일 때 후보 | HiSkill compatible\_with에 가까움 |
| follow\_up (다음 조사 후보) | 실행 결과가 특정 상태로 끝나면 이어서 볼 스킬 | D-3이 미해결로 끝났을 때 다음 후보 제시 | HiSkill recovers\_with |
| conflicts\_with (충돌) | 두 스킬의 조치가 같은 대상에 반대 방향으로 작용 | D9 다중 매칭 시 함께 실행 금지 | SkillDAG conflicts\_with |

모든 관계에는 조건(when), 적용 버전 범위, 출처(사람 작성·경험 제안), 상태(proposed·approved·auto\_applied), 근거를 단다.

**관계 반영 모드 (D13)**

| 관계 | review (기본) | auto 허용 여부 |
| --- | --- | --- |
| alternative\_to, follow\_up | draft → C-9 검토 | 허용. 경험 그래프 근거가 기준(예: 같은 경로 성공 N회)을 넘으면 자동 반영하되 "자동 반영" 표시와 사후 검토 큐에 등록 |
| requires, conflicts\_with | draft → C-9 검토 | 불허. 실행 순서와 조치 충돌 판단에 직접 쓰이므로 항상 사람 검토 |
| shares | draft → C-9 검토 | 불허. 스킬 본문 구조 변경이라 C-9 버전 규칙(MINOR 이상)을 따름 |

모드는 프로파일에서 환경별로 정한다. 조언성 관계는 잘못돼도 "후보가 하나 더 보이는" 정도지만, requires와 conflicts\_with는 잘못되면 실행 경로와 안전 판단이 바뀐다.

**검사 (카드 완료 기준 "잘못된 참조와 순환 검출")**

- 잘못된 참조: 대상 스킬이 없거나 active가 아니거나 버전 범위에 맞는 버전이 없음, deprecated 대상
- 순환: requires는 DAG여야 하며 위상 정렬로 검사. follow\_up은 순환이 생길 수 있으므로 체인 최대 깊이를 두고 같은 스킬 재방문을 금지
- 부적합 연결: requires 대상의 출력(out)에 필요한 키가 없음 / alternative\_to인데 두 스킬의 applies\_when 신호가 겹치지 않음 / 프로파일이 서로 배타적 / conflicts\_with 관계인 두 스킬이 함께 선택됨

**조회 (카드 완료 기준 "조건에 맞는 선행·대체 스킬")**

스킬과 현재 조건(Signal, 프로파일, 실행 결과 상태)을 주면 위상 순서로 정렬한 선행 스킬, 조건을 만족하는 대체 스킬, 결과 상태에 맞는 다음 조사 후보를 돌려준다. 각 항목에 맞은 조건과 관계 근거를 함께 붙인다.

**작업 세부사항**

- [ ] relations 블록 스키마 정의 (C-6 스키마에 추가)
- [ ] F-1 그래프에 관계 5종 적재 (Skill -requires→ Skill 등, 공통 관계 속성 포함)
- [ ] 검사기: 잘못된 참조, requires 순환(위상 정렬), follow\_up 깊이·재방문, 부적합 연결 4종
- [ ] 조회 API: 선행·대체·다음 후보, 조건과 근거 포함
- [ ] D-2(대체 후보)·D-3(선행 실행, 다음 후보)과 연결
- [ ] 경험 그래프 기반 관계 제안 경로 (F-5·F-6과 연결)
- [ ] 관계 반영 모드(review·auto)와 auto 허용 관계 제한 구현
- [ ] 자동 반영 관계의 사후 검토 큐
- [ ] 시험: 일부러 만든 순환, 없는 스킬 참조, 출력 키 누락, 충돌 스킬 동시 선택 사례가 모두 검출되는지

* 선행 확인: C-9 활성 버전 API, F-1 그래프 스키마
* 근거 확인 수준: SkillGraph·HiSkill은 검색 결과로 관계 유형만 확인, SkillDAG(arXiv 2606.03056)는 검색 결과에서 conflicts\_with와 온라인 엣지 편집 방식만 확인

### F-4. 운영 지식 검토·갱신

오래된 지식은 결정론적 신호로 찾아 표시하고, 갱신은 사람이 검토한 새 버전으로만 한다. 자동으로 고쳐 쓰지 않는다. 4주차 구현에서 flagd 설정의 플래그 이름(cartFailure)이 서비스 코드가 실제로 조회하는 키(cartServiceFailure)와 달라 장애 주입이 동작하지 않을 뻔했던 사례가, 지식이 현실과 어긋나는 전형이다. 나이 자체는 검토 신호로 쓰지 않고 우선순위 가중치로만 쓴다.

**대상 지식**

F-1 그래프의 관계, 스킬·런북이 참조하는 식별자(서비스·워크로드 이름, 메트릭 이름, 로그 템플릿, flag 키, 도구 ID), 프로파일 지식 항목, 과거 사례의 원인 기록.

**판단 신호**

| 신호 | 판정 | 예 |
| --- | --- | --- |
| 참조 소실 | broken | 스킬이 쓰는 메트릭이 Prometheus에 없음, flag 키가 현재 flagd 설정에 없음, 도구가 레지스트리에서 빠짐, 워크로드 삭제 |
| 리비전 변경 | needs\_review | 참조하는 워크로드에 새 ArgoCD sync·설정 변경이 생김 (B-4 이력) |
| 실행 결과 모순 | needs\_review | 최근 실행이 같은 노드에서 반복 실패하거나, 조치 후 verify가 반복 실패 (F-5로 넘김) |

**지식 가중치 (D16)**

지식 항목마다 가중치 = 최근성 × 중요도로 두고, F-2 사례 탐색과 스킬의 context 로딩 순서에 쓴다.

- 최근성은 만든 시점이 아니라 마지막으로 실행에 쓰여 성공한 시점 기준의 지수 감쇠다. 계속 쓰이는 지식은 오래돼도 가중치가 유지된다.
- 중요도는 연결된 사건의 심각도와 보호 불변식 여부로 정한다.
- 고정(pinned) 지식은 감쇠하지 않는다: 비즈니스 불변식, 프로파일 규칙, 고심각도 사건에서 나온 지식.
- 가중치가 낮다고 지우지 않는다. 기준 아래로 떨어지고 고정이 아닌 항목만 "정리 후보"로 표시하고, 삭제는 검토 후에 한다.

근거: [Google SRE 책](https://sre.google/sre-book/introduction/)은 장애의 약 70%가 운영 중인 시스템의 변경에서 비롯된다고 정리했다. [Generative Agents](https://arxiv.org/pdf/2304.03442)는 기억을 최근성·중요도·관련성의 합으로 꺼내고, 최근성은 마지막으로 꺼낸 시점 기준 지수 감쇠로 계산했다. SkillGraph는 성공 경로의 엣지를 강화하고 전체를 감쇠시켜 약한 엣지를 가지치기했고, Bian Que에서 피드백을 끈 쪽은 13일 만에 정확도가 약 75%에서 약 32%로 떨어졌다. 반대로 드물지만 치명적인 장애(인증서 만료, 분기 배치)와 불변식은 나이로 판단하면 필요할 때 묻히므로 중요도와 고정 규칙으로 보호한다. SkillForge도 빈도 5% 미만의 장애를 일부러 FAQ로 남겼다. 감쇠 계수는 우리 환경에 맞는 근거가 없어 정하지 않았다.

**상태와 이력**

valid → needs\_review / broken → updated(새 버전). 갱신되면 이전 지식의 valid\_to를 채우고 새 지식을 valid\_from으로 시작한다(F-1 공통 속성). 이전 내용, 갱신 사유, 근거(B-4 diff, 소실된 식별자 목록), 검토자를 함께 남긴다. 런북·스킬 수정은 Git PR로 C-9를 타고, 프로파일·지식 항목은 같은 방식으로 버전을 남긴다.

**설계 원칙 두 가지**

- 값은 문장에 박지 않고 키로 참조한다. 임계값·서비스 이름·flag 키를 런북 문장 안에 직접 쓰면 원천이 바뀌어도 탐지되지 않는다. LG U+ 코드베이스 발표도 서술 속 숫자가 원천 갱신 뒤 낡는 문제를 겪고 "값 참조 유지"를 품질 장치로 넣었다.
- 검사기 자체를 시험한다. 일부러 깨진 참조를 넣어 실제로 잡히는지 확인한다. 같은 발표의 negative test 장치다.

주기적 정리의 근거로, Bian Que는 매일 오프라인으로 지식베이스의 중복을 없애고 모순을 정리하며, 수정 사항은 그 주기를 기다리지 않고 단기 사례 메모리로 즉시 반영했다.

**작업 세부사항**

- [ ] 판단 신호 3종과 판정 규칙 정의
- [ ] 참조 추출기: 스킬·런북·프로파일에서 외부 식별자 목록 추출 (C-6 스키마 기준)
- [ ] 참조 검증기: Prometheus 시계열, Loki 로그 템플릿, flagd 설정, 도구 레지스트리, K8s 리소스와 대조
- [ ] B-4 배포·설정 이력과 비교해 needs\_review 표시
- [ ] 지식 가중치(최근성 × 중요도)와 고정 지식 규칙 구현
- [ ] 정리 후보 표시와 검토 후 삭제 경로
- [ ] 상태 전이와 이력 저장 (valid\_from·valid\_to, 사유, 근거, 검토자)
- [ ] 검토 큐와 갱신 경로 (런북·스킬은 C-9, 지식 항목은 버전 기록)
- [ ] negative test: 깨진 메트릭 이름, 없는 flag 키, 삭제된 워크로드를 넣어 검출 확인
- [ ] C-6 골드패스 lint에 "값은 키로 참조" 규칙 추가

* 선행 확인: F-1 공통 관계 속성, B-4 이력 형식, D-8 도구 레지스트리

### F-5. 대응 결과에서 개선점 추출

개선점은 결정론적 규칙으로 실행 기록에서 찾고, 모든 항목은 실제 기록(이벤트 ID)을 근거로 단다. LLM은 찾은 항목을 요약하고 수정 가설을 문장으로 쓰는 데만 쓴다. 규칙에 걸리지 않고 LLM만 제안한 항목은 "추가 검토"로 분리한다(카드 완료 기준). 구조는 SkillForge의 실패 분석(실패 사례를 여러 차원으로 나눠 구조화된 기록을 만들고, 묶어서 스킬의 특정 위치에 연결)을 SRE 실행 기록에 맞게 바꾼 것이다.

**입력**

D-3 노드 이벤트, E 단계의 승인·거절·수정 기록(승인자가 고친 diff 포함), E-9 복구 검증 결과(사후 조건 통과 여부), 샌드박스에서는 A-8 주입 기록(정답 원인).

**개선 유형과 탐지 규칙**

| 유형 | 탐지 규칙 | 연결 위치 |
| --- | --- | --- |
| missing\_check (누락 확인) | 정답 원인이나 승인자 수정에 필요했던 근거를 어떤 check 노드도 수집하지 않음, 또는 decide에서 필요한 키가 없어 미해결로 끝남(D10) | 추가할 check 노드 |
| wrong\_branch (잘못된 분기) | 선택된 엣지가 가리킨 원인이 정답 원인과 다름, 또는 승인자가 다른 조치로 바꿈 | 해당 엣지의 when 조건 |
| failed\_action (실패한 조치) | 승인 후 실행했지만 사후 조건 실패, 또는 조치안이 거절됨 | act 노드, 조치 템플릿 |
| unnecessary\_query (불필요한 조회) | check 노드의 out 키를 이후 어떤 decide·act도 쓰지 않음, 또는 같은 도구를 같은 인자로 반복 호출 | 삭제 후보 노드 |
| knowledge\_gap (지식 문제) | context로 불러온 지식 항목이 틀렸거나 낡음 | 스킬이 아니라 F-4 지식 갱신으로 보냄 |
| execution\_noise (실행 잡음) | 도구·LLM 제공자 오류로 노드가 실행되지 않음 | 스킬 개선에서 제외, D-8·인프라 쪽으로 전달 |

마지막 두 유형은 일부러 분리했다. Bian Que도 피드백을 "검색 부족 → 데이터 선언 수정", "추론 오류 → 프롬프트 수정", "지식 자체가 틀림 → 지식 경로"로 나눠 보냈다. NeMo Relay 사례에서는 성공률 차이의 상당 부분이 도구가 실행되기도 전에 끝난 제공자 쪽 오류였다. 이런 잡음을 스킬 결함으로 세면 멀쩡한 스킬을 고치게 된다.

**항목 형식**

type, skill\_id·version, 위치(node\_id 또는 엣지), 결함 종류(missing·insufficient·incorrect, SkillForge 분류), 근거(이벤트 ID, 승인 diff, 검증 결과, 정답 원인), 근거 출처(ground\_truth·human\_correction·rule\_only), 배치 내 빈도, 근거 수준(충분·추가 검토).

근거 충분 조건: 탐지 규칙에 걸렸고, 실제 기록이 1건 이상이며, 정답 원인 또는 사람의 수정·거절 기록이 함께 있음(운영 사건의 사람 수정은 D17 기준). 나머지는 추가 검토.

**묶기**

개별 항목을 스킬·위치·유형별로 묶어 빈도와 대표 사례를 뽑는다. SkillForge도 실패 기록을 범주별로 집계해 반복되는 결함을 찾고 대표 사례를 골랐다. F-6은 묶인 결과를 입력으로 받는다.

**작업 세부사항**

- [ ] 개선 유형 6종과 탐지 규칙 정의
- [ ] 입력 수집: D-3 이벤트, E 승인·수정 기록, E-9 검증 결과, A-8 주입 기록 (B-12에서 조회)
- [ ] 규칙 엔진: 유형별 탐지, 데이터 흐름 분석(out 키 사용 여부), 반복 호출 검출
- [ ] 항목 형식과 근거 수준 판정
- [ ] 묶기: 스킬·위치·유형별 빈도와 대표 사례
- [ ] LLM 요약·수정 가설 생성 (근거 없는 항목은 추가 검토로 분리)
- [ ] knowledge\_gap → F-4, execution\_noise → D-8·인프라 전달 경로
- [ ] 시험: check 노드를 일부러 뺀 스킬 / 분기 조건을 뒤집은 스킬 / 효과 없는 조치 / 쓰지 않는 조회 추가 / 도구 응답 지연을 각각 주입해 올바른 유형으로 잡히는지

* 선행 확인: B-12 저장 형식, E-9 검증 결과 형식, E 승인 기록 형식

### F-6. 런북 재작성·스킬 개선안 생성

개선안은 문장을 통째로 다시 쓰지 않고, 스킬 그래프에 대한 구조화된 수정 연산으로 만든다. 같은 연산에서 스킬 diff와 런북 절 수정을 함께 생성하고, C-10 일관성 검사로 둘이 맞는지 확인한 뒤 draft로 저장한다. GraphSkillEvo가 노드 지침 수정, 노드 추가·삭제, 경로 조정이라는 구조 연산으로 스킬을 고친 방식과, SkillForge의 세 원칙(최소 수정, 기존의 올바른 동작을 해치지 않음, 모든 수정은 실패 근거에 연결)을 따른다.

**수정 연산**

| 연산 | 대응하는 F-5 유형 | 런북 쪽 변경 |
| --- | --- | --- |
| add\_check | missing\_check | 확인 순서에 항목 추가 |
| update\_condition | wrong\_branch | 원인별 분기의 판단 근거 수정 |
| update\_action | failed\_action | 조치 절의 템플릿·인자 수정 |
| add\_branch | wrong\_branch (새 원인 유형) | 원인별 분기에 새 갈래 추가 |
| remove\_node | unnecessary\_query | 확인 순서에서 항목 삭제 |
| update\_instruction | 요약·해석 품질 문제 | 해당 절 문구 수정 |

연산마다 근거(F-5 항목 ID), 이유, 기대 효과(어떤 사례가 고쳐질지), 위험도를 단다. remove\_node는 SkillForge의 "작동하는 내용은 지우지 않는다" 원칙과 충돌하므로 위험도를 높게 매기고 G-8 퇴행 시험을 반드시 거친다.

**최소 수정 강제**

개선 계획에 적힌 위치(노드·엣지·런북 절) 밖을 건드린 초안은 검증기가 거부한다. LLM은 새 노드의 지침, 조건식, 런북 문장을 쓰는 데만 쓰고, 출력은 연산 스키마로 제한한다.

**런북과 스킬을 함께 고치는 방법**

런북이 원천이므로 원칙상 런북을 고치고 C-7로 다시 변환해야 하지만, 재변환은 고치지 않은 부분까지 흔들 수 있다. 그래서 같은 연산을 양쪽에 동시에 적용하고(스킬 노드의 from 앵커로 런북 절을 찾음), C-10으로 일치 여부를 확인한다. 불일치가 나오면 초안을 저장하지 않고 검토 항목으로 돌린다.

**초안 묶음 (카드 완료 기준 "수정 내용·이유·근거 비교")**

- 런북 diff, skill.yaml diff
- 변경표: 연산 ↔ 근거 ↔ 기대 효과 ↔ 위험도
- C-10 검사 결과
- C-9 버전 등급 제안(MAJOR·MINOR·PATCH)
- 퇴행 시험 대상 목록: 수정된 노드·엣지를 지나는 기존 성공 사례 (G-8 입력)

묶음은 status=draft, 병합하지 않은 PR로 저장한다. 활성 버전은 그대로 유지된다.

**작업 세부사항**

- [ ] 수정 연산 6종 스키마와 적용기 (스킬·런북 양쪽)
- [ ] F-5 묶음 → 개선 계획(위치·연산·근거) 생성
- [ ] LLM 초안 생성: 연산 스키마로 출력 제한
- [ ] 최소 수정 검증기: 계획 밖 위치 수정 시 거부
- [ ] C-10 검사와 불일치 시 검토 항목 반환
- [ ] 초안 묶음 생성: diff 2종, 변경표, 버전 등급 제안, 퇴행 시험 대상 목록
- [ ] draft PR 저장 (C-9 상태와 연결)
- [ ] 시험: F-5 시험에서 만든 결함 스킬 5종에 대해 올바른 연산이 나오는지, 계획 밖 수정이 거부되는지

* 선행 확인: F-5 항목 형식, C-7 변환기, C-10 검사기, C-9 버전 규칙

### F-7. 개선안 검토·승인

검토 대상은 F-6이 만든 초안 묶음(draft PR)이다. 검토에서 승인해도 바로 운영에 쓰이지 않고 "재시험 후보"가 될 뿐이며, 활성 버전은 F-8에서 재시험을 통과해야 바뀐다(카드 완료 기준 "재시험 전 기존 실행 버전 유지"). D-3 실행기는 C-9 활성 버전 API만 보므로 구조적으로 보장된다.

**검토 화면 (D19)**

원본 검토는 Git PR 리뷰에서 한다(D2 Git 결정과 같은 흐름). PR 본문에 봇이 F-6 변경표(연산 ↔ 근거 ↔ 기대 효과 ↔ 위험도), C-10 검사 결과, 버전 등급 제안, 근거 이벤트 링크를 붙인다. 웹 화면은 PR 목록·상태·근거 기록을 모아 보는 읽기용으로 두고, 승인 행위 자체는 PR에서 한다. SlackOps도 실제 변경은 GitHub App이 만든 PR로 검증했다.

**검토 기준**

- 근거 수준: 연산마다 F-5 근거가 "충분"인지
- 범위: 계획 밖 수정이 없는지(F-6 최소 수정 검증 통과 여부)
- 위험: remove\_node, 승인 등급·verify 변경이 있는지
- 불변식 영향: 수정이 보호 불변식이나 사후 조건을 바꾸는지
- 버전 등급: C-9 기준과 맞는지

**결정 종류**

| 결정 | 결과 | 기록 |
| --- | --- | --- |
| approve | status=reviewed, 재시험 후보로 지정, G-8 대상 사례 목록 첨부 | 검토자, 사유, 시각, 묶음 해시 |
| request\_changes | F-6으로 반환, 검토 의견은 human\_correction 근거로 F-5에 들어감 | 연산별 의견 |
| reject | 종료. 사유 코드: insufficient\_evidence, wrong\_attribution, risk\_too\_high, superseded | 사유 코드와 설명 |
| partial | 승인한 연산만으로 묶음을 다시 만들고 C-10을 다시 돌린 뒤 재검토 | 연산별 결정 |

거절·수정 기록도 버리지 않는다. v2 설계 원칙대로 거절된 개선안과 검토자가 고친 내용은 진화 루프의 입력이다.

**검토자 자격과 독립성**

- C-9 버전 기준표를 따른다: MAJOR는 리드급, MINOR는 담당자, PATCH는 간단 검토
- 초안을 만든 주체(LLM 또는 요청자)와 승인자는 달라야 한다
- LLM이 검토를 돕더라도 승인으로 세지 않는다. LG U+ Spotter 실험에서 별도 세션의 검토도 같은 오해에 합의한 사례가 있었다

**승인 바인딩**

승인은 묶음 해시(PR diff 포함)에 묶는다. 승인 뒤 묶음이 한 글자라도 바뀌면 승인이 무효가 되고 재검토로 돌아간다. 조치 승인에 쓴 SlackOps 방식을 지식 변경에도 그대로 적용한 것이다.

**함께 처리하는 큐**

F-3에서 auto로 반영된 관계(alternative\_to, follow\_up)의 사후 검토, F-4의 needs\_review·정리 후보도 같은 검토 화면에서 처리한다.

**작업 세부사항**

- [ ] PR 템플릿과 봇: 변경표, C-10 결과, 버전 등급, 근거 링크 자동 첨부
- [ ] 결정 4종 처리와 상태 연결 (C-9 reviewed, F-6 반환, 종료, 부분 재생성)
- [ ] 검토 기록 저장: 검토자, 결정, 사유 코드, 연산별 의견, 묶음 해시, 시각
- [ ] 검토자 자격 검사(버전 등급별)와 작성자·승인자 분리
- [ ] 승인 바인딩: 묶음 변경 시 승인 무효화
- [ ] 재시험 후보 지정과 G-8 대상 사례 목록 전달
- [ ] 통합 검토 큐: F-3 자동 반영 관계, F-4 needs\_review·정리 후보
- [ ] 읽기용 웹 화면 (FastAPI): PR 상태·근거·기록 조회
- [ ] 시험: 승인 후 묶음 수정 시 무효화 / 작성자 본인 승인 거부 / 자격 미달 검토자 거부 / 승인 후에도 활성 버전이 그대로인지

* 선행 확인: F-6 묶음 형식, C-9 상태·버전 규칙, G-8 입력 형식

### F-8. 개선 버전 재시험·적용

F-8은 G-8 재시험 결과를 받아 판정하고, 통과한 버전만 활성 버전으로 바꾼다. 활성 전환은 포인터 하나를 바꾸는 원자적 연산으로 하고, 이전 활성 버전은 그대로 남겨 언제든 되돌릴 수 있게 한다.

**재시험 통과 기준 (카드 완료 기준 "정한 재시험 기준을 통과한 버전만 적용")**

| 기준 | 판정 |
| --- | --- |
| 개선 대상 사례 | F-6이 고치려던 사례가 이제 통과 |
| 기존 성공 사례 | 퇴행 0건 (기존 버전에서 통과하던 사례가 후보 버전에서 실패하면 탈락) |
| 미확인 결과 | UNKNOWN·execution\_noise로 끝난 사례가 있으면 통과로 보지 않고 재실행 |
| 불변식 | 조치가 실행된 사례는 verify의 불변식 사후 조건 통과 |
| 비용 | 도구 호출 수·토큰·시간이 기존 대비 정한 한도 이상 늘지 않음 |

LLM이 들어가 결과가 실행마다 달라질 수 있으므로 사례마다 여러 번 실행해 다수결로 판정한다. NeMo Relay 튜토리얼은 과제 완수율이 반복 가능하게 오르거나, 완수율을 유지하면서 목표 지표가 좋아질 때만 개선이라고 부르라고 했다. 같은 글의 사례 분석에서는 성공률은 올랐지만 실패 상당수가 제공자 쪽 오류였고, 늘어난 호출 대부분이 한 과제의 회귀에서 나왔다. 그래서 통과 판정 전에 실패가 어느 단계에서 끝났는지 기록을 확인하고, 비용 증가가 특정 사례에 몰렸는지도 본다. 반복 횟수와 비용 한도는 근거 자료가 없어 정하지 않았다.

**적용 순서**

1. 판정 결과(사례별 결과, 통과 기준별 판정, 재시험 기록 해시)를 저장한다.
2. 통과하면 샌드박스 프로파일의 활성 포인터를 먼저 바꾸고, 그다음 운영 프로파일로 넓힌다(D14 환경 구분).
3. 활성 전환 시 이미 실행 중인 조사는 시작할 때의 버전을 끝까지 쓴다(버전 고정).
4. 적용 이력에 이전 버전, 새 버전, 판정 해시, 승인 기록(F-7), 적용자, 시각을 남긴다.

**복원 (카드 완료 기준 "이전 버전으로 복원")**

- 이전 활성 버전으로 포인터를 되돌리는 연산 하나로 복원한다. 복원도 적용 이력에 같은 형식으로 남긴다.
- 적용 후 관찰 기간 동안 F-5가 새 버전에서 퇴행(wrong\_branch·failed\_action 증가)을 잡으면 이전 버전으로 되돌린다(D20).
- 복원 경로 자체를 시험한다. 적용한 직후 복원했다가 다시 적용해 상태가 일치하는지 확인한다.

**작업 세부사항**

- [ ] G-8 결과 수신과 통과 기준 5종 판정기
- [ ] 반복 실행 결과의 다수결 판정과 실패 종료 단계 확인
- [ ] 활성 포인터 전환(원자적)과 실행 중 조사의 버전 고정
- [ ] 환경별 단계 적용 (샌드박스 → 운영)
- [ ] 적용·복원 이력 저장
- [ ] 복원 연산과 관찰 기간 퇴행 감지 연결 (F-5)
- [ ] 시험: 퇴행 사례가 섞인 후보 거부 / 미확인 결과가 있는 후보 보류 / 적용 → 복원 → 재적용 후 상태 일치 / 전환 중 실행 중인 조사의 버전 유지

* 선행 확인: G-8 결과 형식, F-7 승인 기록, C-9 활성 버전 API

## G 카드: 시험·평가

### G-8. 런북·스킬 개선 후 기존 사례 재시험

재시험은 두 방식을 섞는다. 조사 경로의 변화는 저장된 도구 응답을 그대로 다시 주는 기록 재생으로 보고, 조치와 불변식 회복은 샌드박스에서 장애를 다시 주입하는 실환경 재현으로 본다. 기록 재생은 환경 변화를 빼고 스킬 변경의 효과만 비교할 수 있다. NeMo Relay 튜토리얼도 실시간 검색이 들어간 과제를 A/B 비교하려면 응답을 캡처해 두 버전에 같은 응답을 주라고 했다.

**재시험 사례 선정 (카드 완료 기준 "기존 성공 사례와 개선 대상 사례 모두 시험")**

| 묶음 | 출처 | 목적 |
| --- | --- | --- |
| 개선 대상 | F-5 항목의 근거 사건 | 고치려던 결함이 해소됐는지 |
| 영향 범위 | F-6 퇴행 시험 대상 목록(수정된 노드·엣지를 지나는 기존 성공 사례) | 바뀐 경로에서 퇴행이 없는지 |
| 고정 회귀 세트 | G-9에서 관리. 스킬의 분기(엣지)마다 최소 1개 사례 | 수정 범위 밖의 숨은 퇴행 |

**재시험 방식 선택 (D21)**

| 변경 유형 | 방식 |
| --- | --- |
| update\_condition, update\_instruction, remove\_node | 기록 재생으로 충분 |
| add\_check, add\_branch | 실환경 재현 필수. 새 노드가 조회할 데이터가 기록에 없기 때문. 기록 재생에서는 해당 사례를 UNKNOWN으로 표시 |
| update\_action, 조치가 실행되는 사례 | 실환경 재현 필수. 샌드박스 policy-auto(D14)로 실행하고 불변식 사후 조건 확인 |

**통제 조건**

비교하는 두 버전 사이에서 바뀌는 것은 스킬 버전 하나뿐이어야 한다. LLM 모델 스냅샷, 프롬프트, 실행 한도(limits), F-2 시점 기준 차단, 주입 시나리오를 고정하고, 사례마다 같은 횟수만큼 반복 실행한다. NeMo Relay가 제시한 평가 절차(하나만 바꾸고 나머지를 고정한 뒤 같은 횟수로 반복)를 따른다.

**잡음 측정 (A/A 시험)**

기존 버전을 기존 버전과 비교하는 실행을 함께 돌린다. 같은 버전끼리도 결과가 갈리는 비율이 LLM 비결정성에서 오는 잡음이고, 후보 버전의 차이가 이 잡음보다 커야 의미 있는 변화로 본다. NeMo Relay가 인용한 ToolPerf 저장소도 사례당 3회 실행에서 작은 차이는 잡음으로 보라고 적었다.

**판정 기준 (정답은 G-9의 A-8 주입 기록)**

사례마다 원인 정확도, 방문 경로, 조치안, 불변식 회복, 비용(도구 호출·토큰·시간)을 기존·후보 버전에서 비교하고 다섯 범주로 나눈다: fixed(고쳐짐), regressed(퇴행), unchanged\_pass, unchanged\_fail, unknown.

**F-8로 넘기는 결과 (카드 완료 기준 "퇴행과 미확인 결과를 적용 검토에 전달")**

사례별 결과표, 범주별 집계, A/A 잡음 수준, 퇴행 목록과 미확인 목록(별도 강조), 실패가 끝난 단계(도구 미실행·제공자 오류 구분), 사례별 트레이스 링크, 결과 해시.

**작업 세부사항**

- [ ] 사례 선정기: 개선 대상, 영향 범위, 고정 회귀 세트
- [ ] 기록 재생기: B-12에 저장된 어댑터 응답을 그대로 반환하는 재생 어댑터
- [ ] 실환경 재현 실행기: A-8 주입 → policy-auto 실행 → 불변식 확인 → 초기화
- [ ] 변경 유형별 방식 선택 규칙 (D21)
- [ ] 통제 조건 고정과 반복 실행
- [ ] A/A 잡음 측정
- [ ] 판정기: 5개 비교 항목, 5개 범주
- [ ] 결과 묶음 생성과 F-8 전달
- [ ] 시험: 일부러 퇴행을 넣은 후보가 regressed로 잡히는지 / add\_check 후보의 기록 재생이 unknown으로 표시되는지 / A/A 실행에서 차이가 잡음 범위 안인지

* 선행 확인: F-7 재시험 후보 형식, G-1 시나리오 시험, G-9 정답 데이터, B-12의 check 노드 도구 응답 원문 저장 여부(B-12 담당자와 합의 필요. 저장하지 않으면 기록 재생 불가)

### G-10. 설치·실행·시연 문서 작성

문서의 완료 판정은 "작성자가 아닌 팀원이 새 환경에서 작성자에게 묻지 않고 첫 시나리오를 끝까지 실행"이다. 4주차 구현에서 찾은 결함 두 개(존재하지 않는 이미지 태그, flag 이름 불일치)와 Windows에서 docker subprocess 호출이 실패한 문제는 모두 mock 시험으로는 드러나지 않고 실제 실행에서만 잡혔다. 설치 문서도 같은 방식으로, 실제로 남이 따라 해 봐야 검증된다.

**문서 구성**

| 절 | 내용 |
| --- | --- |
| 1. 요구 사양 | OS, CPU·메모리·디스크. 로컬 클러스터 사양은 v2 미결정 사항이므로 A-2에서 측정한 실측값을 적는다 |
| 2. 버전 고정표 | 로컬 클러스터 도구, OTel Demo(4주차는 1.12.0 이미지 사용), Prometheus·Loki·Tempo·Grafana·OTel Collector, ArgoCD, Python, LLM 제공자·모델 스냅샷 |
| 3. 비밀값 | `.env.example`에 예시값만 두고 실제 값은 Git이 무시하는 `.env`에 넣는다. API 키는 명령행·셸 기록에 남기지 않는다 |
| 4. 설치 | 여러 번 실행해도 같은 결과가 나오는 설치 스크립트와 단계별 설명 |
| 5. 동작 확인 | 설치 직후 자동 점검: 메트릭·로그·트레이스 세 신호가 모두 Grafana에서 조회되는지(v2 Phase 1 완료 기준), flag 키가 서비스 코드가 조회하는 이름과 같은지, 스킬 검증기 통과 여부 |
| 6. 시연 순서 | 첫 시나리오(G-1) → v2의 "같은 장애, 다른 프로파일" 시연(결제 실패 flag를 켠 뒤 배민·금융 프로파일 비교). 단계마다 기대 출력과 소요 시간 |
| 7. 초기화 | flag 원복, A-8 초기화, 네임스페이스·상태 디렉터리 정리, 다시 시연할 수 있는 상태인지 확인 |
| 8. 문제 해결 | 4주차에서 겪은 결함과 해결법, 재현 중 새로 나온 문제를 계속 추가 |
| 9. 재현 기록 | 재현한 사람, 환경, 날짜, 걸린 시간, 문서와 달랐던 점 |

버전 고정이 필요한 이유로, NeMo Relay 튜토리얼은 실습을 특정 버전에 고정했지만 글 작성 시점에 이미 최신 버전이 올라가 설정 형식이 문서와 다를 수 있다는 주의가 붙었다. 설계안 v2도 OTel Demo flag 이름이 버전마다 다르다고 경고했다. 비밀값 처리는 같은 튜토리얼의 방식(예시 파일을 복사해 키를 넣고, 그 파일은 저장소가 무시)을 따른다.

**시연 운영**

- 승인 흐름은 운영 모드(approve, D14)로 실제 Slack 승인을 보여준다. 이것이 v2의 핵심 설계이기 때문이다.
- 네트워크·LLM 제공자 장애에 대비해 같은 시나리오의 녹화본과 트레이스 기록을 미리 만들어 둔다.
- 시연 직전 동작 확인(5절)과 초기화(7절)를 한 번 더 돌린다.

**작업 세부사항**

- [ ] 요구 사양과 버전 고정표 작성 (A-2 실측값 반영)
- [ ] `.env.example`과 비밀값 처리 규칙
- [ ] 설치 스크립트(반복 실행 안전)와 단계 설명
- [ ] 동작 확인 스크립트: 세 신호 조회, flag 키 검증, 스킬 검증기
- [ ] 시연 순서 문서: 기대 출력과 소요 시간 포함
- [ ] 초기화 스크립트와 재시연 가능 상태 확인
- [ ] 문제 해결 절: 4주차 결함부터 기록
- [ ] 다른 팀원의 새 환경 재현 1회 이상, 재현 기록 작성, 달랐던 점 반영
- [ ] 시연 백업: 녹화본과 트레이스 기록

* 선행 확인: A-2 테스트 환경, G-1 첫 시나리오 시험
* 완료 증명: "문서 순서대로 첫 시나리오 실행"은 재현 기록으로, "비밀값 예시값 표시와 초기화 절차"는 3절과 7절로

## 출처

원문을 연 자료와 검색 결과로만 확인한 자료를 구분했다.

원문 열람:

- [kube-prometheus runbooks: KubePodCrashLooping](https://runbooks.prometheus-operator.dev/runbooks/kubernetes/kubepodcrashlooping/)
- [kube-prometheus runbooks: KubeDeploymentReplicasMismatch](https://runbooks.prometheus-operator.dev/runbooks/kubernetes/kubedeploymentreplicasmismatch/)
- [SkillForge (arXiv 2604.08618)](https://arxiv.org/pdf/2604.08618)
- [GraphSkillEvo (arXiv 2609.21749)](https://arxiv.org/html/2609.21749)
- [Bian Que (arXiv 2604.26805)](https://arxiv.org/html/2604.26805v2)
- 노션: 종합설계 4주차, 종합설계 5주차, S.E.R.O 설계안 v2
- [AWSKRUG DevOps 소모임 발표 자료](https://github.com/awskrug/devops-group): SlackOps DevOps Agent (현대오토에버 최병민, 2026.07), DevOps의 다음 고객은 AI입니다 (LG U+ 김보경, 2026.08), 수천만 라인의 코드베이스를 AI와 함께 이해하기 (LG U+ 심근우, 2026.09)
- [PyTorchKR: Datadog 변경 원인 분석 9B 모델](https://discuss.pytorch.kr/t/datadog-glm-5-3-87-1-20-qwen3-5-9b/12020)
- [PyTorchKR: OpenProse](https://discuss.pytorch.kr/t/openprose-markdown-ai-ai-agent/12010)
- [PyTorchKR: llmwiki-serve](https://discuss.pytorch.kr/t/llmwiki-serve-markdown-obsidian/12026)
- [PyTorchKR: NVIDIA NeMo Relay 하네스 추적](https://discuss.pytorch.kr/t/nvidia-nemo-relay-feat-hermes-agent/12076)

검색 결과·초록으로만 확인:

- [Agent Skills 스펙](https://agentskills.io/specification.md)
- [OTel Demo: memory leak 시나리오](https://opentelemetry.io/docs/demo/scenarios/recommendation-cache/)
- [Fractal-Techware/prometheus-alert-rules](https://github.com/Fractal-Techware/prometheus-alert-rules)
- [KEP-2804 워크로드 상태 조건](https://www.kubernetes.dev/resources/keps/2804/)
- [Grafana Loki 메타 모니터링 지표](https://grafana.com/docs/enterprise-logs/latest/manage/meta-monitoring/metrics/)
- [Scoutflo-SRE-Playbooks (LibHunt 목록)](https://www.libhunt.com/l/python/topic/runbooks)
- [RunbookAI](https://github.com/runbook-agent/runbookai)
- [SkillGraph (arXiv 2605.12039)](https://arxiv.org/html/2605.12039)
- [HiSkill (arXiv 2607.25853)](https://arxiv.org/pdf/2607.25853)
- [SkillTrace (arXiv 2608.02356)](https://arxiv.org/pdf/2608.02356)
- [Flow-of-Action (arXiv 2502.08224)](https://arxiv.org/abs/2502.08224v1)
- [RCAFlow (AAAI 2026)](https://underline.io/lecture/140362-rcaflow-a-workflow-informed-hierarchical-planning-multi-agent-system-for-root-cause-analysis)
- [RAG vs. GraphRAG (arXiv 2502.11371)](https://arxiv.org/html/2502.11371v3)
- [When to use Graphs in RAG (arXiv 2506.05690)](https://arxiv.org/abs/2506.05690)
