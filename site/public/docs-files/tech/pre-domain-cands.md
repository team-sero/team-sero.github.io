# S.E.R.O 적용 도메인 후보 조사 (2026-09-20)

> **상태 (2026-09-22 갱신)**: 이 조사 뒤 팀 회의에서 2순위 **IT·클라우드 장애 대응**을 채택했고, 어드벤텍 트랙은 무산됐다. 아래 '금요일 결정 포인트'는 그 회의로 정리됐다. 현재 상태는 claude/00_SERO_프로젝트_현황.md, 회의 내용은 claude/SERO_도메인결정회의_정리_2026-09-22.md.

스마트팩토리(SMT) 적용 중단 이후, 남긴 세 구성요소(Skill · 행동하는 Agent · 필요 시 개선되는 ML)를 공개 자원만으로 구현·시각화할 수 있는 도메인을 조사했다. 모든 URL은 2026-09-20에 직접 열어 확인했고, 데이터 다운로드는 아직 하지 않았다.

## 결론

- 1순위 **건물 설비(HVAC) 운영** — Agent가 행동하고 결과를 KPI로 검증할 실행 환경(BOPTEST)과 AIoT/Advantech 적합성(공모전 주제 "스마트 오피스·스마트 팩토리 에너지 모니터링", iBuilding 사례)을 동시에 갖춘 유일한 후보.
- 2순위 **IT·클라우드 장애 대응** — 노트북 한 대로 루프 전체가 돌고 구현이 가장 빠름. 약점은 AIoT 연결 → Advantech DeviceOn식 "엣지 디바이스 플릿 운영"으로 재구성 필요.
- 3순위 **보안 관제 알림 트리아지** — Microsoft GUIDE(분석가 판정 100만 건)가 공개 데이터 중 유일한 대규모 사람 검증 라벨. 약점은 조치 후 결과 필드가 없고 행동이 Wazuh 랩 안에 갇힘.
- 풍력 O&M(CARE 전문가 라벨)과 승강기(국내 원인·응급조치·결과 실기록)는 각각 한쪽만 좋고 실행 환경이 없어 단독 후보가 아니라 보조/결합 옵션.
- 공통 발견: "사람이 검증한 사건 + 실행한 조치 + 조치 후 결과"가 한 번에 묶인 공개 데이터는 어느 도메인에도 없다. Result 층은 어느 후보를 골라도 팀이 실행 환경에서 생성해야 한다.

## 요약 비교

| 기준 | 건물 설비(HVAC) | IT·클라우드 | 보안 관제 | 풍력 O&M | 승강기 |
| --- | --- | --- | --- | --- | --- |
| 반복되는 이상 대응 | ◎ | ◎ | ◎ | ◎ | ◎ |
| 사람 검증 라벨(공개) | ○ 파일 단위 정답(LBNL) | ○ 엔지니어 3인 검증(OpenRCA) | ◎ 분석가 판정 100만 건(GUIDE) | ◎ 전문가·서비스리포트(CARE) | ✕ 센서 없음 |
| 조치 기록(공개) | △ 작업지시 370만 건, 센서 미연동(FMUCD) | △ 실행 환경에서 생성 | ○ 2.6만 건(GUIDE) | △ 고장 로그 28행(EDP) | ◎ 응급조치·원인 필드 |
| 조치 후 결과 검증 | ◎ KPI 9종(BOPTEST) | ◎ 서비스 상태·알람 해소(AIOpsLab) | △ 랩에서 생성 | ✕ | ○ 결과 필드(텍스트) |
| Skill 원천(사람이 쓴 절차) | ◎ G36 고장조건 15개·APAR | ◎ kube-prometheus·GitLab Runbook | ◎ RE&CT·CISA·XSOAR | △ | △ |
| Agent 실행 환경 | ◎ BOPTEST·Alfalfa | ◎ AIOpsLab·ITBench·Chaos Mesh | ○ Wazuh active response | ✕ | ✕ |
| 3인·수개월 구현·시각화 | ○ | ◎ | ○ | ○ | △ |
| AIoT·Advantech 적합성 | ◎ | △ (DeviceOn 재구성 시 ○) | △ (OT는 HAI 보조) | ◎ | ○ |
| 유용성 근거 | ◎ FDD 도입 연 9% 절감 | ◎ MS·Meta·Alibaba 실사례 | ◎ 오탐 45~83% | ◎ O&M이 LCOE 20~25% | ○ |

