# 대상 정의와 당위성 근거 (2026-09-22)

재걸 담당. 시나리오의 1번 칸(아픔 = 당위성)과 대상 정의를 채우는 자료. 모든 URL은 조사 시점에 직접 열어 확인했고, 열지 못한 것은 아래 '검증 실패'에 적었다.

## 대상 정의

> 전담 SRE 조직 없이 개발자가 운영을 겸하며, 런북은 축적됐으나 실행은 수동에 머무는 IT 서비스 운영사

- 갓 창업한 스타트업은 런북 자체가 없어 Skill 원재료가 없다 → 대상이 아니라 **미래 확장 대상**으로 분리.
- "자동화가 안 된"이라는 막연한 표현 대신 **"문서는 있고 실행은 수동"**이라는 확인 가능한 조건으로 정의한다.

### 용어

| 쓸 말 | 뜻 · 출처 |
| --- | --- |
| **toil** | 반복적·수동적·자동화 가능하고 지속 가치를 남기지 않는 운영 작업. Google SRE Book 정의 |
| **운영 자동화 성숙도** | 0단계 머릿속 → **1단계 런북 있음·수동 실행(우리 대상)** → 2단계 부분 스크립트 → 3단계 자동 복구 |
| **온콜 엔지니어** | 정식 용어. '당직자', '장애 대응 담당자'는 현업 한국어이나 문서에선 온콜로 통일 |
| **런북 / 플레이북** | 런북 = 장애 하나의 조치 절차 / 플레이북 = 더 넓은 대응 시나리오. **런북으로 통일** |
| **You build it, you run it** | 개발자가 운영을 겸하는 구조를 가리키는 업계 관용구(Amazon) |

표 1. 문서에서 통일해 쓸 용어

---

## 가장 강한 근거 5개

발표에 쓸 것만 추리면 이 다섯이다. 앞의 둘이 피어리뷰 + 기업 실데이터라 제일 안전하다.

**1. 장애 시간의 약 30%가 "올바른 담당자에게 닿기 전"에 사라진다** — 진단 자동화의 직접 근거
- T1(신고→최초 배정) 15.42%, T2(재배정) 14.38%, **T3(최종 배정→완화) 70.20%**
- Microsoft 대규모 온라인 서비스 20개, 2017–2020 4년치, 1,225개 팀
- Wang et al., "How Long Will it Take to Mitigate this Incident for Online Service Systems?", **ISSRE'21** (피어리뷰 + 기업 실데이터)
- https://www.microsoft.com/en-us/research/wp-content/uploads/2021/09/2021ISSRE_TTMPrediction_cameraReady1.pdf

**2. 재배정이 트리아지 시간을 최대 10.16배 늘린다**
- 장애 티켓 재배정률 4.11%~91.58%(서비스별), 자동 트리아지 기법 정확도 32~71%
- Chen et al., "An Empirical Investigation of Incident Triage for Online Service Systems", **ICSE'19 SEIP** (피어리뷰 + Microsoft 실데이터)
- https://www.microsoft.com/en-us/research/wp-content/uploads/2019/03/incidenttriage_cameraReady.pdf

**3. Google 사내 SRE의 toil 실측 평균 33%, 권고 상한 50%**
- 편차 0~80%. toil 1위 원인은 interrupts, 2위 on-call
- 함께 쓸 규범값: 12시간 교대당 장애 **2건**이 상한(1건 처리에 평균 6시간), 24/7 로테이션에 **최소 8명** 필요
- Google SRE Book, *Eliminating Toil* / *Being On-Call* (1차 규범 자료)
- https://sre.google/sre-book/eliminating-toil/ · https://sre.google/sre-book/being-on-call/

**4. 장애 비용 — 57%가 최근 대형 장애로 $100,000 초과 손실, 20%는 $1M 초과**
- 92%가 "사람의 실수가 최소한 부분적으로 기여"(n=220)
- Uptime Institute **Annual Outage Analysis 2026** (2026-05-13, 준독립 — 모니터링 툴을 팔지 않는 연구·자문 기관)
- https://uptimeinstitute.com/about-ui/press-releases/uptime-announces-annual-outage-analysis-report-2026

