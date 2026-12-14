# 대상 정의와 장애 유형

2026-09-22 · 재걸 담당 · 시나리오 1번 칸(아픔)에서 2번 칸(사건)으로 넘어가는 다리

모든 수치에 출처를 붙였다. 전체 URL은 문서 맨 끝 「출처 목록」에 정리했고, 인용하면 안 되는 것은 「인용 주의」에 모았다.

# 1. 대상 정의

### 장애 발생 시 등장하는 사람 유형

| 누구 | 하는 일 |
| --- | --- |
| **런북을 쓴 사람** | 시니어 SRE. 시스템을 설계했고, 어떤 장애가 날지 알고 절차를 문서로 남김 |
| **런북을 보고 조치하는 사람** | 온콜 엔지니어. 새벽에 알림을 받고 일어나서 문서대로 따라 함 |
| **결과를 보고받는 사람** | 팀 리드. 뭐가 터졌고 어떻게 복구됐는지 알아야 하는 사람 |

→ Agent가 하는 일은 조치하는 사람, 우리의 서비스 실 사용자는 런북을 쓴 사람

### 조직 유형별 적합성

| 조직 | 런북 | 실행 | 판정 |
| --- | --- | --- | --- |
| 대기업 | 잘 갖춰짐 | 자체 자동화 인력 보유 가능성 높음 | 대상 아님 |
| 갓 창업한 스타트업 | **없음** | — | 대상 아님 (Skill 원재료 부재) → **미래 확장 대상** |
| **전담 SRE 없는 중견기업** | **쌓여 있음** (위키·노션·슬랙에 흩어짐) | **여전히 사람이 함** | **우리 대상** |

> 전담 SRE 조직 없이 개발자가 운영을 겸하며, 런북은 축적됐으나 실행은 수동에 머무는 IT 서비스 운영사

- 이 정의를 실증하는 국내 사례가 있음
    - 국가정보자원관리원은 배터리 화재 대응 매뉴얼을 2024년 10월에 만들어두고도 **배포하지 않아 담당자 PC에만 보관**하고 있었음
    - 문서는 존재했고 실행은 도달하지 못했음
    - 출처: 감사원 감사결과 발표(2026-09-07), 언론 보도 경유 — 감사원 보고서 원문 미확인
- 세그먼트 규모 근거
    - Stack Overflow Developer Survey 2025에서 취업 응답자의 **57%가 직원 500명 미만 기업** 소속 (100~499명 18.5%)
    - 출처: https://survey.stackoverflow.co/2025/work

# 용어

| 쓸 말 | 뜻 · 출처 |
| --- | --- |
| **toil** | 반복적·수동적·자동화 가능하고 지속 가치를 남기지 않는 운영 작업. Google SRE Book, *Eliminating Toil* |
| **운영 자동화 성숙도** | 0단계 머릿속 → **1단계 런북 있음·수동 실행(우리 대상)** → 2단계 부분 스크립트 → 3단계 자동 복구 (우리가 정의한 축) |
| **온콜 엔지니어** | 정식 용어. '당직자', '장애 대응 담당자'는 현업 한국어이나 문서에선 온콜로 통일 |
| **런북 / 플레이북** | 런북 = 장애 하나의 조치 절차 / 플레이북 = 더 넓은 대응 시나리오. **런북으로 통일** |
| **You build it, you run it** | 개발자가 운영을 겸하는 구조를 가리키는 업계 관용구(Amazon) |
| **gray failure** | 앱은 비정상을 겪는데 관측자는 정상이라 보는 상태 = *differential observability*. Huang et al., HotOS'17 |
| **metastable failure** | 트리거가 시스템을 나쁜 상태로 몰아넣고, **트리거가 사라진 뒤에도 그 상태가 지속**되는 장애. Bronson et al., HotOS'21 |
| **blast radius** | 하나의 변경·장애가 번지는 범위 |

# 장애 유형

### 먼저 — 층을 나눠야 함

