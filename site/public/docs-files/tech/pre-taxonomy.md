# S.E.R.O 장애 유형 분류체계 조사

조사일 2026-09-22 · 용도: 발표·보고서의 "장애에는 어떤 종류가 있고 무엇이 심각한가" 절 근거

## 이 문서를 쓰는 법

우리는 분류체계를 **새로 만들지 않는다.** 아래 확립된 것들을 인용하고, 마지막 절에서 **우리 Agent가 손댈 수 있는가**를 축으로 재배열한다. 재배열의 근거도 전부 인용 가능한 수치로 받쳐뒀다.

가장 강한 한 편을 먼저 고르라면 **Ghosh et al., SoCC'22 (Microsoft Teams 152건)**이다. 우리 Agent의 조치 집합(restart·scale·rollback·failover)이 실제 장애의 몇 %를 덮는지를 그 논문이 숫자로 답해준다.

---

## 1. 요약 — 이 조사에서 나온 핵심 수치

| 수치 | 의미 | 출처 |
| --- | --- | --- |
| **80%** 의 장애가 코드·설정 수정 없이 완화됨 | 우리 조치 집합이 다수 장애를 덮는다 | SoCC'22, Teams 152건 |
| **40%+** 가 rollback·infra scaling·traffic failover로 완화 | 우리가 고른 4개 동작이 근거 있는 선택 | SoCC'22 |
| 부분 장애 진단 중앙값 **6일 5시간** | gray failure는 사람에게도 최악 | NSDI'20, 100건 |
| 기존 탐지기가 gray failure **15건 중 1건**만 300초 내 탐지 | 모니터링이 놓친다는 직접 증거 | OSDI'18 Panorama |
| metastable 장애의 **50% 이상**이 retry가 지속 원인 | 국내 retry storm 사례가 예외가 아님 | OSDI'22, 21건 |
| 장애 시간의 **70.20%** 가 최종 담당자 배정 이후 | 자동화 여지는 진단이 아니라 조치 구간 | ISSRE'21, 20개 서비스 |
| Kubernetes 주입 실험 **85% 이상**에서 사용자가 오류를 못 받음 | K8s 자체가 gray failure 생산기 | DSN'24 |

**세 줄 결론.** (1) 장애의 대다수는 근본 원인 수정 없이 제한된 운영 동작으로 완화된다 — mitigate-first가 학술적으로 지지된다. (2) 가장 오래 걸리는 건 *고치는* 일이 아니라 *알아채는* 일이다 — gray failure. (3) 연쇄·metastable 장애는 원인을 제거해도 스스로 안 풀린다 — 우리 Agent가 "조치했는데 왜 안 낫지"를 겪을 지점이 여기다.

---

## 2. 확립된 분류체계

### 2.1 산업 표준 — Google SRE

Google SRE Book은 **SEV 등급을 쓰지 않는다.** 대신 SLO 에러 버짓 소진 속도(burn rate)로 대응 강도를 정한다. 이건 우리 발표에서 쓸 만한 대비점이다 — "심각도는 사람이 매기는 라벨이 아니라 지표에서 계산될 수 있다."

**Alerting on SLOs — multi-window multi-burn-rate (99.9% SLO 기준)**

| 대응 | 긴 창 | 짧은 창 | Burn rate | 에러버짓 소진 |
| --- | --- | --- | --- | --- |
| Page | 1시간 | 5분 | 14.4× | 2% |
| Page | 6시간 | 30분 | 6× | 5% |
| Ticket | 3일 | 6시간 | 1× | 10% |

표 1. Google SRE Workbook Table 5-8 · https://sre.google/workbook/alerting-on-slos/

**Addressing Cascading Failures (SRE Book 22장)** — 연쇄 장애를 "양성 피드백으로 시간이 갈수록 커지는 장애"로 정의하고 자원 고갈 유형을 분류한다.

- CPU 고갈 → 처리 중 요청 증가, 큐 길이 폭증, 스레드 기아, RPC 데드라인 초과
- 메모리 고갈 → 태스크 축출·크래시, Java GC death spiral, 캐시 적중률 하락
- 스레드 고갈 → 헬스체크 실패, PID 고갈
- 파일 디스크립터 고갈 → 연결 생성 불가 → 헬스체크 실패

**"Immediate Steps to Address Cascading Failures" 7개 동작** — 이 목록이 우리 조치 집합의 가장 직접적인 선례다.

1. 자원 증설 (Increase Resources) → **scale**
2. 헬스체크 실패 중단 (Stop Health Check Failures)
3. 서버 재시작 (Restart Servers) → **restart**. GC death spiral·데드락에 유효하다고 명시
4. 트래픽 차단 (Drop Traffic) — 1%만 통과시키는 식의 공격적 부하 감소
5. 저하 모드 진입 (Enter Degraded Modes)
6. 배치 부하 제거 (Eliminate Batch Load)
7. 불량 트래픽 제거 (Eliminate Bad Traffic)

재시도 관련 권고: 무작위 지수 백오프, 요청당 재시도 횟수 제한, **프로세스당 재시도 예산**(예: 분당 60회), 다계층 재시도 금지, 재시도 가능/불가 응답 코드 구분.

https://sre.google/sre-book/addressing-cascading-failures/ (2016, O'Reilly · 무료 공개판)

### 2.2 산업 표준 — ITIL

ITIL은 **분류(categorization)**와 **우선순위(prioritization)**를 분리한다. 분류는 "어떤 종류인가"(라우팅·통계용), 우선순위는 **Priority = Impact × Urgency**다.

- **Impact(영향)** — 영향 범위. 영향받는 사용자 수, 비즈니스 기능의 중요도
- **Urgency(긴급도)** — 지연 시 손실 증가 속도

| Impact \ Urgency | High | Medium | Low |
| --- | --- | --- | --- |
| **High** | P1 Critical | P2 High | P3 Medium |
| **Medium** | P2 High | P3 Medium | P4 Low |
| **Low** | P3 Medium | P4 Low | P4 Low |