**5. IT 리더의 70% 이상이 "복구 조치가 아직 완전 자동화되지 않았다"고 응답**
- 수동 프로세스 5개 이상 조직의 연간 장애 비용 $30.4M vs 완전 자동화 5개 조직 $16.8M
- PagerDuty, n=500(직원 1,000명+ 기업 IT 리더), 현장조사는 **독립기관 Censuswide** 위탁, 2024-06
- https://s206.q4cdn.com/635206389/files/doc_news/2024/06/1/PagerDuty-Survey-Reveals-Customer-Facing-Incidents-Increased-by-43-During-the-Past-Year-Each-Incident-Costs-Nearly-800000-2024.pdf

### 보조 수치

- **장애 1건당 알림 20~40건**(대기업) → 알림의 약 95~97%가 장애로 이어지지 않음. 설문이 아닌 **실제 장애 10만 건 이상 텔레메트리**. incident.io https://incident.io/good-incident-management-report
- **최근 30일 장애 대응 46%가 6건 이상**, 10%가 21건 이상. The SRE Report 2025(Catchpoint), n=301 — 벤더
- **모니터 탐지 오탐률 3.8%**(일반 클라우드) / 11.0%(GenAI 서비스), GenAI 장애의 38.3%는 사람이 먼저 신고. Yan et al., arXiv 2025-08 (프리프린트, Microsoft 실데이터) https://arxiv.org/html/2504.08865v2
- **번아웃 위험 22% + 중등도 24%** — Maslach Burnout Inventory(검증된 심리측정 도구) 사용. LeadDev Engineering Leadership Report 2025, n=617 https://leaddev.com/culture/engineering-burnout-rising-2025-layoffs-reshape-tech-industry
- **온콜의 수면 악화** — Hall et al., *Sleep Medicine Reviews* 2017, 체계적 문헌고찰 8편 (피어리뷰, IT 한정 아님을 부기할 것)

---

## 시장 공백 — 우리 세그먼트는 비어 있다

**명시적으로 중견기업·전담 SRE 없는 조직을 타깃한다고 밝힌 벤더를 하나도 찾지 못했다.** 부재의 근거:

- 벤더 레퍼런스가 전부 대형이다. Traversal = Fortune 100 금융, incident.io = Netflix·OpenAI, Resolve AI = DoorDash·Coinbase, Cleric = BlaBlaCar.
- 독립 비교 글 3건이 **기업 규모 축으로 아예 분석하지 않는다** — 업계에 이 축의 논의 자체가 없다는 방증.
  - Dash0 「8 Best AI SRE tools in 2026」 https://www.dash0.com/comparisons/best-ai-sre-tools
  - Augment Code 「AI SRE: The 2026 Guide」 https://www.augmentcode.com/guides/ai-sre-ai-powered-site-reliability-engineering
  - SadServers 「AI-Powered SRE Tools: Hype vs. Reality」 https://docs.sadservers.com/blog/complete-guide-ai-powered-sre-tools/
- 인포그랩 「SRE 3.0」(2025-08)은 **한국 기업 사례가 하나도 없이** 메르카리·Google·Microsoft 중심이다. https://insight.infograb.net/blog/2025/08/13/ai-sre/

**단, 반박 대비**: 과금이 사용량 기반으로 이동 중이라(AWS 초당 과금, Azure AAU, Datadog per-investigation) 가격 장벽은 낮아졌다. 그러니 "비싸서 못 쓴다"가 아니라 **"포지셔닝·온보딩·전제 스택(대규모 옵저버빌리티 파이프라인 보유)이 장벽"**이라는 논지가 더 방어된다.

---

## 업계 표준은 "권고"에서 멈춘다 — 우리 설계의 위치

**이번 조사에서 가장 중요한 발견.** 2026년 현재 대부분의 AI SRE는 진단·권고까지만 하고 실행하지 않는다.

