# S.E.R.O 기술 아키텍처 설계

2026-09-21 · 조윤재

이 문서는 S.E.R.O의 10개 핵심 기능 각각을 **어떤 방식으로, 무엇을 근거로** 구현할지 정리한 아키텍처 설계다. 지금까지 논의한 도메인 확정(IT 인프라·SRE), 테스트베드 구조, 참고 논문·오픈소스(CSSFS, OpsAgent, Aurora, AIOpsLab, METER, Voyager)를 하나의 구현 계획으로 묶었다.

## 1. 데이터 재생 계층

**방식**: RCA100(OTel Demo 기반, 103건 장애, Metrics·Logs·Traces·Events·Alerts·Topology 6종 모달리티)을 원본 타임스탬프 간격을 압축해 순서대로 재생하는 스트리머를 만든다. 데모 때는 배속을 높여 여러 사이클을 짧은 시간에 보여준다.

**보완**: 처음부터 재생기를 직접 짜는 대신 AIOpsLab을 함께 써서 OTel Demo 환경 배포·장애 주입·텔레메트리 추출을 자동화한다. 직접 구현할 범위를 줄이는 게 목적.

**근거**: RCA100(Alibaba Tianchi 2025 AIOps Track), Microsoft AIOpsLab

## 2. Skill 스키마 & 그래프 저장소

**방식**: CSSFS(Capability-Skill-Service-Fault-Symptom) 모델을 우리 구조에 맞게 Condition–Symptom–Diagnosis–Action–Result–Trust로 확장한다. Skill 하나 = 그래프의 서브그래프(증상 노드 + 진단 노드 + 조치 노드 + 결과 이력 엣지 + Trust 속성)로 표현하고, Neo4j 같은 그래프DB에 저장한다.

**핵심 차이**: RAG(벡터DB+유사도 검색) 대신 그래프를 쓰는 이유는 설명 가능성 — 왜 이 조치를 추천했는지 그래프 경로 그대로 사람이 검증할 수 있음.

**근거**: CSSFS 모델(Rübel et al., Agent-Based Communication for Fault Diagnosis in Skill-Based Production Environments) — AAS를 그래프로 변환해 검색성을 높인 구조를 그대로 계승, Trust 속성만 우리가 추가

## 3. 이상탐지

**방식**: 중앙화된 탐지 서비스 하나로 시작한다. 애초에 "Edge AI"를 넣었던 건 Advantech 하드웨어 요구사항 때문이었는데 그 제약이 사라졌고, 지금 데모 규모(단일 클러스터, 서비스 몇 개)에서는 로컬·사이드카 배치가 주는 이점(지연시간, 중앙 장애 시 복원력)을 증명할 필요가 없다. 경량 탐지 모델(Isolation Forest 등) 하나를 붙이는 쪽이 구현·디버깅·시연 모두 더 단순함.

**자가 학습**: 전체 재학습 대신 METER 방식처럼 concept drift가 감지되면 하이퍼네트워크로 기존 모델 파라미터의 변화량만 생성해 가볍게 적응시킨다. 리소스가 부족하면 더 단순하게, 새로 쌓인 Skill 결과 데이터로 임계값·분류기를 주기적으로 재학습하는 것부터 시작해도 됨.

**근거**: METER(VLDB, Dynamic Concept Adaptation Framework for Online Anomaly Detection). 클러스터(공장)별 로컬·전역 관리는 9번(다공장 Skill 공유)에서 별도로 다룸 — 이 섹션과 겹치지 않음

## 4. Agent 진단

**알려진 패턴**: 탐지된 증상으로 그래프를 구조 쿼리(exact match) — CSSFS 논문의 Diagnosis Agent가 이미 검증한 방식 그대로. 증상·자원·실행 중이던 서비스로 매칭되는 Skill 서브그래프를 찾는다.

**미지 패턴**: 정확히 매칭되는 Skill이 없으면, 그래프 임베딩(예: TransE·GraphSAGE류 link prediction) 기반 유사도로 가장 가까운 기존 Skill을 찾는다. 그마저도 안 되면 Aurora처럼 LLM이 30여 개 도구를 골라 kubectl·로그 조회 등으로 처음부터 조사하는 fallback 경로로 넘어간다.