표 2. 표준 ITIL 우선순위 매트릭스 (**벤더 자료**: Atomicwork, https://www.atomicwork.com/itil/itil-priority-matrix). Impact × Urgency 공식 자체는 ITIL v3·v4 공식 지침이며 매트릭스 격자 형태는 조직마다 다르다. ITIL 4 원문은 유료다.

우리에게 주는 시사점: **Impact은 telemetry에서 계산 가능하고(영향 사용자 비율·에러율), Urgency는 계산이 어렵다.** 이 비대칭이 3절의 심각도 논의와 5절 분류 제안으로 이어진다.

### 2.3 학술 실증 연구 — 실제 프로덕션 장애를 분류한 논문

| 논문 | 발표처·연도 | 코퍼스 | 핵심 분류 |
| --- | --- | --- | --- |
| Gunawi et al., *Why Does the Cloud Stop Computing?* | SoCC'16 | **597건** 계획외 서비스 중단, 32개 인터넷 서비스, 2009–2015 | 근본 원인 13종 + 영향 6종 |
| Gunawi et al., *What Bugs Live in the Cloud?* | SoCC'14 | 21,399건 중 **3,655건** vital issue, 6개 시스템(Hadoop·HDFS·HBase·Cassandra·ZooKeeper·Flume), 2011–2014 | aspect 8종 + 버그 유형 8종 + 결과 6종 |
| Gunawi et al., *Fail-Slow at Scale* | FAST'18 | **101건** fail-slow 리포트, 12개 기관, 2000–2017 | 하드웨어 성능 저하 근본원인 6종 |
| Ghosh et al., *How to Fight Production Incidents?* | **SoCC'22** | **152건** 고심각도 장애, Microsoft Teams(2.5억+ 사용자), 2021-05–2022-05 | 근본원인 7종 + **완화동작 7종** |
| Wang et al., *How Long Will it Take to Mitigate this Incident?* | ISSRE'21 (Best Research Paper) | Microsoft **20개** 서비스, 2017–2020, 1,225개 팀 | 장애 수명주기 3구간 |
| Huang et al., *FaultProfIT* | ICSE SEIP'24 | **22,560건** (2017–2022), 1,463건 라벨링, 30+ 클라우드 서비스 | **5레벨 계층 분류, Level I 7종, 리프 334종** |
| Barletta et al., *Mutiny! How Does Kubernetes Fail?* | **DSN'24** | 실제 **81건** + 약 **9,000회** Etcd 결함 주입 | 오케스트레이터 장애 6종 + 클라이언트 장애 4종 |
| Lou, Huang, Smith, *Understanding, Detecting and Localizing Partial Failures* | NSDI'20 | **100건** 실제 부분 장애, 5개 시스템(ZooKeeper·Cassandra·HDFS·Apache·Mesos) | 부분 장애 근본원인 8종+ |
| Huang et al., *Panorama* | OSDI'18 | **15건** gray failure 재현, 4개 시스템 | gray failure 유형 7종 |
| Huang et al., *Metastable Failures in the Wild* | **OSDI'22** | **21건** 공개 metastable 장애 (AWS·GCP·Azure 각 4건 등) | trigger 분류 + sustaining effect 분류 |
| *An Empirical Study of Production Incidents in GenAI Cloud Services* | arXiv 2504.08865 (2025) | Microsoft Azure OpenAI, 2020-06–2024-02 | 증상 3종 + 근본원인 5종 + 완화 7종 |

표 3. 실증 분류 논문 목록

#### 2.3.1 Gunawi et al., SoCC'16 — 서비스 중단 597건

**근본 원인** (597건 기준 건수. 한 장애에 복수 원인 가능, **355건(59.4%)은 원인 미공개**)

| 원인 | 건수 | 원인 | 건수 |
| --- | --- | --- | --- |
| Upgrade | 54 | Human | 14 |
| Network | 52 | Storage | 13 |
| Bugs | 51 | Server | 11 |
| Config | 34 | Natural Disaster | 9 |
| Load | 31 | Hardware | 5 |
| Cross-service | 28 | Power | 21 |
| Security | 17 | | |

표 4. SoCC'16 근본 원인 분포

**영향 유형 6종** — 이쪽이 우리에게 더 유용하다.

- Full outage **59%**
- Essential operation failures **22%**
- **Performance degradation 14%** ← gray failure 영역
- Data loss 2% / Data staleness·inconsistency 1% / Security breach 1%

중단 시간 중앙값은 원인별 1.5~24시간, 최대는 대부분 50시간 초과. **자연재해·정전이 가장 길고, 사람 실수와 버그도 연쇄 장애를 만들어 길어질 수 있다**고 명시.

https://ucare.cs.uchicago.edu/pdf/socc16-cos.pdf · DOI 10.1145/2987550.2987583

#### 2.3.2 Ghosh et al., SoCC'22 — 우리 프로젝트의 핵심 근거

Microsoft Teams 고심각도(sev≤2) 장애 152건. sev 0–1이 30%, sev 2가 70%. sev 3–4는 "비핵심·저영향·무호출, 대부분 일시적이고 자동 완화"로 제외됐다.

**근본 원인**: Code Bug 27.0% / Dependency Failure 16.4% / Infrastructure 15.8% / Deployment Error 13.2% / Config Bug 12.5% / Database·Network 10.5% / Auth Failure 4.6%
→ "40%가 코드·설정 버그지만 **60%는 코드와 무관한 원인**"

**완화 동작** ← 이 표가 우리 조치 집합의 정당화다

| 완화 방식 | 비율 | 우리 조치 집합 대응 |
| --- | --- | --- |
| Rollback | 22.4% | ✅ rollback |
| Infrastructure Change | 21.1% | ✅ scale / failover |
| External Fix | 15.8% | ❌ 외부 의존 |
| Config Fix | 13.2% | △ 범위에 따라 |
| Ad-hoc Fix | 11.8% | ❌ |
| Code Fix | 7.9% | ❌ |
| Transient (자연 복구) | 7.9% | ⚠️ **조치하면 안 되는 구간** |

표 5. SoCC'22 완화 동작 분포

논문의 직접 인용 가능한 두 문장:
- "**40%의 장애가 코드·설정 버그로 인한 것이었지만, 거의 80%의 장애가 코드나 설정 수정 없이 완화됐다.**"
- "**롤백, 인프라 스케일링, 트래픽 페일오버가 장애의 40% 이상을 완화한다.**" (Finding #3)

**시간 분석**: 코드 버그와 의존성 장애는 TTD가 유의하게 길다. 인증·DB·네트워크는 빨리 탐지되지만 완화가 느리다. **Rollback과 인프라 변경이 TTM이 가장 빠르다.**

https://www.microsoft.com/en-us/research/wp-content/uploads/2022/09/3542929.3563482.pdf · DOI 10.1145/3542929.3563482

#### 2.3.3 FaultProfIT, ICSE SEIP'24 — 가장 큰 계층 분류

익명 "CloudA"(글로벌 top-tier 클라우드 벤더, 저자에 Huawei 소속 포함). 5레벨 계층, Level I 7종, 리프 334종.

**Level I 7종** — 우리가 참고할 만한 상위 골격
1. Infrastructure and Sites — 물리 인프라·네트워크·데이터센터 설비
2. Clusters and Hosts — 물리 머신·VM·컨테이너·스토리지
3. Customer Node — 고객 노드·OS·프로세스
4. Load and Capacity — 로드밸런싱·트래픽·자원 할당
5. Business and Data — 비즈니스 프로세스·테넌트 자원·설정
6. Dependencies — 내·외부 의존성·DB·마이크로서비스
7. Disaster Recovery — 리전·AZ 간 복구

예시 경로: Customer Node → Operating System → System Resources → CPU Overload

https://arxiv.org/abs/2402.17583

#### 2.3.4 Mutiny!, DSN'24 — Kubernetes 전용

실제 장애 81건 분류: **설정 오류 33건(40.7%)**, 용량 문제 21건(25.9%), 통신 오류 19건(23.5%), 버그 13건(16.0%).

Etcd 결함 주입 ~9,000회의 오케스트레이터 레벨 결과: 무영향 67.8%, More Resources 14.8%, Less Resources 9.4%, Service Network 3.6%, Stall 2.8%, Timing 1.2%, **Cluster Outage 0.4%**.

**우리에게 중요한 두 발견**
- 주입의 약 70%가 "감지 가능한 영향 없음" — Kubernetes 자가치유가 실제로 작동한다. **즉 우리 Agent는 "아무것도 하지 않기"를 선택지로 가져야 한다.**
- **85% 이상의 실험에서 사용자는 아무 오류도 받지 못한다.** 상태 불일치가 조용히 남는다 → K8s는 구조적으로 gray failure를 만든다.
- 치명적 장애의 **51%가 의존 관계 필드**(label selector, owner reference)를 건드린 경우였다.

https://arxiv.org/abs/2404.11169 · dblp conf/dsn/BarlettaCMKI24

### 2.4 Fault injection 도구의 분류 — 업계가 "재현 가능하다고 합의한" 장애 목록

우리 시연 장애 선택(회의 안건 1번)에 바로 쓸 수 있다. 세 도구가 공통으로 구현한 것 = 재현이 쉽고 신호가 분명한 장애다.

**Chaos Mesh** (CNCF, https://chaos-mesh.org/docs/basic-features/)
PodChaos · NetworkChaos(지연·손실·재정렬·파티션) · DNSChaos · HTTPChaos · StressChaos(CPU·메모리) · IOChaos · TimeChaos(클럭 점프) · KernelChaos · AWSChaos · GCPChaos · JVMChaos

**Gremlin** (**상용 벤더**, https://www.gremlin.com/docs/fault-injection-experiments) — 3분류가 깔끔하다
- Resource: CPU · Memory · GPU · IO · Disk · Process Exhaustion
- State: Shutdown · Time Travel · Process Killer
- Network: Blackhole · Certificate Expiry · Latency · Packet Loss · DNS

**LitmusChaos** (CNCF, https://v1-docs.litmuschaos.io/docs/chaoshub/)
- Generic: Container Kill, Pod Delete, Pod Network Latency/Loss/Corruption/Duplication, Node CPU/Memory Hog, Node Drain, Node Taint, Disk Fill, Disk Loss, Pod CPU/Memory Hog, Pod/Node IO Stress, Kubelet Service Kill, Docker Service Kill, Pod Autoscaler
- Application: OpenEBS, Kafka(broker-pod-failure, broker-disk-failure), CoreDNS, Cassandra
- Platform: AWS/GCP/Azure

**AIOpsLab** (Microsoft Research, arXiv 2501.06706, 2025-01) — 우리가 이미 확인한 것. 결함을 두 종류로 나눈다.
- **Symptomatic faults**: 관측 가능한 증상(지연 증가·자원 고갈·서비스 중단). 탐지(L1)·위치파악(L2)용
- **Functional faults**: 근본 원인 수준. 앱 레벨(인증 취소, 사용자 등록 해제, 버그 이미지) / 가상화 레벨(K8s 설정 오류, 파드 스케일링 오류, 노드 할당 실패, 네트워크 손실)
- 구현 결함 10종: NetworkLoss, PodFailure, AuthenticationMissing, TargetPortMisconfig, RevokeAuth, UserUnregistered, BuggyAppImage, ScalePod, AssignNonExistentNode, Noop
- 과제 48개(탐지 ~12, 위치파악 ~13, RCA ~11, 완화 ~11), 에이전트 6종 × 288 케이스
- **결과**: RCA·완화가 가장 어렵다. 최고 성능 Flash가 RCA 36.36%, 완화 54.55%. **GPT-4-w-Shell만 정상 시스템을 정상이라 판정했고 나머지는 오탐**을 냈다 ← "조치하지 않기"가 실제로 어려운 능력이라는 증거

---

## 3. 심각도 프레임워크

### 3.1 PagerDuty 공개 정의 (**벤더 자료**, 다만 사실상 업계 표준)

| 등급 | 정의 (원문) |
| --- | --- |
| SEV-1 | "Critical issue that warrants public notification and liaison with executive teams. The system is in a critical state and is actively impacting a large number of customers." |
| SEV-2 | "Critical system issue actively impacting many customers' ability to use the product." |
| SEV-3 | "Stability or minor customer-impacting issues that require immediate attention from service owners." |
| SEV-4 | "Minor issues requiring action, but not affecting customer ability to use the product." |
| SEV-5 | "Cosmetic issues or bugs, not affecting customer ability to use the product." |

표 6. PagerDuty 심각도 정의 · https://response.pagerduty.com/before/severity_levels/

두 가지 운영 원칙이 명시돼 있다.
- **SEV-2 이상은 자동으로 "major incident"**로 간주된다 → 우리 위임 경계의 참조점
- **"Always Assume The Worst"** — 등급이 애매하면 **높은 쪽으로** 처리한다 → 우리 Agent의 불확실성 처리 원칙과 같다
- 심각도 정의는 "매우 구체적으로, 보통 영향받는 **사용자·계정의 %**로" 만들라고 권고 → telemetry로 계산 가능하게 만들라는 뜻

### 3.2 심각도를 결정하는 차원

문헌을 종합하면 다음 6개 축이 반복해서 나온다.

| 차원 | 측정 가능성 | 근거 |
| --- | --- | --- |
| 사용자 영향 범위 (영향 사용자 %) | ✅ telemetry | PagerDuty, ITIL Impact |
| Blast radius (서비스·리전·AZ 수) | ✅ telemetry | FaultProfIT Level I 7번, SoCC'16 |
| 데이터 손실·손상 | △ 사후 확인 | SoCC'16(2%), SoCC'14(loss 7%·corruption 5%) |
| 매출·계약(SLA) 영향 | ❌ 외부 정보 | ITIL Impact |
| **가역성 (되돌릴 수 있나)** | △ | SoCC'22 rollback 22.4% |
| 긴급도 (지연 시 악화 속도) | △ burn rate로 근사 | Google SRE, ITIL Urgency |

표 7. 심각도 결정 차원과 telemetry 계산 가능성

**우리 발표에서 쓸 논점**: 6개 축 중 telemetry에서 직접 계산되는 건 위 2개뿐이다. 나머지는 사람의 맥락 지식이다. 그래서 **Agent는 심각도를 스스로 매기지 않고, 사람이 사전에 정의한 규칙(위임 규칙)에 장애를 매핑한다.** 이건 우리가 이미 잠근 "사전 위임된 규칙으로만 자율 실행" 원칙과 정확히 같은 말이다.

---

## 4. 빈도 vs 심각도, 진단 시간 vs 수정 시간

### 4.1 흔하지만 싼 것 / 드물지만 파국적인 것

| | 빈도 | 심각도·비용 | 근거 |
| --- | --- | --- | --- |
| Config 오류 | **높음** (K8s 실장애 40.7%, SoCC'16 34건, Teams 12.5%) | 중 — **rollback으로 빠르게 완화** | DSN'24, SoCC'22 |
| Deployment·Upgrade | 높음 (SoCC'16 최다 원인 54건, Teams 13.2%) | 중 — rollback 가능 | SoCC'16, SoCC'22 |
| Code bug | 높음 (Teams 27.0%) | 높음 — **TTD가 유의하게 길다** | SoCC'22 |
| 자원 고갈·부하 | 높음 (SoCC'16 31건) | 중 — scale로 완화 | SoCC'16, Google SRE |
| 정전·자연재해 | **낮음** (SoCC'16 21건·9건) | **최고 — 중단 시간이 가장 길다** | SoCC'16 |
| Metastable·연쇄 장애 | 낮음 (공개 21건) | **최고 — 1.5~73.5시간, 4~10시간이 최빈(35%)** | OSDI'22 |
| Gray failure·부분 장애 | 불명(집계 자체가 어려움) | **최고 — 진단 중앙값 6일 5시간** | NSDI'20 |

표 8. 빈도와 심각도의 분리

**핵심 비대칭**: 흔한 것(config·deployment·부하)은 **우리 조치 집합으로 덮이고**, 파국적인 것(gray failure·metastable)은 **탐지와 판단이 어려운 쪽**이다. 이 비대칭이 5절 분류 제안의 출발점이다.

### 4.2 진단(diagnose)이 오래 걸리는 것 vs 수정(fix)이 오래 걸리는 것

| 장애 유형 | 진단 | 수정·완화 | 출처 |
| --- | --- | --- | --- |
| 부분 장애(partial failure) | **중앙값 6일 5시간** | 68%가 "sticky" — 재시작·수리 전까지 지속 | NSDI'20 |
| Fail-slow 하드웨어 | **분 단위 탐지 1%뿐.** 시간 13%, 일 13%, 주 11%, 월 17%, 불명 45% | — | FAST'18 |
| Gray failure | 기존 탐지기가 **15건 중 1건**만 300초 내 탐지(그 1건도 86초) | — | OSDI'18 |
| Code bug / 의존성 장애 | TTD 유의하게 **길다** | — | SoCC'22 |
| 인증 / DB / 네트워크 | **빨리** 탐지됨 | 완화가 **느리다** | SoCC'22 |
| Rollback·인프라 변경으로 풀리는 것 | — | TTM **가장 빠르다** | SoCC'22 |

표 9. 진단 시간과 수정 시간의 분리

**장애 수명주기 구간 배분** (ISSRE'21, Microsoft 20개 서비스 4년)
- T1 신고→최초 배정: **15.42%**
- T2 재배정 구간: **14.38%**
- T3 최종 배정→완화: **70.20%** (시스템별 61.32~77.81%)

→ **자동화 여지는 "누구에게 보낼까"가 아니라 "배정된 사람이 하는 일" 쪽에 있다.** 우리가 사람을 대체하려는 지점이 정확히 T3다. 이건 발표에서 그대로 쓸 수 있는 근거다.

https://www.microsoft.com/en-us/research/wp-content/uploads/2021/09/2021ISSRE_TTMPrediction_cameraReady1.pdf

---

## 5. Gray failure / 부분 장애 / 침묵 장애

팀이 발견한 "복구 메커니즘이 healing 상태에 갇혀 동작하는 것처럼 보이지만 아닌" 사례가 정확히 이 범주다. 용어와 근거를 아래로 잡으면 된다.

### 5.1 용어의 기원

**Huang et al., "Gray Failure: The Achilles' Heel of Cloud-Scale Systems", HotOS'17** (Microsoft Research + Microsoft Azure)
저자: Peng Huang, Chuanxiong Guo, Lidong Zhou, Jacob R. Lorch, Yingnong Dang, Murali Chintalapati, Randolph Yao

**정의**: gray failure는 **differential observability(관측 격차)**의 한 형태다 — "**최소 하나의 애플리케이션은 시스템이 비정상이라고 관측하는데, 관측자(failure detector)는 정상이라고 관측하는 상태.**"

**진행 경로**: 정상 → 잠재 결함(latent failure) → **앱은 겪지만 관측자는 못 보는 저하 상태(gray failure)** → 관측자가 마침내 탐지하는 완전 장애

**유형 예시**: 심각한 성능 저하, 무작위 패킷 손실, flaky I/O, 메모리 thrashing, 용량 압박, 비치명적 예외, fail-slow

**주의**: 이 논문은 "gray failure가 대부분의 클라우드 장애 뒤에 있다"고 주장하지만 **수치를 제시하지 않는다.** 정의를 인용할 때만 쓰고, 정량 근거는 아래 5.2를 쓸 것.

https://pages.cs.wisc.edu/~ra/Classes/739-sp20/papers/grayfailure-hotos17.pdf (HotOS '17, Whistler BC, 2017)

### 5.2 정량 근거 — 여기가 인용할 곳

**Lou, Huang, Smith, NSDI'20** — 실제 부분 장애 **100건** (ZooKeeper·Cassandra·HDFS·Apache·Mesos 각 20건, ZooKeeper 기준 2009-12~2018-08)

정의: 부분 장애 = "프로세스를 죽이지는 않지만 일부 기능에 대해 안전성·활성 위반이나 심각한 저속을 일으키는 결함"

| 지표 | 값 |
| --- | --- |
| **진단 시간 중앙값** | **6일 5시간** |
| 특정 프로덕션 조건 필요 | 71% |
| **"sticky" — 프로세스 재시작·수리 전까지 지속** | **68%** |
| 결과: 기능이 멈춤 | 48% |
| 결과: 심각한 저속 | 17% |
| 결과: "zombie" 모듈(정의되지 않은 동작) | 13% |
| 결과: **침묵 장애**(데이터 손실·손상·불일치) | 15% |

표 10. NSDI'20 부분 장애 100건 통계

근본 원인: 미처리 예외 ~15%, 무한 블로킹 ~15%, 잘못된 오류 처리 ~18%, 데드락 ~8%, 성능 버그 ~8%, 로직 오류 ~8%, 무한 루프 ~5%, 자원 누수 ~5%

https://web.eecs.umich.edu/~ryanph/paper/omegagen-nsdi20.pdf

**Huang et al., Panorama, OSDI'18** — gray failure 15건 재현(ZooKeeper 5·Cassandra 4·HDFS 4·HBase 2)

> **기존 failure detector는 15건 중 1건만 300초 내에 탐지했다.** 그 1건(Cassandra commitlog executor)조차 86초가 걸렸다.

이 한 문장이 "모니터링이 gray failure를 놓친다"의 가장 깔끔한 정량 증거다.
https://web.eecs.umich.edu/~ryanph/paper/panorama-osdi18.pdf

**Barletta et al., DSN'24 (Kubernetes)** — **85% 이상의 실험에서 사용자가 어떤 오류도 받지 못한다.** 상태 불일치가 조용히 남고, 손상된 데이터는 버전 관리 메커니즘 때문에 **잠재(latent) 상태로 머물다가** 이후 업데이트 때 발현한다. 단일 비트 손상이 label에 생겨 파드가 무한 생성되며 클러스터를 압박했지만 초기에는 정상으로 보인 사례가 보고됐다.

**Gunawi et al., FAST'18 (fail-slow 하드웨어)** — 101건, 12개 기관, 2000–2017.
- 근본 원인: 장치 오류·마모 40, 펌웨어 20, 환경 18, 온도 11, 전원 8, 설정 7, 불명 8
- **탐지 시간: 분 단위 1%, 시간 13%, 일 13%, 주 11%, 월 17%, 불명 45%**
- 연쇄 사례: **NIC 하나가 1Gbps→1Kbps로 저하되자 100대 클러스터 전체가 느려졌다**
- 긴 인과 사슬: 팬 고장 → 보상 팬 속도 상승 → 진동 → 디스크 성능 저하

https://www.usenix.org/system/files/conference/fast18/fast18-gunawi.pdf

**SoCC'16 교차 확인**: 서비스 중단 597건 중 **14%가 "performance degradation"** — 완전 중단이 아닌 저하 상태로 공개 보고될 만큼 심각했던 경우다.

### 5.3 우리 사례에 붙이는 말

"복구 메커니즘이 healing 상태에서 멈춰 동작하는 것처럼 보였다"는 정확히 **differential observability**다 — 복구 컨트롤러(관측자)는 "healing 진행 중 = 정상"이라 보고하는데, 사용자는 장애를 겪는다. NSDI'20의 **"zombie 모듈(13%)"**과 DSN'24의 **잠재 오류** 항목이 같은 현상이다. 발표에서는 이렇게 쓰면 된다:

> 우리 Agent가 "조치했다"를 판단하는 기준이 **복구 컨트롤러의 상태 보고**이면 안 된다. **사용자 쪽 지표(SLI)의 회복**이어야 한다. — 이게 우리가 mitigate-first(지표 회복 기준)를 고른 이유다.

이건 회의 안건 2번(복구 판정 기준)의 결론을 학술 근거로 받쳐준다.

---

## 6. 연쇄 장애 / metastable failure / retry storm

국내 retry storm 사례는 **예외적 사고가 아니라 가장 잘 문서화된 장애 클래스**다.

### 6.1 Metastable failure — 개념

**Bronson, Aghayev, Charapko, Zhu, "Metastable Failures in Distributed Systems", HotOS'21**
(Nathan Bronson · Rockset, Abutalib Aghayev · Penn State, Aleksey Charapko · UNH, Timothy Zhu · Penn State)

**정의**: "**트리거가 시스템을 나쁜 상태로 몰아넣고, 그 상태가 트리거가 제거된 뒤에도 지속되는 장애 패턴.**"

구성 요소
- **Stable state** — 트리거가 와도 일시 오류로 끝나고 트리거가 사라지면 회복
- **Vulnerable state** — 겉보기 정상. 부하 증가 없이 **수개월~수년** 유지될 수 있고, 트리거가 오면 무너진다
- **Trigger** — 나쁜 상태로 진입시키는 사건
- **Sustaining effect (지속 피드백 루프)** — work amplification 또는 효율 저하. **이것 때문에 트리거를 없애도 안 풀린다**
- **Metastable failure state** — goodput이 사용 불가 수준으로 떨어진 채 유지

**핵심 주장**: "**metastable 장애 상태를 벗어나려면 강한 교정 압력이 필요하다 — 시스템 재부팅이나 부하의 극적인 감소 같은.**"

4개 사례 연구: 요청 재시도(work amplification), look-aside 캐시 소실(**10배 쿼리 증폭**), 느린 오류 처리, link imbalance(2년간 반복된 장애)

https://sigops.org/s/conferences/hotos/2021/papers/hotos21-s11-bronson.pdf

### 6.2 Metastable failure — 실증 (여기를 인용)

**Huang et al., "Metastable Failures in the Wild", OSDI'22**
(Lexiang Huang, Matthew Magnusson, Abishek Bangalore Muralikrishna, Salman Estyak, Rebecca Isaacs, Abutalib Aghayev, Timothy Zhu, Aleksey Charapko)

수백 건의 공개 장애 보고서에서 **metastable 장애 21건** 식별. AWS 4건, Google Cloud 4건, Microsoft Azure 4건, 그 외 IBM·Spotify·Elasticsearch·Apache Cassandra 등.

| 항목 | 내용 |
| --- | --- |
| **Trigger** | 엔지니어 실수·잠재 버그 ~45%, 부하 급증 ~35%. **45%는 복수 트리거** |
| **Sustaining effect** | **재시도 정책 50% 이상 (최다)**, 그 외 락 경합, 비싼 오류 처리, 리더 선출 churn, GC 증폭 |
| **해소 방법** | **55% 이상이 직접 부하 차단**(스로틀링·요청 드롭) 또는 간접(재부팅·정책 변경) |
| **지속 시간** | **1.5 ~ 73.53시간**. 4~10시간이 최빈(35%). IBM 사례는 3일 초과 |

표 11. OSDI'22 metastable 장애 21건

https://www.usenix.org/publications/loginonline/metastable-failures-wild (16th USENIX OSDI, Carlsbad CA, 2022-07)

**국내 retry storm 사례에 붙이는 말**: sustaining effect의 50% 이상이 재시도다. 즉 retry storm은 metastable 장애의 **대표 형태**이며, **원인(트리거)을 제거해도 자동으로 안 풀린다.** 우리 Agent가 "원인을 고쳤는데 지표가 안 돌아온다"를 만날 대표 지점이고, 필요한 조치는 근본 원인 수정이 아니라 **부하 차단·재시작 같은 강한 교정 압력**이다 — Google SRE의 "Drop Traffic", "Restart Servers"와 정확히 같다.

### 6.3 Circuit breaker

Martin Fowler, "CircuitBreaker" (2014-03-06). Michael Nygard의 *Release It!*에서 대중화된 패턴으로 귀속.
상태: **Closed**(정상) → 실패가 임계치 초과 → **Open**(즉시 오류 반환, 호출 안 함) → 타임아웃 후 **Half-Open**(시험 호출로 회복 확인)

설계 의도(인용): "응답 없는 공급자에 호출자가 많으면 **핵심 자원이 고갈되어 여러 시스템에 걸친 연쇄 장애로 이어진다.**"
https://martinfowler.com/bliki/CircuitBreaker.html

→ circuit breaker·retry budget·load shedding은 전부 **sustaining effect를 끊는 장치**다. 우리 Agent의 조치 목록에 "트래픽 차단"을 넣어야 하는 이유이기도 하다.

---

## 7. 우리 목적에 맞는 분류체계 제안 3가지

기존 분류는 대부분 **하드웨어 계층·근본 원인**으로 정렬돼 있다. 우리에게는 **"우리 Agent가 손댈 수 있는가"**로 정렬된 것이 필요하다. 세 가지 안을 제안하고, 각각 위 근거로 정당화한다.

우리 Agent의 3조건: **(a) telemetry에서 탐지 가능** **(b) 문서화된 런북 존재** **(c) 제한된 동작(restart·scale·rollback·failover)으로 완화 가능**

### 제안 A — 3중 게이트 분류 (조치 가능성 기준)

모든 장애 유형을 세 관문에 순서대로 통과시켜 4개 구역으로 나눈다.

| 구역 | 탐지 | 런북 | 제한 동작 | Agent의 역할 |
| --- | --- | --- | --- | --- |
| **A. 자율 조치** | ✅ | ✅ | ✅ | 진단→조치→검증 전부 자동 |
| **B. 보조** | ✅ | ✅ | ❌ (코드 수정·비가역) | 진단하고 **제안**만, 실행은 사람 |
| **C. 관측 공백** | ❌ | ✅ | ✅ | 시작 자체가 불가. **gray failure 구역** |
| **D. 범위 밖** | — | ❌ | — | 대상 아님 |

표 12. 제안 A — 3중 게이트

**정당화**
- 구역 A가 실제로 크다: SoCC'22에서 rollback 22.4% + infra change 21.1% = **43.5%**, 그리고 **80%가 코드·설정 수정 없이 완화**됐다
- 구역 C가 실재한다: DSN'24의 "85% 이상에서 사용자가 오류를 못 받음", OSDI'18의 "15건 중 1건만 탐지"
- 구역 B·D를 명시하는 것이 **연구의 정직성**이다 — 우리가 무엇을 안 하는지 말하는 것이 대상 정의 문서의 위임 원칙과 일관된다

**장점**: 발표에서 "우리가 덮는 범위"를 한 장으로 보여준다. 구역 C가 **향후 연구 과제**로 자연스럽게 제시된다.
**단점**: 구역 A 안에서 장애들이 구분되지 않는다. 시연 장애 선택에는 도움이 안 된다.

### 제안 B — 완화 동작 우선 분류 (Mitigation-action-first) ★ 추천

근본 원인이 아니라 **어떤 동작으로 풀리는가**로 1차 분류한다. 이미 확정한 mitigate-first와 Skill 구조에 가장 잘 맞는다.

| 동작 클래스 | 해당 장애 유형 | 근거 비율 |
| --- | --- | --- |
| **Rollback** | 배포 오류, 설정 오류, 나쁜 이미지 | SoCC'22 22.4% · GenAI 15.2% |
| **Scale** | 부하 급증, 자원 고갈(CPU·메모리), 용량 부족 | SoCC'22 infra change 21.1%에 포함 |
| **Restart** | 부분 장애·zombie 모듈, 데드락, GC death spiral, 메모리 누수 | NSDI'20 **68% sticky** · Google SRE 3번 |
| **Failover** | 단일 노드·AZ 장애, 의존성 장애 | GenAI failover 2.7% · FaultProfIT Level I 7 |
| **Traffic shed** | metastable·retry storm·연쇄 장애 | OSDI'22 **55% 이상이 부하 차단으로 해소** · Google SRE 4번 |
| **No-op (관찰만)** | 일시적 장애, K8s 자가치유 범위 | SoCC'22 **transient 7.9%** · GenAI **self-recovery 19.7%** · DSN'24 **~70% 무영향** |
| **Escalate (사람 호출)** | 코드 버그, 데이터 손상, 외부 의존성 | SoCC'22 code fix 7.9% + external 15.8% |

표 13. 제안 B — 완화 동작 우선 분류

**정당화**
- **Skill 경계와 1:1로 맞는다.** Skill 하나 = 동작 클래스 하나. Agent의 과제가 "근본 원인 맞히기"에서 "동작 고르기"로 바뀌고, 이건 AIOpsLab 결과상 더 잘 되는 일이다(완화 54.55% > RCA 36.36%)
- **Trust 모델과 맞는다.** Trust = Skill × Context 이므로, Trust가 동작 클래스 단위로 쌓인다. "이 팀은 rollback은 자동 허용, traffic shed는 승인 필요" 같은 위임 규칙이 자연스럽게 표현된다
- **Google SRE의 7개 즉시 조치 목록과 구조가 같다** — 업계 표준의 재배열이지 발명이 아니다
- **No-op을 1급 범주로 올린 게 핵심.** DSN'24 ~70%, SoCC'22 7.9%, GenAI 19.7%가 스스로 낫는다. AIOpsLab에서 대부분의 에이전트가 **정상 시스템을 장애로 오판**했다 — "아무것도 하지 않기"는 측정 가능한 능력이고, 우리가 평가 지표로 삼을 수 있다

**장점**: 시연 장애 선택·Skill 설계·평가 지표가 한 분류에서 다 나온다. 우리 프로젝트 구조와 가장 정합적이다.
**단점**: 한 장애가 여러 동작으로 풀릴 수 있어 배타적 분류가 아니다 → "1차 권장 동작"으로 정의하고 대안 동작을 부속으로 두면 해결된다.

### 제안 C — 관측 신호 × 자기회복성 2×2

| | **자기회복됨 (transient)** | **지속됨 (sticky)** |
| --- | --- | --- |
| **명시적 실패 신호** | ① 노이즈 — **조치 금지** | ② **Agent의 주 전장** |
| **저하만 보임 (gray)** | ③ 관측 잡음 | ④ **최난도** |

표 14. 제안 C — 2×2

- **① 노이즈**: DSN'24 ~70% 무영향, SoCC'22 transient 7.9%. 조치하면 오히려 해롭다
- **② 주 전장**: 배포 실패, 파드 크래시, 자원 고갈. 신호가 분명하고 개입 없이는 안 낫는다. **런북이 가장 잘 써져 있는 곳** → 시연 장애는 여기서 고른다
- **③ 관측 잡음**: 일시적 지연 스파이크
- **④ 최난도**: **우리가 발견한 두 사례가 정확히 여기다.** healing 상태에 갇힌 복구 메커니즘(= differential observability), retry storm(= 트리거 제거 후에도 지속). NSDI'20 진단 중앙값 6일 5시간, OSDI'22 최대 73.5시간

**정당화**: 두 축이 각각 학술 정의를 그대로 가져온 것이다. 세로축 = HotOS'17의 differential observability. 가로축 = HotOS'21의 "트리거가 제거된 뒤에도 지속되는가". **우리가 만든 축이 아니라 두 논문의 정의를 직교시킨 것**이라 방어하기 쉽다.

**장점**: 팀이 겪은 두 실제 사례가 왜 어려웠는지를 한 그림으로 설명한다. ④가 연구 기여 지점으로 선명하다.
**단점**: 조치 설계에 직접 연결되지 않는다. 진단 난이도 분류지 대응 분류가 아니다.

### 조합 권고

**제안 B를 주 분류(본문)로, 제안 C를 난이도 축(문제 정의)으로 쓰는 것**을 권한다.

- **C로 문제를 세운다**: "장애는 신호 명확성과 지속성으로 나뉘고, ②가 자동화 가능 영역이며 ④가 사람도 6일 걸리는 영역이다" → 우리가 ②를 덮고 ④를 인식하는 데까지 간다
- **B로 해법을 세운다**: "우리 Skill은 동작 클래스 7개로 구성되고, 각 클래스가 덮는 장애 비율은 SoCC'22 기준 이렇다"
- **A는 부록**: 위임 규칙 표로 쓴다

제안 A의 구역 C(관측 공백)와 제안 C의 ④분면은 같은 영역이다. **향후 연구**로 한 번만 언급하면 된다.

---

## 8. 인용 시 주의

| 자료 | 주의 |
| --- | --- |
| HotOS'17 gray failure | "대부분의 클라우드 장애 뒤에 있다"는 **수치 근거 없는 저자 주장**이다. 정의만 인용하고 정량은 NSDI'20·OSDI'18을 쓸 것 |
| SoCC'16 근본 원인 % | **59.4%가 원인 미공개**다. "가장 흔한 원인은 upgrade"라고 쓰면 오해 소지 — "공개된 원인 중"을 반드시 붙일 것. 한 장애에 복수 원인이 있어 합이 100%를 넘는다 |
| ITIL 우선순위 매트릭스 | 격자 형태는 **벤더 블로그** 출처다. Impact × Urgency 공식만 ITIL 공식 지침이고 원문은 유료 |
| PagerDuty / Gremlin | **벤더 자료**다. PagerDuty는 사실상 표준으로 널리 인용되지만 표기는 해둘 것 |
| FaultProfIT "CloudA" | 회사명이 **익명화**돼 있다. "Huawei"라고 단정하지 말 것 (저자 소속에 Huawei가 포함돼 있을 뿐) |
| AIOpsLab 애플리케이션 | 논문(2501.06706 v1)은 **HotelReservation·SocialNetwork만** 기술한다. OTel Demo(AstroShop) 지원은 이후 저장소에서 추가된 것이므로 논문 인용으로 뒷받침하지 말 것 |
| GenAI 장애 연구(2504.08865) | **arXiv 프리프린트**이고 절대 수치가 회사 정책상 정규화돼 있다. 비율만 쓸 것 |
| ISSRE'21 | 검색 결과에 ICSE로 잘못 뜨는 경우가 있다. **ISSRE'21, Best Research Paper**가 맞다 |

표 15. 인용 주의 목록

## 9. 전체 URL 목록

**학술**
- SoCC'16 Why Does the Cloud Stop Computing? — https://ucare.cs.uchicago.edu/pdf/socc16-cos.pdf · DOI 10.1145/2987550.2987583
- SoCC'14 What Bugs Live in the Cloud? — https://ucare.cs.uchicago.edu/pdf/socc14-cbs.pdf · DOI 10.1145/2670979.2670986
- FAST'18 Fail-Slow at Scale — https://www.usenix.org/system/files/conference/fast18/fast18-gunawi.pdf
- SoCC'22 How to Fight Production Incidents? — https://www.microsoft.com/en-us/research/wp-content/uploads/2022/09/3542929.3563482.pdf · DOI 10.1145/3542929.3563482
- ISSRE'21 How Long Will it Take to Mitigate this Incident? — https://www.microsoft.com/en-us/research/wp-content/uploads/2021/09/2021ISSRE_TTMPrediction_cameraReady1.pdf
- ICSE SEIP'24 FaultProfIT — https://arxiv.org/abs/2402.17583
- DSN'24 Mutiny! How Does Kubernetes Fail? — https://arxiv.org/abs/2404.11169
- NSDI'20 Understanding, Detecting and Localizing Partial Failures — https://web.eecs.umich.edu/~ryanph/paper/omegagen-nsdi20.pdf
- OSDI'18 Panorama — https://web.eecs.umich.edu/~ryanph/paper/panorama-osdi18.pdf
- HotOS'17 Gray Failure — https://pages.cs.wisc.edu/~ra/Classes/739-sp20/papers/grayfailure-hotos17.pdf
- HotOS'21 Metastable Failures in Distributed Systems — https://sigops.org/s/conferences/hotos/2021/papers/hotos21-s11-bronson.pdf · DOI 10.1145/3458336.3465286
- OSDI'22 Metastable Failures in the Wild — https://www.usenix.org/publications/loginonline/metastable-failures-wild
- arXiv 2025 Production Incidents in GenAI Cloud Services — https://arxiv.org/abs/2504.08865
- arXiv 2025-01 AIOpsLab — https://arxiv.org/html/2501.06706
- arXiv 2025-10 A Goal-Driven Survey on Root Cause Analysis — https://arxiv.org/html/2510.19593v1
- 참고 서지 모음 cloud-incident-lit — https://github.com/yinfangchen/cloud-incident-lit

**산업 표준·벤더**
- Google SRE Book 22장 Addressing Cascading Failures — https://sre.google/sre-book/addressing-cascading-failures/
- Google SRE Workbook 5장 Alerting on SLOs — https://sre.google/workbook/alerting-on-slos/
- Google SRE Book Managing Incidents — https://sre.google/sre-book/managing-incidents/
- PagerDuty Severity Levels (**벤더**) — https://response.pagerduty.com/before/severity_levels/
- ITIL 우선순위 매트릭스 (**벤더**) — https://www.atomicwork.com/itil/itil-priority-matrix
- Chaos Mesh Basic Features (CNCF) — https://chaos-mesh.org/docs/basic-features/
- Gremlin Fault Injection Experiments (**벤더**) — https://www.gremlin.com/docs/fault-injection-experiments
- LitmusChaos ChaosHub (CNCF) — https://v1-docs.litmuschaos.io/docs/chaoshub/
- Martin Fowler, CircuitBreaker — https://martinfowler.com/bliki/CircuitBreaker.html