금요일 결정 포인트: (1) Advantech 트랙(WISE-PaaS 필수)을 계속 가는지 → 계속이면 건물 설비, 캡스톤만이면 IT·클라우드. (2) 발표 중심축 → 행동하는 Agent면 1·2순위, 사람 검증 기반 ML 개선이면 보안 관제.

## 후보 1 · 건물 설비(HVAC) 운영

- 감지: LBNL FDD Datasets (HVAC 7계통, 정상·고장 상태 257개, 시뮬레이션+실험실+실건물, Brick TTL 동봉, CC BY 4.0) — https://data.openei.org/submissions/5763 · https://faultdetection.lbl.gov/data/ · 논문 https://www.nature.com/articles/s41597-023-02197-w
- Skill: ASHRAE Guideline 36 고장 조건 15개(FC1~FC15) 공개 요약 https://nvlpubs.nist.gov/nistpubs/TechnicalNotes/NIST.TN.2024.pdf · NIST APAR https://www.nist.gov/publications/programmers-guide-air-handling-unit-performance-assessment-rule-dll · open-fdd(규칙 62개, MIT) https://github.com/bbartling/open-fdd · Brick Schema https://brickschema.org/
- 행동·결과: BOPTEST(REST API `POST /advance`, KPI `ener_tot`·`tdis_tot`·`cost_tot`·`emis_tot` 등 9종, BSD-3, Docker) https://github.com/ibpsa/project1-boptest · API https://ibpsa.github.io/project1-boptest/docs-userguide/api.html · Alfalfa https://github.com/NREL/alfalfa
- 조치 기록 참고: FMUCD 작업지시 약 370만 건(북미 12개 대학, 2002–2021, CC BY-NC 4.0) https://data.mendeley.com/datasets/cb8d2nsjss/1 · https://www.sciencedirect.com/science/article/pii/S2352340924008096
- 위임 등급: 자율=작업지시 생성·알람 확인·허용 범위 내 설정값 복원 / 조건부=운전 모드 전환 / 승인 필수=설비 정지·범위 밖 변경
- 유용성: LBNL 2022 FDD 도입 2년차 중앙값 연 9% 절감, 회수기간 2년 https://escholarship.org/content/qt90v229x9/qt90v229x9.pdf · 고장이 HVAC·조명·냉동 에너지의 4~18% https://docs.lib.purdue.edu/cgi/viewcontent.cgi?article=1255&context=ihpbc · NREL AFDD 최대 10% https://www.osti.gov/pages/servlets/purl/1477586
- Advantech: iBuilding 사례(HVAC·승강기·전력, ECU-1051+WISE-EdgeLink→MQTT→WISE-PaaS) https://www.advantech.com/en-us/resources/case-study/the-transformation-of-the-global-energy-begins-with-smart-buildings
- 위험: 고장 주입은 BOPTEST 기본 기능이 아님(입력·측정값 조작으로 구현) / LBNL 라벨은 이벤트 단위 운영자 검증이 아니라 파일 단위 정답

## 후보 2 · IT·클라우드 장애 대응