- 장애 통계는 **데이터센터 층**과 **IT 서비스 층**이 섞여 있음
- Uptime Institute는 데이터센터 운영자 조사라 전력·냉각·UPS가 상위로 나옴
- 우리 대상은 그 위층(애플리케이션·인프라 운영)이고, 우리 Agent가 손댈 수 있는 것도 그쪽
- 두 층을 섞으면 **"전력이 1위인데 너희는 전력을 못 고치지 않냐"**는 반문에 답할 수 없음

## 데이터센터 층 — 배경으로만 쓸 것

출처는 모두 **Uptime Institute, Annual Outage Analysis 2026** (2026-05-13, 8판). 이 보고서는 표본이 셋 섞여 있으므로 문항마다 n이 다름.

| 표본 | 수집 시점 | 규모 |
| --- | --- | --- |
| Data Center Resiliency Survey 2026 | 2026년 2~3월 | 운영자 450명+ |
| Global Data Center Survey 2025 | 2025년 2분기 | 운영자 800명+ |
| 공개 장애 데이터베이스 | 2016~2025 | 누적 1,009건 |

- 데이터센터 자체의 장애 빈도는 **5년 연속 사이트별 감소**, 그러나 장애 구조가 복잡해지고 외부 의존성이 새로운 주요 위험으로 커지고 있음
    - 최근 3년 내 유의미한 장애 경험: 2020년 74% → 2021년 69% → 2022년 60% → 2023년 55% → 2024년 53% → **2025년 50%** (GDCS 2025, n=800+)
- 여러 시스템 간 복합 상호작용에서 발생할 가능성이 커짐
    - 기존: UPS 고장 → 장애 발생
    - 현재: 전력망 이상 → UPS 전환 → 네트워크 상태 변화 → 외부 클라우드 의존 서비스 영향 → 서비스 장애
- 외부 인프라 장애의 중요도 상승
    - 광섬유·네트워크 연결 문제로 인한 장애는 IT 서비스 운영 기업이 해결 불가
    - 2025년 공개 보고 장애(n=122)의 원인 1위가 **광케이블·외부 인프라 21%**
    - 클라우드·통신·코로케이션 등 **서드파티 사업자가 최근 9년 공개 보고 장애의 약 2/3** 차지
    - 서비스 사용자에게 어떻게 알릴 것인가도 중요해짐
- **빈도는 줄어도 비용은 증가**
    - 최근 대형 장애 비용 **$100,000 초과 57%**, **$1M 초과 20%**(2년 연속) — n=94
    - 구간별: $100K 미만 43% / $100K~$1M 37% / $1M 초과 20%
    - ⚠️ n=94는 작다. 20%는 약 19명의 응답
- 데이터센터 층 가장 큰 원인은 **전력 45%** (직전 유의미한 장애, n=96 — 2024년 54%에서 하락)
    - 세부(n=129): **UPS 고장 39%** / 전환 스위치(유틸리티) 34% / 발전기 고장 28% / 전환 스위치 A-B 19% / PDU 고장 16%
    - 전력망 제약(grid constraint)과 AI 서버 같은 고밀도 워크로드가 새로운 부담
    - ※ AI 데이터센터 확대로 이 문제가 커질 것이라는 서술은 **보고서에 명시된 게 아니라 우리 해석**임. 단정하지 말 것
- 심각도: **약 10건 중 1건이 serious 또는 severe** (보도자료·본문 일치)

### ⚠️ "5년 연속 장애율 감소"는 우리에게 불리하게 쓰일 수 있음

대응 논리 두 개를 미리 붙여둘 것.

1. 보고서 본문이 **"개선 속도가 둔화되었다(the pace of improvement slowed)"**고 명시함
2. 사이트당 장애율은 줄어도 **공개 보고 장애 건수는 오히려 늘었음** — 2024년 119건 → **2025년 122건**. 인프라 규모 확대가 개별 사이트 개선분을 상쇄

## IT 서비스 층 — 우리가 다루는 곳

같은 Uptime 보고서 안에서도 IT 층만 떼어 보면 순위가 완전히 달라짐.

