# 2026년 발행 글로벌 장애 통계 (2026-09-22 조사)

2026년에 발행된 자료만 모았다. 국내 자료는 `claude/SERO_국내장애사례_조사_2026-09-22.md`와 `claude/SERO_국내공식통계_규제근거_2026-09-22.md` 참고. 장애 유형 분류와 심각도 논리는 `claude/SERO_대상과장애유형_정리_2026-09-22.md`.

> **먼저 읽을 것 — "2026년 발행"이 "2026년 데이터"는 아니다.** Catchpoint는 2025년 7~8월 수집, New Relic은 2025년판 재분석, CNCF는 2025년 설문, Uptime의 대표 수치 50%도 2025년 2분기 설문이다. 인용할 때 데이터 수집 시점을 각주로 밝힐 것.

## Uptime Institute Annual Outage Analysis 2026

- 발행 2026-05-13 (8판) · https://uptimeinstitute.com/about-ui/press-releases/uptime-announces-annual-outage-analysis-report-2026
- PDF https://datacenter.uptimeinstitute.com/rs/711-RIA-145/images/2026.AnnualOutageAnalysis.pdf
- 성격: 연구·자문 기관(모니터링 툴 미판매)이나 데이터센터 인증·컨설팅을 파는 이해관계자. 설문은 자발적 응답.
- **표본이 3개 소스 혼합**: Data Center Resiliency Survey 2026(2026년 2~3월, 운영자 450명+) / Global Data Center Survey 2025(2025년 2분기, 운영자 800명+) / 공개 장애 DB(2016~2025 누적 1,009건)

### 인적 오류 — 우리 당위성의 본체

| 수치 | 내용 | 표본 |
| --- | --- | --- |
| **87%** | 최근 3년 내 유의미한 장애를 겪은 운영자가 "더 나은 관리·프로세스·설정으로 막을 수 있었다"고 응답 | n=98 |
| **92%** | 인적 오류가 최소한 부분적으로 기여했다 (주요 31% / 보통 36% / 사소 30% / 없음 8%) | n=220 |
| **59%** | 인적 오류 유형 1위가 **"절차를 따르지 않음"** — 2026년에도 최대 요인 | n=199 |
| 2/3 ~ 4/5 | 주요 IT·데이터센터 장애 중 인적 오류가 개입된 비중 | 본문 서술 |

표 1. Uptime Institute 2026 인적 오류 통계

인적 오류 2·3위는 절차 자체가 잘못됨 36%, 인력 부족 25%.

### 비용

- **57%가 최근 대형 장애로 $100,000 초과 손실**, **20%는 $1M 초과**(2년 연속) — n=94
- 구간별(2025): $100K 미만 43% / $100K~$1M 37% / $1M 초과 20%
- ⚠️ n=94로 작다. 20%는 약 19명의 응답이다. 강하게 주장하면 표본 지적을 받을 수 있다.

### 원인 분해 — 우리 주제에 가장 가까운 두 표

**IT 시스템·소프트웨어 장애 원인** (n=74)
> 펌웨어·소프트웨어 결함 **53%** / **설정·변경 관리 51%** / 하드웨어 고장 38% / 용량·혼잡 19% / 데이터 동기화·손상 15% / 사이버공격 15%

**네트워크 장애 원인** (n=122)
> **설정·변경 관리 41%** / 서드파티 네트워크 사업자 34% / 하드웨어 고장 34% / 펌웨어·소프트웨어 오류 29% / 회선 단절 25% / 과부하·혼잡 14%

→ 두 표 모두 **설정·변경 관리가 상위**다. 런북이 다루는 영역이 정확히 여기다.

데이터센터 장애 원인(n=96)은 전원 45%, 네트워크 14%, IT 시스템 11% 순서로 물리 인프라 비중이 크다. 우리 주제와는 거리가 있으니 굳이 쓰지 말 것.

### 빈도 추세 — 양날이니 주의