- 감지·RCA: RCAEval 735건(MIT) https://github.com/phamquiluan/RCAEval · OpenRCA 335건, 68GB, 엔지니어 3인 수동 검증 라벨 https://github.com/microsoft/OpenRCA · Loghub(보조) https://github.com/logpai/loghub
- Skill: kube-prometheus runbooks(Meaning/Impact/Diagnosis/Mitigation) https://runbooks.prometheus-operator.dev/ · GitLab runbooks(MIT) https://gitlab.com/gitlab-com/runbooks · PagerDuty https://response.pagerduty.com/
- 행동·결과: AIOpsLab(탐지→위치→원인→완화, 완화 성공을 서비스 상태로 판정, MIT) https://github.com/microsoft/AIOpsLab · ITBench(SRE·CISO·FinOps, MTTR, Apache-2.0) https://github.com/IBM/ITBench · Online Boutique https://github.com/GoogleCloudPlatform/microservices-demo · Chaos Mesh https://github.com/chaos-mesh/chaos-mesh
- AIoT 재구성: Advantech DeviceOn(원격 모니터링·재부팅·OTA·이벤트 로그·REST API) https://www.advantech.com/en-us/products/10836edb-57da-4e58-979a-658b2ec60079/deviceon-iservice/mod_89c9cf74-371c-48a7-8943-42bbac4485b6 · https://docs.deviceon.advantech.com/
- 유용성: RCACopilot(사고 653건, OCE 수동 라벨, 정확도 0.766) https://arxiv.org/abs/2305.15778 · Meta(5,000건 학습, 42%) https://engineering.fb.com/2024/06/24/data-infrastructure/leveraging-ai-for-efficient-incident-response/ · Alibaba RCAgent https://arxiv.org/abs/2310.16340 · AIOpsLab 완화 성공률 27~55%, ITBench SRE 진단 GPT-4o 13.81%
- 위험: 실제 운영자 검증 사건+조치+결과 정적 공개 데이터 없음(팀이 주입·라벨링) / k8s 운영 부담 / 재구성 없이는 AIoT 인정 어려움

## 후보 3 · 보안 관제 알림 트리아지·대응

- 데이터: Microsoft GUIDE — 증거 1,300만·알림 160만·사고 100만(2주), 조직 6.1천, ATT&CK 기법 441개, IncidentGrade=분석가 TP/BP/FP 판정, ActionGrouped/ActionGranular는 약 2.6만 알림(계정 격리 67%·기기 격리 23%·VM 중지 <1%), 결과 필드 없음, CDLA-2.0 — https://arxiv.org/abs/2407.09017 · https://www.kaggle.com/datasets/Microsoft/microsoft-security-incident-prediction
- 랩 재생: AIT Alert Data Set(알림 260만, Wazuh·Suricata·AMiner, 공격 시나리오 8개) https://github.com/ait-aecid/alert-data-set · https://zenodo.org/record/8263181
- Skill: RE&CT(대응 기법 YAML, Apache-2.0) https://github.com/atc-project/atc-react · CISA 플레이북 https://www.cisa.gov/resources-tools/resources/federal-government-cybersecurity-incident-and-vulnerability-response-playbooks · Sigma https://github.com/SigmaHQ/sigma · XSOAR content https://github.com/demisto/content · Shuffle https://github.com/Shuffle/Shuffle · MITRE ATT&CK https://attack.mitre.org/
- 행동: Wazuh active response(firewall-drop, disable-account 등, stateful 자동 복원) https://documentation.wazuh.com/current/user-manual/capabilities/active-response/index.html
- OT 각도: HAI(국내 ICS, CC BY-SA 4.0) https://github.com/icsdataset/hai · SWaT/WADI https://itrust.sutd.edu.sg/itrust-labs_datasets/dataset_info/ · Advantech AI EdgeLabs 엣지 보안 https://www.advantech.com/en-us/resources/industry-focus/20fe0948-3792-4b84-bf2f-efb3c90b458f
- 유용성: IDC/FireEye 2021 알림 45% 오탐 https://www.businesswire.com/news/home/20210216005436/en · Vectra 2023 하루 4,484건·83% 오탐 응답 https://www.globenewswire.com/news-release/2023/07/19/2707002/0/en/Research-Reveals-Significant-Disconnect-Between-Security-Operations-Teams-and-the-Effectiveness-of-Threat-Detection-Tools-in-Preventing-Cyber-Attacks.html
- 위험: 조치 후 결과 층 전부 합성 / 보안 도메인 지식 필요 / AIoT 연결 가장 약함

## 후보 4 · 풍력 터빈 O&M (보조)