- **IT 시스템·소프트웨어 장애 원인** (Uptime 2026, n=74)
    - 펌웨어·소프트웨어 결함 **53%** / **설정·변경 관리 51%** / 하드웨어 고장 38% / 용량·혼잡 19% / 데이터 동기화·손상 15% / 사이버공격 15%
- **네트워크 장애 원인** (Uptime 2026, n=122)
    - **설정·변경 관리 41%(1위)** / 서드파티 네트워크 사업자 34% / 하드웨어 고장 34% / 펌웨어·소프트웨어 오류 29% / 회선 단절 25% / 과부하·혼잡 14%
- **Kubernetes 실제 장애 81건** (Barletta et al., *Mutiny! How Does Kubernetes Fail?*, DSN'24)
    - **설정 오류 40.7%** / 용량 25.9% / 통신 오류 23.5% / 버그 16.0%
    - 치명적 장애의 **51%가 의존 관계 필드**(label selector, owner reference)
- **장애 상위 3대 원인** (New Relic, 2025 Observability Forecast, n=1,700여 명·23개국, 필드워크 ETR, 2025-09-17)
    - ① 네트워크 장애 ② 제3자·클라우드 제공업체 장애 ③ **소프트웨어 변경 배포**
- **장애 원인 대분류** (Splunk, The Hidden Costs of Downtime 2026, n=2,000 Global 2000 임원, 필드워크 Oxford Economics)
    - 네트워크·IT 환경 43% / 사이버보안 32% / 애플리케이션·인프라 24%
    - ⚠️ 이 분류는 **Splunk 자사 마케팅 페이지에만 있고** 보도자료·독립 매체에 없음. 근거가 한 겹 얇음

→ **IT 층에서 1위는 전력이 아니라 사람이 한 변경이다.** 그리고 런북이 다루는 영역이 정확히 여기다.

### 인간 실수의 가장 큰 원인은 "절차 미준수"

출처: Uptime Institute 2026

- **92%가 인적 오류가 최소한 부분적으로 기여했다**고 응답 (n=220 — 주요 31% / 보통 36% / 사소 30% / 없음 8%)
- 주요 IT·데이터센터 장애의 **2/3 ~ 4/5**에 인적 오류가 개입 (본문 서술)
- 인적 오류의 유형 (n=199)
    - **절차를 따르지 않음 59%** ← 2026년에도 최대 요인
    - 절차 자체가 잘못됨 36% / 인력 부족 25% / 설치 문제 25% / 예방정비 문제 23% / 운영 중 문제 16% / 설계 누락 16%

→ 단순히 작업자가 실수한다기보다, **운영 절차와 현장 지식 자체가 제대로 체계화되어 있지 않은 문제**도 큼

- 결정적 보강: 장애를 겪은 운영자의 **87%가 "더 나은 관리·프로세스·설정으로 막을 수 있었다"**고 응답 (n=98)
- 탐지 실패도 사람에게 의존: **리더의 41%가 고객 불만·인시던트 티켓·수동 점검 같은 비효율적 수단으로 장애를 처음 인지** (New Relic 2025, n=1,700여)
- **근본 원인을 일관되게 규명하는 조직은 38%뿐**, **47%는 성능 저하를 고객이 먼저 발견** (Splunk 2026, n=2,000)

## 완화 동작으로 나누면

원인별 분류는 우리 Skill 설계로 이어지지 않음. **어떤 동작으로 푸는가**로 나눠야 함.

> **"40%의 장애가 코드·설정 버그였지만, 거의 80%가 코드나 설정 수정 없이 완화됐다."**
> **"롤백, 인프라 스케일링, 트래픽 페일오버가 장애의 40% 이상을 완화한다."**
> — Ghosh et al., *How to Fight Production Incidents? An Empirical Study on a Large-scale Cloud Service*, **SoCC'22**. Microsoft Teams sev≤2 장애 152건(2021-05~2022-05)

| 동작 | 해당 장애 | 실증 비율 | 출처 |
| --- | --- | --- | --- |
| **Rollback** | 배포·설정 오류, 나쁜 이미지 | 22.4% | SoCC'22 |
| **Scale** | 부하 급증, 자원 고갈 | 21.1% (인프라 변경) | SoCC'22 |
| **Restart** | 부분 장애, 데드락, GC death spiral, 메모리 누수 | 부분 장애의 **68%가 재시작 전까지 지속** | NSDI'20 |
| **Failover** | 단일 노드·AZ 장애, 의존성 장애 | (인프라 변경에 포함) | SoCC'22 |
| **Traffic shed** | metastable, retry storm, 연쇄 장애 | metastable 장애의 **55% 이상이 부하 차단으로 해소** | OSDI'22 |
| **No-op** | 일시적 장애, 자가치유 범위 | transient **7.9%** / K8s 주입의 **약 70%가 무영향** | SoCC'22, DSN'24 |
| **Escalate** | 코드 버그, 데이터 손상, 외부 의존성 | code fix 7.9% + external 15.8% | SoCC'22 |

SoCC'22의 근본 원인 분포(비교용): Code Bug 27.0% / Dependency Failure 16.4% / Infrastructure 15.8% / Deployment Error 13.2% / Config Bug 12.5% / DB·Network 10.5% / Auth 4.6%

- → **근본 원인을 안 고쳐도 대부분의 장애는 멈춘다.** 이게 우리가 RCA가 아니라 완화에 집중하는 근거
- 벤치마크도 같은 방향: AIOpsLab에서 에이전트 성능이 **RCA 36.36% < 완화 54.55%** (Flash 기준)
- 이 동작 목록은 우리가 발명한 게 아님 — **Google SRE Book 22장 "Immediate Steps to Address Cascading Failures"**의 7개 조치(자원 증설·헬스체크 실패 중단·서버 재시작·트래픽 차단·저하 모드 진입·배치 부하 제거·불량 트래픽 제거)와 구조가 같음
- **No-op을 빼놓으면 안 됨**
    - K8s 결함 주입의 약 70%가 감지 가능한 영향 없이 지나감 (DSN'24, Etcd 주입 약 9,000회)
    - Teams 장애의 7.9%는 스스로 나음 (SoCC'22)
    - 그런데 AIOpsLab에서 **대부분의 에이전트가 정상 시스템을 장애로 오판**했음(GPT-4-w-Shell만 정상을 정상이라 판정)
    - → **"아무것도 하지 않기"는 측정 가능한 능력이고 우리 평가 지표로 삼을 수 있음**

## 제일 어려운 유형

| 유형 | 왜 어려운가 | 출처 |
| --- | --- | --- |
| **gray failure** | 앱은 장애를 겪는데 관측자는 정상이라 보고 | 정의: HotOS'17 |
| | 기존 failure detector가 **15건 중 1건만 300초 내 탐지**(그마저 86초) | OSDI'18 Panorama |
| | K8s 결함 주입의 **85% 이상에서 사용자가 아무 오류도 받지 못함** | DSN'24 |
| **부분 장애** | 진단 시간 **중앙값 6일 5시간**, **68%가 재시작 전까지 지속** | NSDI'20, 실제 100건 |
| | 결과: 기능 멈춤 48% / 심각한 저속 17% / **zombie 모듈 13%** / **침묵 장애 15%** | NSDI'20 |
| **fail-slow 하드웨어** | 탐지 시간이 **분 단위는 1%뿐**, 불명 45% | FAST'18, 101건 |
| **metastable** | **트리거를 없애도 안 풀림.** 지속 원인의 **50% 이상이 재시도 정책** | OSDI'22, 21건 |
| | 지속 시간 1.5~73.5시간, 4~10시간이 최빈(35%) | OSDI'22 |

- 셋 다 **탐지와 판단이 어려운 쪽**이고, 흔한 유형(설정·배포)은 **우리 동작 집합으로 덮인다.** 이 비대칭이 우리 범위를 정함
- metastable을 벗어나려면 **"시스템 재부팅이나 부하의 극적인 감소 같은 강한 교정 압력"**이 필요하다고 HotOS'21이 명시 → Google SRE의 "Restart Servers", "Drop Traffic"과 같은 조치
- 참고로 **장애 시간의 70.20%가 최종 담당자 배정 이후에 쓰임** (Wang et al., ISSRE'21 Best Paper, Microsoft 서비스 20개·2017~2020·1,225개 팀) → 자동화 여지는 "누구에게 보낼까"가 아니라 **배정된 사람이 하는 일**에 있음

### 요약

| 항목 | 내용 | 출처 |
| --- | --- | --- |
| 데이터센터 장애 추세 | 5년 연속 사이트별 감소, 단 개선 속도 둔화 | Uptime 2026 |
| 심각한 장애 경험 | 약 10% | Uptime 2026 |
| 주요 장애 비용 10만 달러 이상 | 57% | Uptime 2026, n=94 |
| 주요 장애 비용 100만 달러 이상 | 약 20% | Uptime 2026, n=94 |
| 데이터센터 층 1위 원인 | 전력 45% | Uptime 2026, n=96 |
| **IT 층 1위 원인** | **설정·변경 관리** (IT 51% / 네트워크 41% / K8s 40.7%) | Uptime 2026, DSN'24 |
| 증가하는 위험 | 광통신·네트워크·외부 인프라 (공개 장애 원인 1위 21%) | Uptime 2026, n=122 |
| 인간 오류 1위 | 절차 미준수 59% | Uptime 2026, n=199 |
| 예방 가능했다는 응답 | 87% | Uptime 2026, n=98 |
| 근본 원인 수정 없이 완화된 비율 | 약 80% | SoCC'22, 152건 |
| 운영 대응 방향 | 자동화·제어 투자 확대 (2026년 계획 1순위 48%) | Uptime 2026, n=381 |

# 생각해볼 것

### 자동화가 증가하면 새로운 종류의 문제도 발생

- 운영 복잡성이 증가하면서 데이터센터 운영자들은 자동화·제어 시스템 투자를 확대하고 있음
    - 최근 3년 가장 효과적이었던 투자에서는 36%(n=382)였으나, **2026년 투자 계획에서는 48%로 1순위**(n=381) — Uptime 2026
- **자동화 자체가 해결책이 아니라, 자동화 시스템의 잘못된 판단이나 복합 시스템 간 상호작용까지 관리해야 함**
- 실제로 2026년에 **자동화가 원인이 된** 대형 장애가 있었음
    - **Cloudflare BYOIP 장애 (2026-02-20, 6시간 7분)**: 정리 프로세스가 Addressing API에 `pending_delete`를 **빈 문자열**로 호출 → *"The system interpreted this as all returned prefixes being queued for deletion"* → 전체 광고 prefix 6,500개 중 **1,100개 철회**
    - 탐지도 늦었음 — 영향 시작 17:56 UTC, 인지 18:13 UTC로 **17분 지연**이고 그마저 BYOIP 전용 알람이 아니라 **1.1.1.1 장애를 통한 간접 감지**. 원인 규명은 18:46 UTC(50분)
    - 복구는 혼합: 약 800개는 고객 자가 복구, **나머지 약 300개는 엔지니어 수동 복구**
    - 출처: https://blog.cloudflare.com/cloudflare-outage-february-20-2026/
- **입력 검증 실패 한 건이 자동화를 타고 즉시 전역 전파됨** — blast radius 문제
    - 같은 구조의 사례: GCP 글로벌 장애(2025-06-12) — 정책 데이터의 **빈 필드**가 전역 복제되어 null pointer crash loop. *"This policy data contained unintended blank fields."* SRE가 2분 만에 분류 착수, 10분 만에 원인 규명했으나 **자동 복구는 없었고 red-button을 수동 배포**해야 했음. us-central1은 재시작 herd effect로 **2시간 40분** 소요
    - 출처: https://status.cloud.google.com/incidents/ow5i3PPK96RduMcb1SsW
- → 우리 설계가 **"사전 위임된 규칙 안에서만, 범위를 제한해서"** 실행하는 이유가 여기 있음

### 자동 복구가 되는 척하는 문제

- **Coinbase 장애 (2026-05-07~08, 약 20시간)**: AWS MSK 클러스터가 **"healing" 상태에 갇힘**. *"A defect in the AWS MSK control plane prevented automatic partition-leader reelection."* 복구 컨트롤러는 진행 중이라 보고했지만 실제로는 아무 진전이 없었고, 03:00 ET에 **수동 파티션 재할당**으로 해결
    - 같은 사고에서 매칭 엔진은 *"lacked an automated ability to fail over to another availability zone"* — **자동 페일오버 기능 자체가 없었음**
    - 출처: https://www.coinbase.com/blog/a-postmortem-of-our-may-7-2026-outage
- 이게 정확히 **differential observability**(HotOS'17)이고, NSDI'20이 말하는 **zombie 모듈(13%)**과 같은 현상
- → **Agent가 "조치했다"를 판단하는 기준이 복구 컨트롤러의 상태 보고면 안 되고, 사용자 쪽 지표(SLI)의 회복이어야 함**
- 같은 방향의 근거: Hyperconnect 장애 모의 훈련 결론 **"근본 원인 파악보다 손상 부위를 빠르게 파악하고 완화하는 데 집중해야"** — https://hyperconnect.github.io/2024/11/12/sre-incident-training.html

### 대형 사업자들이 사고 후 도입하기로 한 것이 우리 설계와 같음

| 사업자 | 사고 후 약속 | 출처 |
| --- | --- | --- |
| **Azure** (East US 2, 2025-01) | **권한 상승이 필요한 모든 수동 설정 변경의 자동화**(2025-02), 고위험 작업을 지정 전문가로 제한 | PIR Tracking ID PLP3-1W8 |
| **Cloudflare** (R2, 2025-02-06) | **임시 제품 비활성화 작업에 2인 승인(two-party approval) 의무화**, 내부 계정 서비스 비활성화 차단 가드레일 | 공식 포스트모템 |
| **Cloudflare** (BYOIP, 2026-02-20) | API 스키마 표준화, health-mediated deployments, **대규모 prefix 철회에 서킷 브레이커** | 공식 포스트모템 |
| **GCP** (2025-06-12) | **핵심 바이너리 변경에 기본 비활성 feature flag 강제**, 전역 복제 데이터의 점진적 전파, randomized exponential backoff 전면 적용 | 공식 인시던트 리포트 |

→ **"우리가 설계한 위임·범위 제한은 대형 사업자들이 사고를 겪고 나서 도입하기로 한 것"**이라는 논리로 쓸 수 있음

### 심각도는 누가 매기는가

심각도를 결정하는 6개 차원 중 telemetry에서 직접 계산되는 건 2개뿐임.

| 차원 | 계산 가능? |
| --- | --- |
| 사용자 영향 범위(영향 사용자 %) | ✅ |
| blast radius(서비스·리전·AZ 수) | ✅ |
| 데이터 손실·손상 | △ 사후에만 |
| 매출·SLA 영향 | ❌ 외부 정보 |
| 가역성(되돌릴 수 있나) | △ |
| 긴급도(악화 속도) | △ burn rate로 근사 |

- → 나머지는 사람의 맥락 지식. 그래서 **Agent는 심각도를 스스로 매기지 않고, 사람이 사전 정의한 위임 규칙에 장애를 매핑함.** 이미 잠근 "사전 위임된 규칙으로만 자율 실행"과 같은 말
- 참고: **Google SRE Book에는 SEV 등급이 없음.** SLO 에러버짓 소진 속도(burn rate)로 대응 강도를 정함 — 99.9% SLO 기준 1시간/5분 창에서 burn rate 14.4배면 페이지, 3일/6시간 창에서 1배면 티켓 (SRE Workbook Table 5-8)
- 업계 표준 SEV 정의는 PagerDuty 공개본이 사실상 표준 — *"심각도 정의는 매우 구체적으로, 보통 영향받는 사용자·계정의 %로 만들라"* (= telemetry로 계산 가능하게)

# 인용 주의

| 대상 | 문제 |
| --- | --- |
| **Uptime 장애 지속시간 버킷별 분포** | 판독 회차마다 12~24시간과 24~48시간 값이 뒤바뀌어 나왔고 버킷 합(58%)이 본문 서술(55%)과 안 맞음. 안전한 건 본문 문장뿐 — *"공개 보고 장애의 과반(55%)은 12시간 이내 복구되지만, 48시간을 넘는 비중은 2년 연속 증가했다"* |
| **Uptime 심각도 세부 분포** | Negligible 39% / Minimal 34% / Significant 18% / Serious 7% / Severe 3%(n=754) — 판독 불일치. PDF 직접 대조 전 인용 금지 |
| Uptime 2019년 공개 장애 165건 | 이상치로 보이며 집계 방식 변경 가능성. 방법론 미공개 |
| **Splunk $95M을 "총비용"으로** | 그건 **매출 손실 항목만**. 총비용은 **$300M**($600B ÷ Global 2000) |
| Splunk 43/32/24 원인 분류 | 자사 마케팅 페이지 단독 출처, 원표 미확인 |
| Splunk $600B | 외삽 추정치, 방법론 비공개. "추정" 명시 필요 |
| New Relic $76M / $2M | 대기업 편중 표본. 국내 중견 조직에 일반화 불가 |
| **HotOS'17의 "대부분의 클라우드 장애 뒤에 gray failure가 있다"** | **수치 근거 없는 저자 주장.** 정의만 인용하고 정량은 NSDI'20·OSDI'18을 쓸 것 |
| SoCC'16 원인 비율 | **59.4%가 원인 미공개.** "공개된 원인 중"을 반드시 붙일 것. 복수 원인이라 합이 100% 초과 |
| **AIOpsLab 논문으로 OTel Demo 뒷받침** | 논문(2501.06706)은 **HotelReservation·SocialNetwork만** 기술. OTel Demo 지원은 이후 저장소 추가분 |
| ISSRE'21 표기 | 검색 결과에 ICSE로 잘못 뜨는 경우가 있음. **ISSRE'21 Best Research Paper**가 맞음 |
| FaultProfIT "CloudA" | 회사명이 익명화돼 있음. Huawei라고 단정하지 말 것 |
| PagerDuty / Gremlin / ITIL 매트릭스 | 벤더 자료. 널리 인용되나 표기해둘 것 |
| **AWS 2026-05 "공식 포스트모템"** | 존재 미확인. 검색엔진이 `aws.amazon.com/message/67457/` 등 **2012년 페이지**를 2026년처럼 노출함. Coinbase 포스트모템을 1차 자료로 쓸 것 |
| **Google Drive 2026-09-16** | "용량 테스트", "Capacity Protection 작동"은 **공식 페이지에 없음.** 실제로는 Drive 단독·37분이고 근본 원인 미공개 |
| **Salesforce 20004434** | USA 7개 인스턴스·3h06m의 별건. 다중 리전 주장은 **20004433**(400개+ 인스턴스, 7h36m) |

# 출처 목록

### 산업 보고서

- **Uptime Institute, Annual Outage Analysis 2026** (2026-05-13) — https://uptimeinstitute.com/about-ui/press-releases/uptime-announces-annual-outage-analysis-report-2026 · PDF https://datacenter.uptimeinstitute.com/rs/711-RIA-145/images/2026.AnnualOutageAnalysis.pdf
- **New Relic, 2025 Observability Forecast** (2025-09-17, n=1,700여·23개국, 필드워크 ETR) — https://newrelic.com/press-release/20250917
- **Splunk(Cisco), The Hidden Costs of Downtime 2026** (2026-05-19, n=2,000, 필드워크 Oxford Economics) — https://newsroom.cisco.com/c/r/newsroom/en/us/a/y2026/m05/the-600-billion-wake-up-call-new-splunk-research-reveals-downtime-is-a-systemic-business-crisis.html · https://www.splunk.com/en_us/form/the-hidden-costs-of-downtime.html
- Catchpoint, Internet Resilience Report 2025 (2025-06-24, n=475, **PDF 무등록 공개**) — https://www.catchpoint.com/learn/the-internet-resilience-report-2025
- Stack Overflow Developer Survey 2025 — https://survey.stackoverflow.co/2025/work

### 학술 논문

- **Ghosh et al., "How to Fight Production Incidents?", SoCC'22** (MS Teams 152건) — https://www.microsoft.com/en-us/research/wp-content/uploads/2022/09/3542929.3563482.pdf
- **Wang et al., "How Long Will it Take to Mitigate this Incident…", ISSRE'21** (MS 20개 서비스·4년) — https://www.microsoft.com/en-us/research/wp-content/uploads/2021/09/2021ISSRE_TTMPrediction_cameraReady1.pdf
- **Barletta et al., "Mutiny! How Does Kubernetes Fail…", DSN'24** (실장애 81건 + 주입 9,000회) — https://arxiv.org/abs/2404.11169
- **Lou, Huang, Smith, "Understanding, Detecting and Localizing Partial Failures…", NSDI'20** (100건) — https://web.eecs.umich.edu/~ryanph/paper/omegagen-nsdi20.pdf
- **Huang et al., "Panorama", OSDI'18** (gray failure 15건 재현) — https://web.eecs.umich.edu/~ryanph/paper/panorama-osdi18.pdf
- **Huang et al., "Gray Failure: The Achilles' Heel of Cloud-Scale Systems", HotOS'17** (정의) — https://pages.cs.wisc.edu/~ra/Classes/739-sp20/papers/grayfailure-hotos17.pdf
- **Bronson et al., "Metastable Failures in Distributed Systems", HotOS'21** (정의) — https://sigops.org/s/conferences/hotos/2021/papers/hotos21-s11-bronson.pdf
- **Huang et al., "Metastable Failures in the Wild", OSDI'22** (21건) — https://www.usenix.org/publications/loginonline/metastable-failures-wild
- **Gunawi et al., "Fail-Slow at Scale", FAST'18** (101건) — https://www.usenix.org/system/files/conference/fast18/fast18-gunawi.pdf
- Gunawi et al., "Why Does the Cloud Stop Computing?", SoCC'16 (597건) — https://ucare.cs.uchicago.edu/pdf/socc16-cos.pdf
- AIOpsLab (MSR, 2025-01) — https://arxiv.org/abs/2501.06706

### 공식 포스트모템

- **Cloudflare BYOIP** (2026-02-20) — https://blog.cloudflare.com/cloudflare-outage-february-20-2026/
- **Cloudflare R2** (2025-02-06) — https://blog.cloudflare.com/cloudflare-incident-on-february-6-2025/
- Cloudflare BGP 경로 누출 (2026-01-22) — https://blog.cloudflare.com/route-leak-incident-january-22-2026/
- **GCP 글로벌 장애** (2025-06-12) — https://status.cloud.google.com/incidents/ow5i3PPK96RduMcb1SsW
- **Coinbase** (2026-05-07) — https://www.coinbase.com/blog/a-postmortem-of-our-may-7-2026-outage
- Azure East US 2 (2025-01-08~11) — https://azure.status.microsoft/status/history/?trackingId=PLP3-1W8
- Salesforce (2026-09-16) — https://status.salesforce.com/incidents/20004433

### 규범·업계 표준

- Google SRE Book, *Eliminating Toil* — https://sre.google/sre-book/eliminating-toil/
- Google SRE Book, *Addressing Cascading Failures* (즉시 조치 7개) — https://sre.google/sre-book/addressing-cascading-failures/
- Google SRE Workbook, *Alerting on SLOs* (burn rate) — https://sre.google/workbook/alerting-on-slos/
- PagerDuty, Severity Levels (**벤더**) — https://response.pagerduty.com/before/severity_levels/
- Chaos Mesh (CNCF) — https://chaos-mesh.org/docs/basic-features/
- LitmusChaos (CNCF) — https://v1-docs.litmuschaos.io/docs/chaoshub/
- Martin Fowler, CircuitBreaker — https://martinfowler.com/bliki/CircuitBreaker.html

### 국내

- Hyperconnect, 장애 모의 훈련 — https://hyperconnect.github.io/2024/11/12/sre-incident-training.html
- 국가정보자원관리원 화재 감사원 발표 관련 — `claude/SERO_국내장애사례_조사_2026-09-22.md` 참고