- **AWS DevOps Agent**(GA 2026-04-18)는 **인프라 write 권한 없음을 명시적으로 설계**했다. 독립 분석은 이를 "기술적 한계가 아니라 **신뢰 경계**"라고 평가한다. https://bex.co/blog/2026/08/06/aws-devops-agent-diagnose-not-act-line
- **incident.io는 2025→2026 사이 자율 실행 주장을 후퇴시켰다.** 2025-07 런칭 글은 "resolves what it can autonomously"였으나, 2026-08 갱신 가이드는 "**Autonomous remediation remains limited**", "승인 게이트 없이 프로덕션에서 자율 행동하는 에이전트는 생산성이 아니라 책임 리스크"라고 쓴다. → **2025년 문구를 인용하면 안 된다.**
- 실행까지 가는 소수는 전부 **범위 제한 + 승인 모드**를 붙였다. Azure SRE Agent(Review/Autonomous 모드 + delete 명령 절대 미실행), NeuBird(제한 DSL 안에서만), Datadog Bits(Ask/Deny 가드레일), Middleware(K8s만 자동, 코드는 PR).

**우리에게 주는 의미**: 우리가 잠근 원칙 — 사전 위임된 규칙으로만 자율 실행, LLM 추론이 실행을 직접 트리거하지 않음, Trust는 Skill×Context 단위 — 이 **업계 실제 구현과 정확히 같은 방향**이다. 그대로 설계 정당화 근거로 쓸 수 있다. 반대로 "실행까지 간다"는 선택은 업계 표준을 넘어서는 것이므로, 발표에서 이를 정직하게 인정하고 위임·Trust 모델이 왜 필요한지로 답하는 게 방어된다.

### 참고할 선례 4개

| 선례 | 왜 중요한가 |
| --- | --- |
| **Azure SRE Agent** | **Skills = "Marketplace runbooks and Azure CLI scripts"** — '런북 → 실행 가능한 Skill'의 가장 가까운 상용 선례. Review로 2~4주 운영 후 안정된 트리거만 Autonomous로 승격하는 절차도 참고 가치 |
| **LY Corporation(LINE) SRE Observer** | **1st response(알림·에스컬레이션) 자동 / 2nd response(파드 재시작·롤백) 승인 게이트** — 우리 설계와 거의 동일. 한국어 |
| **Shoreline.io** | K8s Interactive Runbooks + 자동 조치. **NVIDIA에 인수됨**. 우리 컨셉의 직계 선행 사례 |
| **Cleric** | 별도 **verifier agent**가 "조치가 실제 적용됐는가 + 문제가 실제 해결됐는가"를 조사 에이전트와 독립적으로 프로덕션 증거로 판정. 우리 검증 단계 설계에 직접 참고 https://cleric.ai/blog/verifying-fixes |

표 2. 설계 참고 선례

---

## 국내 사례 — 발표에서 제일 힘 있는 근거

| 사례 | 수치 | URL |
| --- | --- | --- |
| **LY Corporation 「장애 Alert의 원인을 스스로 찾다: SRE Observer 개발기」** (2026-09-04) | 알림 노이즈 **85~95% 실시간 차단**, **MTTD 50% 단축**. LLM + MCP, LGTM-P 스택 | https://techblog.lycorp.co.jp/ko/building-sre-observer-for-alert-root-cause-analysis |
| **야놀자 AIOps** (AWS 한국 기술블로그, 2026-04-09) | **MTTR 10분 → 5분**, 수동 업무 50%↓, 포스트모템 **2주 → 24시간**, 티켓 50%↓. 6개 에이전트, 7팀 14명 6주 스프린트 | https://aws.amazon.com/ko/blogs/tech/yanolja-aiops-strands-agent-on-agentcore |
| **A1Mobilsoft 운영 문의 자동화** | 응답 중앙값 **사람 10분 vs AI 2초**, 동일 결론 64%(9/14), 정확도 3.55/5. **사람 대 AI 정면 비교가 있는 드문 사례**이고 규모도 우리 세그먼트에 가깝다 | https://aws.amazon.com/ko/blogs/tech/a1mobilsoft-ops-automation-2/ |
| **Grafana Labs 자사 인시던트** | 근본 원인 도달 **AI 8분 vs 엔지니어 28분(3.5배)**. "Humans still make the calls" | https://grafana.com/blog/2025/11/17/a-tale-of-two-incident-responses-how-our-ai-assist-helped-us-find-the-cause-3-5x-faster/ |
| **LY Corporation SRELens** (2026-07-31) | Grafana 플러그인, 자연어 RCA. 3계층 시스템 프롬프트 + tool orchestrator 가드레일 | https://techblog.lycorp.co.jp/ko/analyzing-incident-root-causes-in-grafana-using-natural-language-with-llm-agent |
| **Hyperconnect 「장애 모의 훈련 그리고 배운 점」** | 4개 시나리오 중 처음 2개 시간 초과 실패. **"근본 원인 파악보다 손상 부위를 빠르게 파악하고 완화하는 데 집중해야"** | https://hyperconnect.github.io/2024/11/12/sre-incident-training.html |
| **메가존 조훈 — Claude Code로 EKS 마이그레이션** | 통상 1~2주 → 개발 2일·운영 1일. "AI-Driven SRE는 적은 인원으로 운영하는 게 아니라 **같은 사람이 반복 작업에서 벗어나 판단에 집중하는 것**" | https://byline.network/2026/04/23-592/ |