- CARE: 풍력단지 3곳 터빈 36기, 데이터셋 95개, 운영사 피드백·서비스 리포트·고장 로그북 기반 이상 라벨, CC BY-SA 4.0 (v6 권장) https://zenodo.org/records/14006163 · https://arxiv.org/abs/2404.10320
- Kelmarsh(6기, 2016~2024) https://zenodo.org/records/16807551 · Penmanshiel(14기) https://zenodo.org/records/8253010 — 10분 SCADA + 이벤트·알람 로그, CC BY 4.0, 라벨 없음
- EDP 미러(고장 로그 28행) https://data.mendeley.com/datasets/zjxjnjp3xs/1
- 유용성: EWEA O&M = LCOE 20~25% https://www.wind-energy-the-facts.org/operation-and-maintenance-costs-of-wind-generated-power.html · NREL 2024 OpEx 육상 $43/kW/yr·해상 $135 https://docs.nlr.gov/docs/fy25osti/91775.pdf · Qiu 2012 알람 과부하 https://dro.dur.ac.uk/11026/ · GE 특허(수동 리셋 관행) https://patents.google.com/patent/US9926913B2/en
- Advantech 풍력 사례 https://www.advantech.com/en-us/resources/case-study/ai-predict-maintenance-for-wind-turbine-monitoring
- 한계: 조치·결과·실행 환경 전부 없음

## 후보 5 · 승강기 고장 대응 (국내 실데이터, 건물 설비와 결합용)

- 한국승강기안전공단 (신)승강기사고및고장이력 조회 API — 제원·발생일자·사고내용 및 응급조치, 자동승인, 무료 https://www.data.go.kr/data/15151169/openapi.do
- 사고및고장승강기이력 조회 API — 고장/사고 구분·사고유형·원인·결과 https://www.data.go.kr/data/15151196/openapi.do
- 행안부 승강기 중대한 고장 발생 내역(2008~2025.08, 111,628행) https://www.data.go.kr/data/15048080/fileData.do
- AI-Hub 기계시설물 고장 예지 센서(지하철 역사 전동기 41대, 233만 건, 내국인 승인) https://www.aihub.or.kr/aihubdata/data/view.do?currMenu=115&topMenu=100&aihubDataSe=realm&dataSetSn=238
- 활용: HVAC가 센서→감지→조치→KPI 루프를 맡고, 승강기 기록은 실제 대응 텍스트에서 Skill을 뽑는 Experience-to-Skill 시연에 사용. 한계: 승강기 센서 데이터 없음.

## 제외한 데이터와 0917 발표 정정

- CICIDS2017·UNSW-NB15: "분석가 판정 기준이 함께 정리돼 있음"은 사실이 아님 — 테스트베드에서 IP·시각으로 자동 부여한 공격 라벨. CICIDS2017은 라벨 오류로 20% 이상 재라벨 필요(Engelen et al. 2021 https://intrusion-detection.distrinet-research.be/WTMC2021/Resources/wtmc2021_Engelen_Troubleshooting.pdf , Lanvin et al. 2022 https://link.springer.com/chapter/10.1007/978-3-031-31108-6_2). 보안 후보 근거는 GUIDE로 교체.
- Loghub HDFS·BGL: "운영자가 라벨링한 로그 이상"이 아니라 HDFS는 수작업 규칙 기반 블록 라벨, BGL은 시스템 alert 태그. 조치 기록 없음. https://github.com/logpai/loghub
- MetroPT-3: 검증된 고장 3~4건, 단일 자산 https://archive.ics.uci.edu/dataset/791/metropt+3+dataset
- Microsoft Azure PdM 샘플: 튜토리얼용 시뮬레이션(스키마 참고만) https://gallery.azure.ai/Experiment/Predictive-Maintenance-Modelling-Guide-Data-Sets-1
- AI-Hub 설비 데이터: 내국인 한정 승인, 조치 기록 없음 / 한국지역난방공사 고장코드 28행 https://www.data.go.kr/data/15151489/fileData.do / Mortar 접근 제한 https://mortardata.org/