최근 3년 내 유의미한 장애 경험 운영자 비율: 2020년 74% → 2021년 69% → 2022년 60% → 2023년 55% → 2024년 53% → **2025년 50%**(2020년 이후 최저).

⚠️ **"장애가 줄고 있다"는 반대 근거로 쓰일 수 있다.** 대응 논리 두 가지:
1. 보도자료가 "개선 속도가 둔화되었다"고 명시한다.
2. **사이트당 장애율은 줄어도 공개 보고 장애 건수는 오히려 늘었다** — 2024년 119건 → 2025년 **122건**. 인프라 규모 확대가 개별 사이트 개선분을 상쇄한다.

### 2026년 투자 우선순위가 바뀌었다 — 시의성 근거

| 항목 | 최근 3년 가장 효과적이었던 투자 (n=382) | 2026년 투자 계획 (n=381) |
| --- | --- | --- |
| **자동화·제어** | 36% | **48% (1위)** |
| 모니터링·분석 | 49% | 45% |
| 교육·인력 | 47% | 44% |
| 전기 인프라 | 49% | 43% |
| 프로세스·절차 개선 | 47% | 42% |

표 2. 복원력 투자 — 과거 효과 vs 2026년 계획

→ **2026년에 자동화·제어가 투자 1순위로 올라섰다.** 우리 주제의 시의성을 직접 뒷받침한다.

### 기타

- 심각도: **약 10건 중 1건이 serious 또는 severe** (보도자료·본문 일치)
- 서드파티 집중 리스크: 클라우드·통신·코로케이션 등이 최근 9년 공개 보고 장애의 **약 2/3**
- 퍼블릭 클라우드 복원력 인식(n=372): 모든 미션크리티컬에 충분 12% / 대부분 28% / 일부 36% / **전혀 아님 24%**
- 2025년 공개 장애 산업별 분포(n=122): 통신 39% / 디지털 서비스 25% / 금융 16% / 클라우드 8% / 운송 8% / 정부 7%
- **MTTR 수치는 이 보고서에 없다**(확인 완료). AI 기반 운영·자동 복구 내용도 없다.

### ⚠️ 이 보고서에서 인용하면 안 되는 것

- **장애 지속시간 버킷별 분포** — 판독 회차마다 12~24시간과 24~48시간 값이 서로 뒤바뀌어 나왔고, 버킷 합(58%)이 본문 서술(55%)과 맞지 않는다. 안전한 건 본문 문장뿐: *"공개 보고 장애의 과반(55%)은 12시간 이내 복구되지만, 48시간을 넘는 비중은 2년 연속 증가했다."*
- **심각도 세부 분포**(Negligible 39% / Minimal 34% / Significant 18% / Serious 7% / Severe 3%, n=754) — 판독 불일치가 있었다. 쓰려면 PDF를 직접 열어 Figure를 대조할 것.
- 2019년 공개 장애 165건은 이상치로 보이며 집계 방식 변경 가능성이 있다. 방법론 미공개.

**후속**: 팀이 PDF를 직접 받아 Figure 1·15·16을 대조할 것. 조사 과정에서 프록시 차단으로 원본 바이너리를 확보하지 못했다.

### Uptime의 2026년 별도 설문

16th Annual Global Data Center Survey 2026 (2026-07-28, 운영자 800명+) — https://uptimeinstitute.com/about-ui/press-releases/16th-annual-2026-global-data-center-survey-deployment-of-high-density-racks-rising-fast-operators-face-continued-recruiting-and-retention-pressures
장애 관련은 "10건 중 1건은 여전히 serious 또는 severe", "장애의 재무적·운영적 비용은 가파르게 상승 중"이라는 정성 서술뿐. **정량 수치는 유료 회원 전용이라 인용 불가.**

---

## 그 밖의 2026년 발행 보고서

### Splunk(Cisco) — The Hidden Costs of Downtime 2026

발행 2026-05-19 · n=2,000 Global 2000 임원, 20개국 9개 산업 · 필드워크 **Oxford Economics**(CATI+온라인) · https://newsroom.cisco.com/c/r/newsroom/en/us/a/y2026/m05/the-600-billion-wake-up-call-new-splunk-research-reveals-downtime-is-a-systemic-business-crisis.html