표 3. 국내 AI SRE 사례

**그 외 국내 참고**: 우아한형제들 「우아~한 장애대응」 https://techblog.woowahan.com/4886/ · 여기어때 온콜 시스템(Grafana OnCall + Amazon Connect) https://techblog.gccompany.co.kr · 올리브영 온콜 비용 월 200만원 → 10만원 https://oliveyoung.tech/2025-12-24/amazon-connect/ · **당근 SRE 밋업** 플레이리스트 https://www.youtube.com/playlist?list=PLaHcMRg2hoBopbyEOW1XjP3runE93n9GC (성언이 언급한 밋업)

### 발표 도입부용 대형 장애

- **AWS us-east-1 (2025-10-19~20)** — DynamoDB DNS 관리 시스템의 latent race condition으로 빈 DNS 레코드 발생, **약 14.5시간**. EC2·NLB·Lambda·ECS/EKS까지 연쇄. **자동 복구가 안 돼 운영자 수동 개입이 필요했던 점**이 우리 서사에 가장 잘 맞는다. https://aws.amazon.com/message/101925/
- **카카오 / SK C&C 판교 데이터센터 화재 (2022-10-15)** — 한국 레퍼런스. 대책 발표(운영관리도구 삼중화 등) https://www.kakaocorp.com/page/detail/9843

---

## 인용 주의 — 쓰면 안 되는 것

| 대상 | 이유 |
| --- | --- |
| **"$5,600 per minute" (Gartner)** | 2014년 블로그가 출처인데 **원문 URL이 폐기**돼 1차 검증 불가. 작성자 본인이 "편차가 매우 큰 평균"이라 인정. 12년 전 수치 |
| **Catchpoint 보도자료의 toil 수치** | 보도자료·언론은 "median toil 25%→30% 상승"이라 썼으나 **PDF 본문 차트는 p50=20%**. 30%는 "operations activities"라는 **별개 지표**다. 인용하려면 반드시 2025 PDF 본문의 p25/p50/p75 = 10/20/30%를 직접 인용할 것 |
| **NeuBird 「2026 State of Production Reliability」** | 통계는 주제와 가장 잘 맞지만 **NeuBird가 AI SRE 에이전트를 파는 회사** — 우리가 정당화하려는 바로 그 제품의 벤더라 직접적 이해충돌. 표본추출·조사기관 비공개 |
| **incident.io의 "MTTR 80%↓" (2025-07)** | 같은 회사의 2026-08 문서가 자율 실행 주장을 스스로 후퇴시켰다. 2025년 문구는 쓰지 말 것 |
| **ITIC 다운타임 비용** | self-selected 웹 설문이고 응답자의 **추정치**. ITIC 스스로 "not absolute, respondents' estimates"라 명시. 규모별 비용은 **Uptime Institute를 우선** 인용 |
| **New Relic $76M/년, $2M/시간** | 23개국 대기업 중심 표본. 국내 중견 조직에 일반화 불가 |
| **Puppet 2024 파생 "94%가 전담 플랫폼 팀 도입/계획"** | 응답자의 67%가 이미 플랫폼 팀 소속, 기업 규모도 25,000명+ 가 32%. "전담 팀 없는 조직" 논의에 표본이 부적합 |
| **stackgen의 "70% of SREs cite on-call stress" (Catchpoint 2025 인용)** | 해당 문항·수치가 원 PDF에 없다. 출처 귀속 오류 |
| **SRE/DevOps 직군 실측 이직률** | 신뢰할 출처를 찾지 못했다. 주장하지 말 것 |