**근거**: CSSFS 논문이 "a priori unknown fault엔 graph learning이 필요하다"고 남긴 과제를 그래프 임베딩으로 채움, fallback 조사는 Aurora(LangGraph 기반 오픈소스) 구조 재사용

## 5. Agent 통신 프로토콜

**방식**: Detection Agent(증상 감지) → Diagnosis Agent(그래프 조회·조사) → Action Agent(실행) 3개로 역할을 분리하고, 메시지 하나에 타입·발신 ID·메시지 ID·페이로드를 담아 주고받는다. CSSFS 논문의 I4.0 메시지 프레임을 그대로 쓰지 않고, AAS 표준 없이 JSON 스키마로 간소화한다 — 3인 팀·데모 규모에 표준 준수까지 갈 필요는 없음.

**근거**: CSSFS 논문의 메시지 프레임 구조(메시지 타입 + 발신자 AAS ID + 메시지 ID + 시맨틱 프로토콜)를 개념만 차용

## 6. Action 실행 계층

**방식**: 매칭된 Skill의 Action 필드에 연결된 실제 스크립트·API 호출(pod 재시작, replica 조정, 디스크 정리 등)을 sandbox·로컬 k8s 환경에서 진짜로 실행한다. 이 계층이 없으면 그 앞의 모든 그래프·에이전트 설계가 "진단만 하는 챗봇"으로 전락함 — 가장 먼저 검증해야 할 부분(지난 8단계 계획의 3단계와 동일).

**근거**: Aurora가 sandbox Kubernetes pod 안에서 kubectl·aws·az 명령을 실제로 실행하는 패턴을 그대로 참고

## 7. 결과 검증 + Skill Reliability(Trust)

**방식**: Action 실행 후 일정 시간 뒤 메트릭·알럿 상태를 다시 조회해 성공·실패를 자동 판정한다. 판정 결과로 해당 Skill 노드의 Trust 속성(사용 횟수, 성공률)을 갱신 — 이 속성이 그래프에 없던 걸 우리가 새로 추가하는 부분.

**근거**: Nissist의 TTM(대응시간)·성공률 측정 방식을 참고해 검증 지표를 설계, Trust 개념 자체는 CSSFS·OpsAgent 어디에도 없는 우리 고유 확장

## 8. 신규 Skill 자동 생성 (Self-Evolution)

**방식**: 미지 패턴을 Aurora식 fallback 조사로 해결했을 때, 그 조사 과정(Condition~Result)을 새로운 서브그래프로 그래프에 삽입한다. 벡터DB 추가가 아니라 그래프 노드·엣지 삽입이라는 점만 다르고, "경험이 쌓일수록 라이브러리가 자란다"는 원리 자체는 Voyager와 같다.

**근거**: OpsAgent의 reflection 기반 외부 경험 축적 메커니즘(RAG 대신 그래프 삽입으로 대체), Voyager의 ever-growing skill library 원칙

## 9. 다공장 Skill 공유 (Federated Graph)

**방식**: 클러스터별 로컬 그래프 + 전역 공유 그래프 2계층으로 나눈다. 같은 Skill이 로컬에서 반복 검증돼 Trust가 임계값을 넘으면 전역 그래프로 승격(merge)한다. 병합 시 같은 Condition을 가리키는 중복 노드를 합치는 게 핵심 기술 과제.

**중요한 구분**: 이건 "FL"이라 부르지만 신경망 가중치를 FedAvg로 평균 내는 것과는 다른 메커니즘이다 — 지난번 MDPI 연합학습 논문(파라미터 평균화)과 달리, 우리는 그래프 노드 단위로 승격·병합하는 심볼릭 지식 공유다.

**근거**: CSSFS 논문이 "기업 경계를 넘는 지식 공유"를 미해결 과제로 남김, FedMon(멀티클러스터 AIOps 지식 공유 정신 참고)

## 10. 시연 대시보드

**방식**: 그래프DB 쿼리 결과 — Skill 매칭 내역, Trust 추이, 같은 장애 재발 시 대응시간 Before/After — 를 Grafana 패널로 노출한다. 알럿 발생부터 정상화까지 하나의 패널 흐름으로 보여줘 "AI가 실제로 뭘 했는지"가 설명 없이도 보이게 한다.

**근거**: Aurora의 인시던트 대시보드(알럿 수집·투자 이력·RCA 결과 노출) UI 패턴 참고