- **38%만이 근본 원인을 일관되게 규명한다** ← RCA 자동화 필요성의 직접 근거
- **47%는 성능 저하를 고객이 먼저 발견한다** ← 탐지 실패 근거
- 장애 원인 분류: **네트워크·IT 환경 43% / 사이버보안 32% / 애플리케이션·인프라 24%**
- 단일 장애 후 평균 주가 3.4% 하락, 분당 평균 $15,000

#### ⚠️ $300M과 $95M은 서로 다른 지표다 (2026-09-22 정정)

이 문서의 이전 판은 "조직당 연평균 $95M 손실"이라고만 적었는데, 그건 **총비용이 아니라 매출 손실(lost revenue) 항목 하나**다. 둘 다 실재하고 충돌이 아니다.

| 수치 | 뜻 | 출처 |
| --- | --- | --- |
| **$300M** | **기업당 연간 총 손실** — "Companies lose an average $300 million a year to unplanned outages" | Splunk 랜딩·캠페인 페이지 |
| $95M | 그 중 **매출 손실 항목만** — "costing an organization $95 million in lost revenue annually" | Cisco Newsroom 보도자료 |
| $51M / $40M | 규제 과징금 / 랜섬웨어 지급액 (역시 $300M의 하위 항목) | Help Net Security |

표 3. Splunk 2026 비용 지표 구분

산술도 맞는다. **$600B ÷ Global 2000 = 정확히 $300M**이고, 분당 $15,000 × 60 = 시간당 $900K와도 일치한다.
→ **"기업당 연평균 약 3억 달러"로 쓰는 게 맞다.** $95M을 총비용으로 쓰면 오류다.
교차 확인: https://www.splunk.com/en_us/form/the-hidden-costs-of-downtime.html · https://www.helpnetsecurity.com/2026/05/22/splunk-average-downtime-cost-report/

⚠️ 남은 주의점 셋.
① **43/32/24 원인 분류는 Splunk 자사 마케팅 페이지에만 있다.** 보도자료·독립 매체에 없고, 전체 보고서 PDF가 이메일 게이트 뒤라 원표를 확인하지 못했다 — 근거가 한 겹 얇다.
② **2024년판과 원인 분류 체계가 다르다**(2024년판은 "보안 침해 56% / 앱·인프라 44%" 2분류). 두 판본을 섞어 추세로 제시하면 안 된다. TechRadar의 $400B·$49M 기사는 **2024년판**이니 연도 혼동 주의.
③ 헤드라인 **$600B**는 2,000명 응답을 Global 2000 전체로 **외삽한 추정치**이고 방법론이 비공개다. Oxford Economics가 필드워크를 했지만 **Splunk 의뢰·후원이고 보고서는 게이트**라 "독립 연구"로 서술하면 안 된다.

### Catchpoint — Internet Resilience Report 2025

발행 2025-06-24 · n=475 글로벌 디지털 리더, 조사 2025년 2~3월 · https://www.catchpoint.com/press-releases/the-internet-resilience-report-2025-1-in-8-businesses-now-lose-over-10m-a-month-to-disruptions-and-over-half-lose-1m

- **51%가 인터넷 장애·성능 저하로 월 $1M 이상 손실**(2024년 43%에서 상승)
- **1 in 8(약 12.5%)이 월 $10M 이상 손실**
- **74%가 제3자 서비스를 복원력에 매우 중요하다고 평가**
- **AI 지원 핵심 애플리케이션 장애를 즉시 인지하지 못하는 조직이 43%** — 알림·고객 신고·지연된 발견에 의존(즉시 인지 57%)