표 4. 인용 비권장 목록

### 교수님이 들고 나올 만한 반대 근거

**DORA 2024에서 89%가 내부 개발자 플랫폼(IDP) 사용, DORA 2025에서 플랫폼 엔지니어링 도입 90%**(각 n≈3,000 / 5,000). 숫자만 보면 우리 주장과 정면충돌한다. 반박 두 가지:
1. 용어 정의가 매우 넓게 열려 있었다는 지적이 있다 — **"IDP를 쓴다 ≠ 전담 조직이 있다"**
2. DORA 2024 자체가 플랫폼 엔지니어링은 **대규모 조직에서 가장 성공**했고, 작은 조직에선 잘못 구현된 플랫폼이 오히려 생산성 장애물이 된다고 명시한다 → **"대기업 해법을 중견기업에 그대로 못 쓴다"**는 우리 논지의 근거로 역이용 가능

출처: https://www.techrepublic.com/article/google-devops-dora-report-2024/ · https://www.infoq.com/news/2024/11/2024-dora-report/
※ DORA 원문 PDF는 아직 직접 대조하지 않았다. 인용하려면 PDF를 받아 확인할 것.

---

## 수치가 없는 항목 (정성으로 가야 함)

정량 근거를 찾지 못했다. 억지로 숫자를 만들지 말고 정성 논증하거나 팀 인터뷰로 대체할 것.

1. **런북 실태 통계** — 문서화율·자동화율·보관 위치·최신성 불만 어느 것도 수치가 사실상 없다. Catchpoint SRE Report 2023·2025·2026 세 판 모두 런북 문항이 아예 없다. 오히려 **"업계 표준 설문 어디에도 런북 문항이 없다"는 사실 자체를 근거로 삼는 편**이 설득력 있다.
2. **개발자 온콜 비율** — Stack Overflow·JetBrains·DORA 모두 온콜 책임 소재를 묻지 않는다. Catchpoint의 "온콜 참여 55%"는 **응답자가 이미 신뢰성 실무자**라 개발자 온콜 근거로 쓸 수 없다.
3. **중견기업(엔지니어 50~500명)의 끼임 현상** — 기업 규모별 교차분석을 공개한 설문이 없다. 간접 조합: Stack Overflow 2025에서 취업 응답자의 **57%가 직원 500명 미만 기업** 소속 https://survey.stackoverflow.co/2025/work
4. **SRE/DevOps 채용 난이도, 엔지니어 1인당 담당 서비스 수** — 검색 결과가 전부 채용대행사 마케팅이다.

**메타 주의**: 이 분야는 벤더 설문이 증거의 거의 전부다. 플랫폼 엔지니어링 주제 88개 문헌 중 **단 2개(2.3%)만 tier-1 피어리뷰** 출신이라는 분석이 있다(Frontiers in Computer Science, 2026-05). 발표에서 "벤더 자료뿐이라 정량 근거가 약하다"는 지적을 **먼저 선점해 방어하는 게 유리**하다. https://www.frontiersin.org/journals/computer-science/articles/10.3389/fcomp.2026.1814498/full

## 후속 확인거리

- **Atlassian *State of Incident Management* 2024/2025 PDF** — 이메일 게이팅이라 미확인. 런북 데이터가 있을 법한 유일한 미확인 소스. 학교 이메일로 받아볼 것
- **DORA 2024/2025 원문 PDF** — 위 반대 근거 대조용
- Catchpoint SRE Report 2026 PDF 본문 — 폼 게이트라 보도자료로만 확인. toil 지표 정의 불일치를 확정하려면 필요