⚠️ 주의 셋. ① **"월 단위"가 원문 그대로다**(헤드라인이 "a Month"). 연간으로 바꾸면 오류. ② 43%는 **조직 비율**이지 장애 건수 비율이 아니다. ③ 헤드라인 "1 in 8"과 보고서 본문 차트 "13%"가 다르다 — 섞어 쓰지 말 것.
✅ **보고서 PDF가 등록 없이 공개된다**(https://www.catchpoint.com/learn/the-internet-resilience-report-2025). 이 문서의 벤더 자료 중 원문 대조가 가능한 유일한 건이라 인용 안정성이 가장 높다. 다만 손실액은 응답자 자기보고 추정치다. **2026년판은 없다.**

### PagerDuty — 2026 State of AI-First Operations

발행 2026-03-17 · n=1,000 디렉터급 이상, 7개국 · 조사 수행 Wakefield Research · https://www.pagerduty.com/newsroom/2026-state-of-ai-first-operations/

**여전히 사람 손이 필요한 영역** — 완전 자동 복구의 한계를 보여주는 수치
- **44%**: 고객 대면 시스템 복구에 인간 개입 필수
- 43%: 부서 간 대응 조율 / 42%: 인시던트 상태 커뮤니케이션

그 밖에: 68%가 주요 장애 시 시간당 $300K 이상 손실(34%는 $500K 이상, 8%는 $1M 이상) · 59%가 이미 AI를 운영 워크플로에 도입 · AI 도입 조직의 75%가 복원력 개선 응답(미도입 66%) · 장애 영향은 브랜드 훼손 52% / 복구 비용 50% / 생산성 48% / **개발자 번아웃 42%**
⚠️ 조사 시행 날짜 미공개.

### The SRE Report 2026 (Catchpoint → **LogicMonitor**)

발행 2026-01-22 · n=418, **조사는 2025년 7~8월** · https://www.businesswire.com/news/home/20260122462526/en/The-SRE-Report-2026-Reliability-Is-Being-Redefined

- **toil 중앙값 34%**
- AI가 업무량을 줄였다 49% / 변화 없음 35% / **오히려 증가 16%**. 디렉터 60% vs 실무자 38%로 **체감 격차가 크다**
- **50% 이상이 12개월 내 에이전틱 AI 배포 계획** ← 시의성 근거
- 67%: 성능 저하가 완전 다운타임만큼 심각(2년 연속) / 22%만 다운타임 비용을 재무 모델링
- 34%: 프로덕션에서 장애를 한 번도 테스트해본 적 없음 / 6%만 보호된 학습 시간 보유

⚠️ 주의 셋. ① 발행처가 **Catchpoint 인수 후 LogicMonitor**다. ② https://www.logicmonitor.com/resources/sre-report-2026 은 통계가 전부 "0%" 플레이스홀더로 렌더링된다(폼 게이트) — **이 URL은 근거로 쓰지 말 것.** ③ 발행일이 Businesswire 1/22, LogicMonitor 5/12로 충돌한다.

### Grafana Labs — Observability Survey 2026

발행 2026-03-18 · n=1,363, 76개국, 조사 2025-10-01~2026-01-06 · https://grafana.com/press/2026/03/18/grafana-labs-4th-annual-observability-survey-reveals-a-field-at-a-crossroads-ai-economics-complexity-and-the-enduring-power-of-open-source/

**AI 자율 실행에 대한 태도 — 우리 설계 논쟁에 직결**
- **77%가 AI의 자율적 조치를 지지**, **15%는 자율 실행을 신뢰 못 함**, 8%는 가치 없다고 응답
- **95%가 AI의 설명가능성이 중요하다고 답변** ← 우리 설계 요구사항의 근거
- 92%: 다운타임 유발 전 선제 탐지에 가치 인정 / 91%: RCA 보조 지지
- **30%: 인시던트 대응의 최대 장애물이 알림 피로**
- 26%: AI 도입 최대 장벽은 "수작업 컨텍스트 입력 부담"

### Datadog — State of AI Engineering 2026

발행 2026-04-21 · **설문이 아니라 수천 고객의 실제 프로덕션 텔레메트리** · https://www.datadoghq.com/about/latest-news/press-releases/datadog-state-of-ai-engineering-report-2026/

- 프로덕션 AI 모델 요청의 **약 5%가 실패**, 그 실패의 **약 60%가 용량 한계**에서 기인
- 결론: *"모델 지능이 아니라 운영 복잡성이 신뢰성 확보의 주된 장벽"* ← 우리 문제의식과 일치
- 응답 편향은 없으나 Datadog 고객 모집단 편향이 있고 정확한 n은 비공개.

### IncidentHub — H1 2026 Cloud and SaaS Reliability Report

발행 2026-07-20 · 1,082개 사업자 상태 페이지 연속 모니터링(2026-01-01~06-30) · **방법론 공개** · https://blog.incidenthub.cloud/h1-2026-cloud-saas-reliability-report

- 2026년 상반기 **총 30,246건** 장애. 최다 월은 5월 6,070건. 15.9%의 사업자는 무장애
- 카테고리별: 클라우드 4,723건 / 개발자 도구 4,589건 / **AI·LLM 도구 2,730건(34개사)** / 결제 2,204건
- 추세: **1시간 미만 단기 장애가 증가** 중
- ⚠️ **사업자별 건수를 신뢰성 비교로 해석하면 안 된다.** Cloudflare 487건 vs AWS 14건은 상태 페이지 게시 입도 차이일 뿐이다(Cloudflare는 엣지 로케이션별, AWS는 리전 단위 대형 사건만).

### New Relic — 2025 Observability Forecast 및 금융 서비스 분석

본 조사 2025-09-17 · **n=1,700여 명**, 23개국 11개 산업 · 필드워크 **ETR(Enterprise Technology Research)** · https://newrelic.com/press-release/20250917

- 고영향 장애 시간당 중간 비용 **$2M**, 연간 중간 비용 **$76M**
- **엔지니어가 업무 시간의 33%를 장애 대응에 사용**
- **리더의 41%가 고객 불만·인시던트 티켓·수동 점검 같은 비효율적 수단으로 장애를 처음 인지** ← 탐지 실패의 가장 직접적인 근거
- 장애 상위 3대 원인: **① 네트워크 장애 ② 제3자·클라우드 제공업체 장애 ③ 소프트웨어 변경 배포**

금융 서비스 세부 분석(2026-01-20, n=156) — https://newrelic.com/press-release/20260120
시간당 $1.8M · 29%가 고영향 장애를 주 1회 이상 경험 · **엔지니어링 팀 시간의 31%를 장애 대응에 소모** · 원인은 네트워크 37% / 소프트웨어 배포 34% / 환경 변경 32%
⚠️ 별도 2026년 조사가 아니라 **2025년판의 산업별 재분석**이다. 2026년판 Forecast는 없다. $76M·$2M은 **대기업 편중 표본**이라 국내 중견 조직에 일반화 불가.

### 2026년판이 없는 것 (확인 완료)

DORA State of DevOps 2026 ❌ · New Relic Observability Forecast 2026 ❌ · Splunk State of Observability 2026 ❌(대신 Hidden Costs of Downtime) · Atlassian State of Incident Management 2026 ❌ · Catchpoint Internet Resilience Report 2026 ❌ · incident.io / FireHydrant / Rootly 2026 연구 보고서 ❌
CNCF는 2026-01-20 발표지만 내용은 **2025년 설문**이고 신뢰성 통계가 실질적으로 없다(쿠버네티스 프로덕션 82%).

---

## 2026년 실제 장애 사례

### ⭐ AWS us-east-1 열 장애 + Coinbase 포스트모템 (2026-05-07~08)

**자동 복구 실패의 교과서적 사례.** 발표에 쓸 수 있는 가장 강한 단일 자료.

AWS 쪽: 2026-05-07 23:50 UTC 시작, 약 13시간+. 버지니아 북부 데이터센터 **냉각 장치 다중 동시 고장** → use1-az4 온도 상승 → **서버가 하드웨어 보호를 위해 자동 셧다운**. EC2·EBS 1차, IoT Core·ELB·NAT Gateway·Redshift 2차. 150개 이상 클라우드 서비스에 연쇄. AWS는 복구가 늦어지자 고객에게 "스냅샷에서 복원하거나 다른 AZ에서 기동하라"고 권고했다.
https://www.networkworld.com/article/4168878/aws-hit-by-us-east-1-outage-after-data-center-thermal-event.html

**Coinbase 공식 포스트모템** (총 약 20시간) https://www.coinbase.com/blog/a-postmortem-of-our-may-7-2026-outage

두 가지 독립적인 자동 복구 실패가 있었다.

1. **매칭 엔진 — 자동 페일오버 기능 자체가 없었다.** *"Our matching engine was pinned to a single building"*, *"lacked an automated ability to fail over to another availability zone."* 5개 노드 중 3개가 죽어 정족수 상실. 수동으로 긴급 코드 변경 → 배치 그룹 외부에 새 노드 그룹 생성 → 정족수 복구.
2. **AWS MSK — 자동화가 조용히 실패했다.** *"A defect in the AWS MSK control plane prevented automatic partition-leader reelection."* 클러스터가 **"healing" 상태에 갇혀** 있었다. 즉 자동 복구가 작동하는 것처럼 보이면서 실제로는 진행되지 않았다 — gray failure의 전형이다. 03:00 ET 수동 파티션 재할당으로 해결.

동시 피해: FanDuel(NBA 플레이오프 중 스포츠북 중단), CME Group.

> ⚠️ **AWS의 공식 `aws.amazon.com/message/` 포스트모템은 존재를 확인하지 못했다.** 검색엔진이 `aws.amazon.com/message/67457/`와 `.../680342`를 2026년 자료처럼 노출하는데, 실제로 열면 **각각 2012년 6월·10월 장애 보고서**다. 절대 2026년 자료로 인용하지 말 것.

### Cloudflare BYOIP 장애 (2026-02-20) — 자동화가 장애를 일으킨 사례

17:56 UTC 영향 시작 → 23:03 UTC 해결, **6시간 7분**. 정리 프로세스가 Addressing API에 `pending_delete`를 **빈 문자열**로 호출 → *"The system interpreted this as all returned prefixes being queued for deletion"*. 전체 광고 prefix 6,500개 중 **1,100개 철회**(BYOIP prefix 4,306개 기준으로는 25%).
https://blog.cloudflare.com/cloudflare-outage-february-20-2026/

**탐지가 늦었다.** 18:13 UTC에야 인지 — **17분 지연**이고, 그마저 BYOIP 전용 알람이 아니라 **1.1.1.1에서 발생한 장애를 통한 간접 감지**였다. 원인 규명은 18:46 UTC로 시작 후 50분.
복구는 혼합: 20:20까지 약 800개는 **고객이 대시보드에서 자가 복구**, 나머지 약 300개는 **엔지니어의 수동 개입 + 글로벌 설정 롤아웃**.
재발방지: API 스키마 표준화, health-mediated deployments, **대규모 prefix 철회에 대한 서킷 브레이커 모니터링**.

→ 시사점: 입력 검증 실패 한 건이 자동화를 타고 즉시 전역 전파됐다. **자동화의 blast radius 문제** — 우리 설계의 위임 범위 제한을 정당화한다.

### Cloudflare BGP 경로 누출 (2026-01-22) — 탐지·완화 구간이 깔끔하게 분리된 사례

25분(20:25~20:50 UTC). 마이애미의 자동 라우팅 정책 설정 오류로 **모든 "internal" 경로 타입에 매칭**되어 의도치 않은 경로 광고. IPv6 한정, 마이애미 라우터에서 약 12Gbps 폐기.
**복구는 완전 수동** — 운영자가 설정을 되돌리고 해당 라우터의 자동화를 일시 정지했다.
타임라인: 20:25 영향 시작 → 20:40 조사 시작(**탐지 15분**) → 20:50 복구(**완화 10분**)
https://blog.cloudflare.com/route-leak-incident-january-22-2026/

→ 탐지와 완화 구간이 분리돼 있어 **AI 에이전트의 개입 지점을 논증하기 가장 좋은 사례**다.

### Azure West US 네트워크 장애 (2026-07-23)

4시간 57분(Microsoft 기준). **유지보수 요청 변환 시스템의 소프트웨어 버그**가 추가 장비를 유지보수 대상으로 잘못 표시 → 의도보다 많은 장비에서 IP 경로 제거. 20개 이상 Azure 서비스 영향. 엔지니어가 버그를 규명하고 **수동 롤백**(17:45~18:26 UTC).
https://blog.incidenthub.cloud/azure-west-us-outage-jul-23-2026 · Microsoft Tracking ID ZJV6-SGG

⭐ **연쇄 장애 인지 지연의 정량 근거**: 영향받은 **19개 다운스트림 SaaS 중 16개가 Azure 복구 선언 후에도 인시던트 미해결** 상태였고, 인지 지연이 **수 분에서 3시간 이상**까지 벌어졌다.
⚠️ 지속시간이 자료마다 다르다(ThousandEyes 관측 1시간 3분 vs Microsoft 4시간 57분). **네트워크 도달성 복구 시점**과 **전체 서비스 복구 선언 시점**의 차이이니, 인용할 때 어느 기준인지 밝힐 것.

### Salesforce 다중 리전 장애 (2026-09-16)

07:50 → 15:26 UTC, **약 7시간 36분**. **400개 이상 인스턴스, 18개국**(한국 포함). 근본 원인은 *"One of our core system components experienced increased load, which limited its capacity to process requests"* — 더 구체적으로는 **내부 로그인 서비스 응답 대기로 요청이 정체되어 서버 자원을 소진**했다.
**복구는 수동** — 수정사항을 검증한 뒤 영향받은 인스턴스 전반에 배포.
공식 기록: https://status.salesforce.com/incidents/20004433 (JSON API: `api.status.salesforce.com/v1/incidents/20004433`)

⚠️ **인시던트 ID를 혼동하지 말 것.** 20004434는 **USA 7개 인스턴스·3시간 6분**의 별개 인시던트다. 다중 리전 주장은 반드시 **20004433**으로 인용한다.
다운스트림 전파 확인: Vonage가 "IR27430 - System Maintenance failure responses from Salesforce"로 별도 공지했고, 언급한 시각(07:50 UTC 시작 / 15:26 UTC 해결)이 20004433과 정확히 일치한다 — **SaaS → SaaS 의존성 전파의 독립 증거**다. https://vcc.statuspage.io/
⚠️ Salesforce는 정식 RCA를 공개하지 않았다. 위 문장은 상태페이지 업데이트 수준이고 재발방지 약속은 확인되지 않았다.

### 대조군 — 자동 복구가 성공한 사례

**Microsoft 365 글로벌 장애 (2026-04-02)**, 1시간 14분. 중부 미국 데이터센터 인프라 저하. **수동 개입 없이 자동 복원**. 우리 주장을 균형 있게 만들려면 이 사례를 함께 언급하는 게 좋다.

### ⚠️ 쓸 수 없는 사례 — Google Drive 2026-09-16

인시던트 ID(`PbhPjRTjzPMk4whvjtmJ`)는 실재하지만 **내용이 널리 퍼진 설명과 다르다.** 공식 페이지에 있는 건 이것뿐이다: Google **Drive 단독**(Workspace 전체 아님), 14:04~14:41 UTC **37분**, "일부 사용자가 Drive에 접근하지 못하거나 간헐적 지연을 겪거나 예기치 않게 CAPTCHA를 만났다", "재시도 권고".
**"계획된 용량 테스트", "Capacity Protection 작동", 재발방지 약속, 복구 방식은 공식 페이지에 전혀 없다.** 근본 원인 자체가 미공개다.
→ 날짜·37분·CAPTCHA 발생까지만 쓰거나 **사례를 교체할 것.**

### 그 밖의 2026년 장애 (ThousandEyes 관측)

Google Gemini 6/10 약 7시간(백엔드 장애) · ServiceNow 3/6 1시간 3분(30개국+) · Arelion/Telia 8/21 1시간 21분(35개국), 7/2 51분(37개국) · Cogent 9/2 2시간 41분(20개국+) · Verizon Business 4/22 1시간 3분 · X(Twitter) 1/16 약 1.5시간(백엔드, HTTP 503)
장기 장애: **Google Cloud 델리 리전 데이터센터 화재 21일 12시간**, AWS me-central-1/me-south-1 물리 손상 3월~수개월

주간 집계(ThousandEyes): 2026년 최고 610건(7/20~26), 최저 286건(5/25~31). 2025년 11→12월 글로벌 **178% 급증**(421→1,170건).
⚠️ "장애" 정의가 비공개다. 절대값보다 추세로만 인용할 것.

ThousandEyes 종합 관찰: *"대부분의 장애에서 수동 개입이 필요했으며, 노드가 순차적으로 해소되는 패턴은 자동 페일오버가 아니라 의도적인 트래픽 재라우팅이나 설정 롤백을 시사한다."* — ⚠️ 외부 관측에 근거한 **추론**이지 확인된 사실이 아니다.

---

## 2026년 자료에서 뽑은 최강 근거 5개

1. **87%** — 장애를 겪은 운영자의 87%가 "더 나은 관리·프로세스·설정으로 막을 수 있었다" (Uptime 2026, n=98)
2. **92% / 59%** — 92%가 인적 오류 기여를 인정했고, 그 1위가 **"절차 미준수" 59%** (Uptime 2026)
3. **38% / 47%** — 근본 원인을 일관되게 규명하는 조직은 38%뿐, 47%는 고객이 먼저 발견 (Splunk/Oxford Economics 2026, n=2,000)
4. **44%** — 고객 대면 시스템 복구에 여전히 인간 개입이 필수 (PagerDuty 2026, n=1,000) + **Coinbase 포스트모템이 그 실패를 실증**
5. **48%** — 2026년 데이터센터 투자 계획 1순위가 자동화·제어로 상승 (Uptime 2026, n=381)

## 이 문서에서 인용하면 안 되는 것 (요약)

| 대상 | 이유 |
| --- | --- |
| AWS 2026-05 "공식 포스트모템" | 존재 미확인. 검색엔진이 **2012년 페이지**를 2026년처럼 노출한다 |
| **Google Drive 2026-09-16의 근본 원인** | "용량 테스트", "Capacity Protection" 모두 **공식 페이지에 없다**. 범위도 Drive 단독·37분 |
| **Salesforce 20004434를 다중 리전 근거로** | 그건 USA 7개 인스턴스·3h06m의 별개 건. **20004433**을 쓸 것 |
| Uptime 장애 지속시간 버킷 / 심각도 세부 분포 | 판독 불일치. PDF 직접 대조 전 인용 금지 |
| logicmonitor.com/resources/sre-report-2026 | 통계가 전부 "0%" 플레이스홀더로 렌더링됨 |
| Splunk $600B | 외삽 추정치, 방법론 비공개. "추정" 명시 필요 |
| **Splunk $95M을 "총비용"으로** | 매출 손실 항목만이다. 총비용은 **$300M** |
| Splunk 43/32/24 원인 분류 | 자사 마케팅 페이지 단독 출처, 원표 미확인 |
| Catchpoint "AI 장애의 43%" | 단위 오류. **조직 비율**이지 장애 건수 비율이 아니다 |
| New Relic $76M / $2M | 대기업 편중 표본. 국내 중견 조직에 일반화 불가 |
| IncidentHub 사업자별 장애 건수 | 상태 페이지 게시 입도 차이일 뿐, 신뢰성 비교 아님 |
| ThousandEyes "대부분 수동 개입 필요" | 외부 관측 기반 추론 |

표 4. 2026년 자료 중 인용 비권장
