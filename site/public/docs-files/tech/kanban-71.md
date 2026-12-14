# S.E.R.O 칸반 카드 본문 — 71개

최신화: 2026-10-23. 출처: https://github.com/orgs/team-sero/projects/4

B-0을 포함한 전체 카드 내용을 담고 있습니다. 실시간 진행 상태·Assignees는 GitHub에서 관리합니다.

전체 목표·MVP·공통 규약·미합의 항목은 docs/PROJECT_SPEC.md, 카드별 명세는 docs/cards/입니다. 이 문서와 카드별 파일은 같은 스냅샷으로 함께 갱신합니다.

| 영역 | 카드 수 |
|---|---:|
| A | 8 |
| B | 13 |
| C | 10 |
| D | 9 |
| E | 13 |
| F | 8 |
| G | 10 |
| 합계 | 71 |

# A-1. 주문 서비스 구현

## 기능·작업 내용

- FastAPI로 `order-api` 구현 (주문 생성, 주문 조회, liveness/readiness 헬스체크)
- 주문 생성 시 `payment-mock`에 결제 요청 후 Postgres에 저장
- JSON 로그와 OTel 계측 적용 (형식은 B-1, B-2, B-5 기준)
- 시작 로그에 버전 출력
- 정상 버전 v1 이미지 빌드

## 완료 기준

- 테스트 요청으로 주문 생성 → 조회까지 정상 응답
- 결제 실패 시 오류 응답과 오류 로그 기록
- 헬스체크로 준비 상태 판별
- v1 이미지가 클러스터에서 정상 응답

## 담당

김재걸

진행 메모: 토욜까지 재걸 진행

진행 메모(10/15): 7단계 중 1~3단계(뼈대, 주문과 DB, 결제)와 7단계 Dockerfile까지 완료 (`5fa8eff`, 태그는 dev). 4단계 요청 로그, 5단계 OTel, 6단계 메모리 구조가 남아 In progress로 되돌림. v1(1.4.2) 태그는 v1이 완성되면 붙임

---

# A-2. Kubernetes 테스트 환경 구축

## 기능·작업 내용

- 네이버 클라우드 서버에 k3s 단일 노드 구성
- 네임스페이스 분리
  - `baemin`: 주문 서비스
  - `pg-external`: 외부 결제사
  - `observability`: 관측
- 매니페스트 작성: 자원 requests/limits, 헬스체크, 롤링 업데이트, Postgres 볼륨, 외부 접속용 Ingress
- 매니페스트는 `team-sero/sero-testbed`(비공개)에서 관리
- 설치/삭제 명령과 실행 문서 작성 (`make` 대신 파이썬 러너로, 윈도우와 서버에서 같은 명령으로 실행)

## 완료 기준

- 빈 서버에서 문서와 명령만으로 재구축
- 모든 파드 Ready, 클러스터 밖에서 주문 API 호출 가능
- 재설치 후에도 같은 설정(이미지 버전, limit) 유지
- 관측 스택(B-0)까지 올린 상태에서 노드 자원 여유 확보

## 담당

김재걸

진행 메모(10/14): 재걸 PC의 로컬 k3d(k3s v1.36.5)에 Postgres, order-api 2개, payment-mock을 올리고 Ingress로 주문까지 확인 (sero-testbed `bbfaf71`)

진행 메모(10/15): 결제사 오류 502와 결제 시간 초과 504도 재걸 PC에서 확인. 관측 최소 구성(B-0)을 올린 상태에서 관측 스택은 평시 메모리 약 530Mi, CPU 약 50m (sero-testbed `6fb7a91`). 8주차에 같은 매니페스트로 NCP 서버에 올림

진행 메모(10/18): 부하와 알럿 시험 도구 추가. k6 스크립트(A-3), `observability`의 임시 웹훅 수신기, order-api 알럿 규칙 2개(B-6) (sero-testbed `479673f`). 재걸 PC에서 CPU 알럿과 재시작 알럿을 띄워 웹훅까지 확인

---

# A-3. 주문 부하 생성

## 기능·작업 내용

- k6로 주문 생성/조회 비율(예: 7:3)과 초당 요청 수를 지정하는 스크립트 작성
- 평시와 피크 부하를 프로세스로 나눔
  - 평시: 계속 켜 둠
  - 피크: 추가분만 걸고 러너가 켜고 끔
  - 조사 중에는 피크를 유지하고, 조치를 반영할 때 피크를 내렸다가 반영 뒤 같은 피크를 다시 걸어 검증
- 클러스터 밖에서 실행
- 실행별 요청 수, 오류율, 지연 결과 저장

## 완료 기준

- 같은 프로파일을 반복하면 목표 요청량 재현 (허용 오차 명시)
- 실행마다 프로파일, 시각, 결과 기록
- 에이전트 접근 범위(`baemin`) 안에 부하 도구 리소스 없음

## 담당

김재걸

진행 메모(10/18): k6 스크립트 초안 `k6/orders.js` 작성 (sero-testbed `479673f`). 생성과 조회를 constant-arrival-rate 시나리오 두 개로 나눠 초당 건수를 지정(기본 생성 10, 조회 4건/초), 사용자 분산, 앱 같은 User-Agent, 요청 제한 3초. 재걸 PC에서 클러스터 밖(윈도우)으로 돌리고 k6 지표는 Mimir에 넣지 않음. 평시, 피크(생성 50, 조회 21건/초), 포화점을 재 보니 피크에도 order-api CPU는 파드당 0.11코어, 조회는 두 파드가 초당 약 2000건에서 CPU limit(1코어)에 붙음. 평시와 피크 프로세스 분리, 실행별 결과 저장, 반복 재현 확인은 남음

---

# A-4. [Alert 1] 메모리 부족 종료·재시작 재현

## 기능·작업 내용

- 같은 반복 재시작을 원인 두 개로 재현
  - 원인 A (피크 용량 부족)
    - 처리 중 주문 수에 비례해 메모리를 쓰도록 구현
    - v1 + 빠듯한 메모리 limit + 점심 피크로 limit 초과
    - limit은 시나리오 시작 때 바꾸지 않음. 기본 limit을 평시는 버티고 피크는 못 버티는 값으로 둠
  - 원인 B (배포 결함)
    - 주문 캐시 만료가 빠진 v2 배포 (태그는 평범한 버전명)
    - 평시 부하에서도 메모리 계속 증가
- 두 경우 모두 OOMKilled → 반복 재시작(CrashLoopBackOff)
- 시나리오별 초기화: 부하 중지, `baemin` 네임스페이스 재생성
- 다음 실행 순서: v1 배포 → 평시 부하로 안정 구간 → 주입 (원인 B는 안정 구간 뒤 v2 배포)

## 완료 기준

- 두 원인 모두 정한 시간(예: 10분) 안에 종료 사유 OOMKilled와 반복 재시작 확인
- 원인 A는 메모리가 요청량을 따라 변하고, 원인 B는 부하와 무관하게 늘어나는 차이가 지표로 구분됨
- 시나리오별 3회 반복 시 같은 결과
- 초기화 후 정상 상태 복귀 (전 파드 Ready, 재시작 증가 없음)

## 담당

김재걸

---

# A-5. [Alert 2] CPU·메모리 사용량 증가 재현

## 기능·작업 내용

- 재시작 없이 자원 사용률이 임계치를 넘는 상황 재현
- 원인 예: 피크 부하로 CPU limit 근접(스로틀링, 지연 증가), 비효율 코드가 들어간 버전 배포
- 사용률, 지연, 오류 변화 관측
- 초기화 절차 정리

## 완료 기준

- CPU 또는 메모리 사용률이 limit 대비 임계치(예: 90%)를 정한 시간 이상 초과
- 지연 증가 등 서비스 영향 확인
- 재시작이 없어 Alert 1과 구분됨
- 초기화 후 정상 복귀

## 담당

김재걸

---

# A-6. [Alert 3] 주문 요청 5xx 오류 재현

## 기능·작업 내용

- 서버 오류 비율 증가 재현
- 원인 예: 외부 결제사(`payment-mock`) 장애로 결제 호출 실패, 주문 서비스 버그가 들어간 버전 배포
- 오류 비율 조절
- 외부 결제사 설정은 에이전트 접근 범위 밖에 둠

## 완료 기준

- 오류 비율을 지정 수준(예: 5%, 20%)으로 재현
- 원인별로 로그와 트레이스에서 오류 지점이 다르게 보임
- 초기화 후 오류율 정상 복귀

## 담당

김재걸

---

# A-7. [Alert 4] 배포 실패 재현

## 기능·작업 내용

- 배포가 정한 시간 안에 끝나지 않는 상황 재현
- 원인 예: 존재하지 않는 이미지 태그(이미지 풀 실패), 잘못된 설정으로 시작 실패 또는 readiness 실패
- 배포 진행 제한 시간(`progressDeadlineSeconds`) 설정
- 실패 중 기존 버전 유지 여부 확인

## 완료 기준

- 유형별로 실패 상태와 원인(이벤트, 종료 사유) 확인
- 실패 중에도 기존 버전이 서비스를 유지하는지 확인
- 이전 버전 복원 후 정상 배포 상태 복귀

## 담당

김재걸

---

# A-8. 장애 시나리오·초기화 관리

## 기능·작업 내용

- 시나리오별 명세 파일 작성: 시나리오 ID, 대상 알럿, 주입 절차, 기대 증상, 복구 기준, 검증용 부하, 초기화 절차
- 주입과 초기화를 명령 하나로 실행 (`make` 대신 파이썬 러너로, 윈도우와 서버에서 같은 명령으로 실행)
- 정답(주입 원인, 정답 조치)은 G-9 평가 저장소로 분리
- 시나리오 목록 문서화

## 완료 기준

- 다른 팀원이 문서만 보고 같은 조건으로 재현
- 초기화 후 기준 상태로 복귀 (v1, 기본 limit, 부하 없음, 알럿 해제)
- 시나리오 명세에 정답이 들어 있지 않음

## 담당

김재걸

---

# B-0. LGTM 관측 스택 구축

## 기능·작업 내용

- `observability`에 Grafana, Mimir(모놀리식), Loki(단일 바이너리), Tempo(모놀리식)를 로컬 디스크 저장으로 설치
- Alloy, kube-state-metrics, node-exporter는 Grafana k8s-monitoring Helm 차트로 구성
- Grafana 데이터 소스 설정을 파일로 관리
- 보관 기간(예: 7일)과 자원 limit 설정

## 완료 기준

- 전 구성 요소 Ready, Grafana에서 세 데이터 소스 조회
- 설정 파일만으로 재설치
- 재시작 후에도 데이터 유지
- 장애 시나리오 중에도 관측 스택은 정상 동작

## 담당

김재걸

진행 메모(10/15): 로컬 k3d에 Mimir 3.2.1(모놀리식, 볼륨 2Gi, 7일 보관), Grafana 13.2.3(데이터 소스와 대시보드는 파일로, DB는 볼륨), k8s-monitoring 4.5.3(Alloy, kube-state-metrics, node-exporter, 수집 주기 15초)을 올림 (sero-testbed `6fb7a91`). 파드 6개 Ready, 수집 대상 모두 up, `pg-external`과 `chaos-mesh` 지표는 수집에서 뺌. 평시 자원은 메모리 약 530Mi, CPU 약 50m. Loki, Tempo는 8주차 서버에서 더하고, 세 데이터 소스 조회는 그때 확인

진행 메모(10/18): Grafana Alerting에 order-api 규칙 2개와 웹훅 연락처 sero-webhook을 넣고 웹훅 전달까지 확인 (sero-testbed `479673f`). 연락처는 Grafana 화면에서 만들어 Grafana DB에만 있고 저장소에 파일은 없음

---

# B-1. 서비스 로그 수집

## 기능·작업 내용

- JSON 로그 형식 정의: 시각, 레벨, 서비스, 버전, 파드, 메시지, trace_id, order_id, 경로, 상태 코드, 처리 시간, 시작/종료 이벤트
- Alloy로 `baemin` 파드 로그 수집 → Loki 저장
- 라벨은 네임스페이스, 앱, 컨테이너, 레벨만 두고 파드, order_id, trace_id는 본문에
- 대표 LogQL 질의 정리 (서비스별 오류 로그, 시간대별 오류 건수)

## 완료 기준

- 서비스와 시간 범위로 로그 조회
- 오류 로그만 걸러 건수 집계
- 재시작 직전 로그와 재시작 후 시작 로그를 버전과 함께 확인
- 로그의 trace_id로 해당 트레이스로 이동 (후속 범위)

## 담당

김재걸

---

# B-2. 서비스·자원 메트릭 수집

## 기능·작업 내용

- 앱 지표를 OTel로 노출: 요청 수, 오류, 지연, 주문 생성 수, 처리 중 주문 수
- 컨테이너 CPU/메모리(cAdvisor), 재시작 횟수, 종료 사유, 자원 limit(kube-state-metrics)을 Alloy로 수집 → Mimir 저장
- 수집 주기 15초: k8s-monitoring 스크레이프와 OTel 메트릭 내보내기 모두 기본 60초에서 낮춤
- 지표 목록 문서화 (이름, 의미, 출처, 라벨)
- 운영 대시보드 구성: 요청량, 오류율, 지연, 메모리 사용량 대비 limit, 재시작

## 완료 기준

- 지표 목록의 모든 항목 조회
- 대시보드에서 정상 구간과 장애 구간(A-4) 비교
- 메모리를 limit 대비 비율로 확인
- 경로 라벨이 원본 URL이 아니라 템플릿(`/orders/{id}`)으로 저장

## 담당

김재걸

진행 메모(10/15): 컨테이너 CPU와 메모리, 재시작 횟수, 종료 사유, 자원 limit을 15초 주기로 Mimir에 수집 중 (B-0). order-api 대시보드를 만듦: 메모리 사용률(limit 대비), 메모리 사용량, 재시작, 마지막 종료 사유, CPU, 노드 메모리 (sero-testbed `6fb7a91`). Alert 1 근거로 container_oom_events_total도 수집. 앱 지표(OTel)와 요청량, 오류율, 지연 패널은 order-api 5단계 OTel(8주차) 뒤

---

# B-3. Kubernetes 상태·이벤트 조회

## 기능·작업 내용

- 파드와 배포 상태를 kube-state-metrics로 지표화: 단계, 대기/종료 사유, 재시작 횟수, 가용 레플리카, 배포 조건
- K8s 이벤트(BackOff, Killing, Unhealthy, FailedScheduling 등)를 Alloy로 Loki에 저장
- 대상 자원 기준 상태/이벤트 조회 질의 정리

## 완료 기준

- 대상 파드의 마지막 종료 사유(OOMKilled)와 재시작 횟수 확인
- 장애 구간의 관련 이벤트를 시간순 조회
- K8s 기본 보관 시간(1시간)이 지난 장애의 이벤트도 조회

## 담당

김재걸

진행 메모(10/15): kube-state-metrics v2.20.0을 k8s-monitoring으로 올려 재시작 횟수와 마지막 종료 사유를 대시보드에서 확인 (sero-testbed `6fb7a91`). K8s 이벤트를 Loki에 저장하는 건 8주차 서버에서

---

# B-4. 배포·설정 이력 조회

## 기능·작업 내용

- 배포 스크립트가 배포마다 Grafana 어노테이션 기록 (서비스, 버전, 변경 요약, 시각)
- Deployment revision 이력(이미지, 변경 사유) 보존
- 설정(ConfigMap) 변경도 revision이 남도록 파드 템플릿에 설정 해시 반영
  - ConfigMap은 이름에 해시를 붙여 버전별로 보관 (덮어쓰면 롤백해도 설정 내용이 돌아오지 않음)
- 장애 시작 시각 기준 직전 변경 조회 질의 정리

## 완료 기준

- 장애 직전 배포/설정 변경을 시각과 함께 조회
- 어노테이션과 revision 이력이 일치
- 롤백 대상(직전 정상 revision) 식별
- 변경 요약이 실제 배포처럼 쓰여 장애 주입 사실을 드러내지 않음

## 담당

김재걸

---

# B-5. 트레이스 수집·조회

## 기능·작업 내용

- OTel 자동 계측(FastAPI, DB, 외부 HTTP 호출) → Alloy(OTLP) → Tempo 저장
- 시연 환경은 전체 샘플링
- Tempo metrics-generator로 서비스 그래프와 span 지표 생성 (Mimir 저장)
- trace_id 기반으로 트레이스와 로그 연결

## 완료 기준

- 주문 요청 하나의 경로(주문 API → DB → 결제)를 트레이스로 조회
- 실패하거나 느린 요청을 TraceQL로 검색
- 트레이스에서 관련 로그로 이동

## 담당

김재걸

---

# B-6. [Alert 1] Pod 반복 재시작 알럿 구현

## 기능·작업 내용

- Grafana-managed 알럿 규칙으로 구현 (Mimir 질의, 규칙은 파일로 관리)
- 조건 예: 5~10분간 컨테이너 재시작 2회 이상, 1분 지속 (A-4 재시작 주기에 맞춰 조정)
- 원인이 아닌 증상 기준으로 정의
- 라벨(알럿 유형, 서비스, 심각도)과 어노테이션(요약, 대상, Runbook URL(C-1), 대시보드 링크) 정의
- 웹훅으로 S.E.R.O에 전달 (해제 알림 포함)
  - B-10이 준비되기 전에는 임시 웹훅 수신기로 확인
- 같은 서비스의 파드별 알럿은 하나로 묶음

## 완료 기준

- 원인 A, B 모두 첫 재시작 후 정한 시간 안에 알럿 발생
- 전달 내용에 대상(네임스페이스, 파드, 컨테이너), 발생 시각, Runbook URL, fingerprint 포함
- 복구 후 해제 알림 전달
- 정상 운영 30분 동안 오탐 없음

## 담당

김재걸

진행 메모(10/18): 규칙 초안 2개를 파일로 만들어 provisioning API로 넣음 (sero-testbed `479673f`). 재시작 OrderApiPodRestarting(10분 동안 재시작 2회 이상, 1분 지속)과 MVP 시나리오용 CPU OrderApiCpuHigh(limit 대비 80% 초과, 1분 지속)이고, 둘 다 파드마다 알럿. 웹훅 연락처 sero-webhook과 임시 수신기(alert-receiver)로 재걸 PC에서 firing과 resolved 웹훅을 받음. 전달 내용에 namespace, pod, container, startsAt, fingerprint는 있고 Runbook URL은 아직 없음. 같은 규칙의 파드별 알럿은 한 웹훅으로 묶여 옴(묶음 기준은 기본값인 폴더와 알럿 이름). 라벨(알럿 유형, 서비스, 심각도)과 Runbook URL(C-1)은 8주차에 더함

---

# B-7. [Alert 2] CPU·메모리 임계치 알럿 구현

## 기능·작업 내용

- 사용률을 limit 대비 비율로 계산 (메모리 working set, CPU 사용량)
- 조건 예: 90% 이상 5분 지속
- 어노테이션에 Runbook URL(C-2)
- Alert 1 시나리오에서 함께 뜰 때의 묶음 기준을 B-10과 맞춤

## 완료 기준

- 사용률 기준과 지속 시간 문서화
- A-5에서 발생, 정상 피크에서는 미발생
- 해제 확인
- Alert 1과 동시에 뜨면 한 사건으로 묶임

## 담당

김재걸

---

# B-8. [Alert 3] 5xx 오류율 알럿 구현

## 기능·작업 내용

- 5분 구간 5xx 비율 계산 (5xx 요청 수 ÷ 전체 요청 수)
- 최소 요청량 조건(예: 초당 1건 이상)으로 저트래픽 오탐 방지
- 조건 예: 5% 초과 2분 지속
- 어노테이션에 Runbook URL(C-3)

## 완료 기준

- 계산 구간과 최소 요청 조건 문서화
- A-6에서 발생, 저트래픽 단발 오류에는 미발생
- 해제 확인

## 담당

김재걸

---

# B-9. [Alert 4] 배포 실패 알럿 구현

## 기능·작업 내용

- Deployment 진행 실패(Progressing=False, 기한 초과) 감지
- 가용 레플리카 부족이 진행 제한 시간 넘게 이어지는 경우도 감지
- 어노테이션에 Runbook URL(C-4)

## 완료 기준

- A-7 유형별로 알럿 발생
- 정상 롤링 업데이트 중에는 미발생
- 복원 후 해제

## 담당

김재걸

---

# B-10. 알럿 수신·사건 관리

## 기능·작업 내용

- 웹훅으로 알럿 발생·해제 수신
- 대상·시각·종류를 정리하고 사건 ID 생성
- 반복 알럿 연결 및 사건 진행 상태 관리

## 완료 기준

- 알럿 수신 시 사건 생성
- 반복 수신 시 중복 생성 방지
- 알럿 해제와 실제 복구 여부 구분

## 담당

김성언

---

# B-11. 운영자 조사 요청 접수

## 기능·작업 내용

- 화면·API에서 대상·증상·조사 시간 입력
- 입력값과 허용 대상 확인
- 사건 생성 후 스킬 선택·조사 모듈에 전달

## 완료 기준

- 유효한 요청으로 조사 시작
- 잘못된 입력은 사유와 함께 안내
- 스킬 없음과 조사 시작 실패 구분

## 담당

김성언

---

# B-12. 사건별 데이터 저장

## 기능·작업 내용

- 조사·근거·조치안·승인·복구 기록 저장
- Agent·Tool 결과를 사건 ID로 연결
- 개선·평가에 필요한 기록 조회 기능 제공

## 완료 기준

- 한 사건의 전체 대응 기록 조회
- 판단 결과와 근거 연결 확인
- 평가 정답은 대응 기록과 분리

## 담당

김성언

---

# C-1. [Alert 1] Pod 재시작 대응 런북 작성

## 목적
반복 재시작 원인에 맞는 대응 절차를 정리한다.

## 기능 내용
종료 사유·exit code·재시작 시점과 최근 배포·sync 이력·종료 직전 메모리 추세·요청량·프로브 설정·의존 서비스 상태를 확인하고, 원인별 조사·조치(GitOps PR 템플릿)·전달 기준과 불변식 기반 복구 확인을 제시한다. kube-prometheus 공식 런북(KubePodCrashLooping 등)을 시드로 쓴다. 테스트베드 MVP 에서는 규격 v1 지표(재시작 수·종료 사유·메모리·CPU·배포 어노테이션·로그)로 판단하고, 조회할 수 없는 신호는 미확인으로 둔다.

## 작업
- [x] 시드 정리: KubePodCrashLooping·KubeContainerWaiting·KubePodNotReady, 출처 표기
- [x] 확인 순서 작성: 종료 사유·exit code → 재시작 시점과 최근 배포·sync 이력 비교 → 종료 직전 메모리 추세 → 요청량 → 프로브 설정 → 의존 서비스 상태
- [x] 원인별 분기 정의 (분기마다 판단 근거 신호 명시)
  - OOMKilled + 사용량 점진 상승(누수 의심) → 상향 대신 개발자 전달
  - OOMKilled + 요청 급증 → 스케일 아웃 PR (조치량은 부하 비례, 아래 [P2])
  - limit이 평상시 사용량보다 낮음 → 리소스 PR
  - 배포 직후 오류 종료 → 롤백 PR
  - 프로브 실패 → 프로브 설정 PR
  - 의존성 대기 → 해당 서비스 런북으로 위임
- [x] 복구 확인: 보호 불변식이 정한 시간 동안 OK 유지 (명령 성공만으로 복구 판정하지 않음)
- [x] 재현 사례로 검토: A-8 시나리오 2개 이상 실행, 메모리 부족과 다른 원인이 서로 다른 분기로 가는지 표로 정리
**변경안 v2 (2026-10-16)**
- [x] [P0] 분기 "짧은 재시작 후 자연 회복": 종료 사유 Error(OOMKilled 아님)·메모리 limit 대비 여유·직전 배포 없음·알럿 뒤 추가 재시작 없음 → 조치 없음(closure no_action), 사건 구성원이 모두 resolved 되면 종결, 재발하면 escalate
- [x] [P0] 확인 순서를 테스트베드 v1 지표로: 10분 재시작 수 → 마지막 종료 사유 → 메모리 사용률(limit 대비) → CPU 사용률 → 배포 어노테이션 → 로그(error_type). exit code·liveness 실패·waiting reason 은 unknown, 조회 불가 신호만으로 분기를 고르지 않음
- [x] [P0] 알럿 `OrderApiPodRestarting` 은 어휘집 별칭으로 `SeroPodRestartLoop` 에 연결 (F-083)
- [x] [P2] "OOMKilled + 요청 급증" 조치량: 레플리카 = ceil(현재 replicas × 부하 비율 × 여유율), v1 부하 비율 = max(CPU, 메모리 사용률) ÷ 목표 사용률, 쿼터·상한(E-2) 초과 시 escalate — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 분기 "새 리비전이 없는 ConfigMap·Secret 참조(CreateContainerConfigError)" → 롤백 PR 또는 설정 담당 전달 (테스트베드는 waiting_reason 수집 확인 후) — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] SKILL.md 섹션: Service Ownership(서비스별 소유자·온콜·에스컬레이션), 알려진 장애 패턴 — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- A-8. 장애 시나리오·초기화 관리
- B-3. Kubernetes 상태·이벤트 조회
- C-6. 런북·스킬 형식 정의
- 테스트베드 규격 v1 (김재걸 「에이전트 인터페이스」·「MVP 시나리오」, sero-testbed 6fb7a91) — [P0]

## 완료 기준
- [x] 메모리 부족과 다른 종료 원인을 구분한다.
- [x] 메모리 상향을 무조건 권하지 않고 근거별 조치를 안내한다.
- [x] [P0] MVP 짧은 재시작에서 조치 없이 확인만 하고, 모든 구성원이 resolved 된 뒤 종결한다(5회 반복, 오답 조치 0건).
- [x] [P2] 부하 배수 ×2~×10 에서 조치량이 부하에 비례하거나, 상한을 넘으면 사람에게 넘긴다. — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Markdown(YAML frontmatter), Git, kube-prometheus 런북, Kubernetes 운영 자료

## 결과물
재시작 대응 런북, 재현 사례 검토표

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `C-1-pod-restart-runbook`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 15건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `catalog/runbooks/rb.pod-restart.md`·`catalog/skills/sk.pod-restart/`, 재현표 `docs/reviews/C-1-replay.md`, `test_c1_testbed.py`, MVP 짧은 재시작 가짜 5/5 + 실제 테스트베드 실측
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# C-2. [Alert 2] 자원 사용량 대응 런북 작성

## 목적
높은 자원 사용량의 원인과 영향을 조사한다.

## 기능 내용
CPU·메모리·스로틀링과 요청량, 지연·오류율을 같은 시간 축으로 확인해 요청 증가·앱 동작(누수·캐시)·설정 한계·영향 없음(노이즈)을 구분한다. OTel Demo 메모리 누수 시나리오(recommendation cache)와 kube-prometheus 자원 런북을 시드로 쓴다. 테스트베드 Alert 2(`OrderApiCpuHigh`, limit 대비 CPU 사용률)는 v1 에 영향 지표(요청량·지연·오류율)가 없으므로, 영향 미확인을 '영향 없음(노이즈)'으로 읽지 않는다.

## 작업
- [x] 시드 정리: OTel Demo recommendation cache 시나리오 + CPUThrottlingHigh·KubeHpaMaxedOut·Memory/CPU Overcommit
- [x] 조사 항목 작성: 자원과 요청량, 지연·오류율을 같은 시간 축으로 확인
- [x] 원인·영향별 분기 정의
  - 요청 증가에 비례 / 요청과 무관한 증가(누수·캐시) / 설정 한계(limit·HPA max) / 서비스 영향 없음(노이즈 알럿 → 알럿 튜닝 제안, 영향 지표가 unknown 이면 금지)
- [x] Jaeger 기준 시나리오를 Tempo(TraceQL)·Prometheus 쿼리 예시로 옮김 (B-2 메트릭 이름 확정 후) _(TraceQL 로 옮김 — B-2 메트릭 이름 확정 시 재확인)_
- [x] 복구·전달 기준 작성: 조치 제안, 담당자 전달 기준, 불변식 기반 복구 확인
**변경안 v2 (2026-10-16)**
- [x] [P0] 정규 알럿 `SeroContainerCpuHigh`(resource-usage) 추가, 별칭 `OrderApiCpuHigh` (F-083)
- [x] [P0] 분기 "CPU 사용률 높음 → 용량 부족": 여러 파드가 같은 시간대에 limit 근처·재시작 없음·메모리 변화 없음·직전 배포 없음 → 레플리카 증가(상한 4) 또는 CPU limit 상향 제안, 이미 해제됐으면 확인 후 용량 검토로 기록
- [x] [P0] 노이즈 분기: 영향 지표가 unknown 이면 노이즈 금지. 스로틀링 비율은 보조 근거(낮아도 용량 부족을 배제하지 않음)
- [x] [P2] 노이즈 근거 신호에 `hpa_maxed == false`, HPA max 분기 레플리카를 C-1 과 같은 부하 비례 식으로 — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] limit 상향 조치 인자: limit 과 request 를 함께 제시(request ≤ limit), 계산식·근거 명시 — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- A-8. 장애 시나리오·초기화 관리
- B-2. 서비스·자원 메트릭 수집
- C-6. 런북·스킬 형식 정의
- 테스트베드 규격 v1 (김재걸 「에이전트 인터페이스」·「MVP 시나리오」, sero-testbed 6fb7a91) — [P0]

## 완료 기준
- [x] 자원 수치와 서비스 영향을 함께 확인한다.
- [x] 조치 제안과 담당자 전달 기준이 명시된다.
- [x] [P0] MVP CPU 과부하에서 용량 부족으로 판단하고 레플리카 증가 또는 CPU limit 상향을 제안한다(5회 반복, 롤백·재시작·메모리 limit 상향 0건, 파드가 어긋나게 넘어도 한 사건).
- [x] [P2] 용량 부족(HPA max)과 노이즈를 요청 배수 ×1.5~×6 에서 구분한다. — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Markdown(YAML frontmatter), Git, Prometheus·TraceQL 조회 예시, OTel Demo 시나리오

## 결과물
자원 사용량 대응 런북

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `C-2-resource-usage-runbook`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 14건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `rb.resource-usage.md`·`sk.resource-usage/`, `docs/reviews/C-2-replay.md`, `test_c2_testbed.py`, MVP CPU 과부하 가짜 5/5(+P1 변형) + 실측
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# C-3. [Alert 3] 5xx 대응 런북 작성

## 목적
서버 오류 증가의 원인별 대응을 정리한다.

## 기능 내용
오류율이 오른 서비스·엔드포인트와 시작 시점을 찾고, 배포·설정·feature flag 변경과 비교한 뒤 오류 트레이스 → trace_id로 로그 → 하위 의존 서비스 전파 순으로 조사해 대응을 구분한다. 권위 있는 공개 런북이 없어 "공개자료 기반 재구성"으로 작성한다.

## 작업
- [ ] 문서 상단에 "공개자료 기반 재구성"과 참고 출처 명시 (kube-prometheus 4절 템플릿 + OTel Demo 메트릭→트레이스 추적 방식) — 팀 동의 필요 — ⏳ _임시 결정 A4 — 검토 대기(`docs/devlog/v2-p2-review.md`)_
- [x] 오류 조사 순서 작성: 오류율 상승 서비스·엔드포인트(span metrics) → 시작 시점과 배포·설정·flag 변경 비교 → 오류 트레이스(status=error) → trace_id로 Loki 로그 → 하위 의존 서비스 전파 여부
- [x] 설정·배포 관련 분기 정의: 배포 직후(롤백 PR) / 설정·flag 변경(설정 PR) / 하위 의존 장애(해당 런북) / 원인 불명(전달)
- [x] 복구 기준 작성: 오류율·보호 불변식이 정한 시간 동안 정상 유지
- [x] OTel Demo 결제·광고 실패 flag로 재현 (flag 이름은 서비스 코드가 실제로 조회하는 키로 확인) _(시뮬레이터 재현(`docs/reviews/C-3-replay.md`, paymentFailure))_
**변경안 v2 (2026-10-16)**
- [x] [P2] 원인별 분기의 배타 가정 삭제: 지지 원인이 여럿이면 다중 원인으로 기록, 조치 순서 규칙(영향 범위 작은 것 먼저, 충돌 시 escalate) — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 복구 확인 확장: 호출 경로상 상·하위 서비스(KG 이웃) 오류율 + 발화 중 알럿 0건(사건 저장소 구성원 상태에서 계산, D-2) — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 확인 순서에 동시 발화 중인 다른 서비스 알럿 확인 추가(사건 묶기 근거) — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_
- [ ] [P3] 테스트베드 Alert 3 추가 후 재현 (A-8) — ⏳ _P2·P3 단계 — 미착수_

## 선행 작업
- A-8. 장애 시나리오·초기화 관리
- B-1. 서비스 로그 수집
- B-5. 트레이스 수집·조회 (Tempo↔Loki trace_id 연결)
- C-6. 런북·스킬 형식 정의

## 완료 기준
- [x] 오류 응답과 관련 근거를 연결한다.
- [x] 원인별 조치·추가 조사·전달 기준이 명시된다.
- [x] [P2] flag + 하위 서비스 장애 동시 주입 시 두 원인을 모두 보고하거나 escalate 하고, 잔여 장애가 있으면 recovered 로 종결하지 않는다. — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Markdown(YAML frontmatter), Git, PromQL·TraceQL·LogQL 조회 예시

## 결과물
5xx 대응 런북

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `C-3-http-5xx-runbook`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 10건 · 남음 2건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `rb.http-5xx.md`·`sk.http-5xx/`, `docs/reviews/C-3-replay.md`(분기 3개 일치)
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# C-4. [Alert 4] 배포 실패 대응 런북 작성

## 목적
배포 실패의 원인과 복원 절차를 정리한다.

## 기능 내용
Deployment 조건·이벤트(이미지 pull, 스케줄링, 쿼터)·새 ReplicaSet 준비 상태·ArgoCD 앱 상태와 직전 리비전 diff를 확인하고, 수정 또는 정상 버전 복원(git revert PR·ArgoCD 이전 리비전)을 안내한다. kube-prometheus 공식 런북을 시드로 쓰되 조치는 GitOps 기준으로 다시 쓴다.

## 작업
- [x] 시드 정리: KubeDeploymentReplicasMismatch·KubeDeploymentGenerationMismatch·KubeContainerWaiting(ImagePullBackOff)
- [x] 실패 원인 확인 순서 작성: Deployment 조건(Progressing=False·ProgressDeadlineExceeded, ReplicaFailure) → 이벤트 → 새 ReplicaSet 파드 readiness → ArgoCD 앱 상태와 직전 리비전 diff
- [x] 복원 조건 정의: 새 리비전에서만 실패하고 이전 리비전이 정상이면 git revert PR 또는 ArgoCD 이전 리비전 / 쿼터·노드 부족 등 클러스터 원인은 복원하지 않고 전달
- [x] 복구 확인 항목 작성: 목표 replicas 가용 + 보호 불변식이 정한 시간 동안 유지
- [x] ArgoCD 롤백 공식 절차 확인 후 반영
**변경안 v2 (2026-10-16)**
- [x] [P2] 확인 순서에 코드 추적 추가(저장소 MCP): 직전 리비전 diff → 커밋·PR(작성자·리뷰·변경 파일) → 오류 로그·트레이스와 변경 파일 대조 — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 복원 조건: ArgoCD 이전 리비전 + git revert PR 을 함께 쓰는 이유(selfHeal 되돌림 방지)와 하나만 써도 되는 조건 분리 — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 출력: 결함 커밋·PR 링크(회고·재발방지 PR 입력) — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_
- [ ] [P3] 테스트베드: 배포 근거는 get_annotations(tags deploy)의 시각·버전, Alert 4 추가 후 재현 — ⏳ _[P3] 김재걸 테스트베드 확장 대기(검토 문서 2절 P3)_

## 선행 작업
- A-8. 장애 시나리오·초기화 관리
- B-3. Kubernetes 상태·이벤트 조회
- B-4. 배포·설정 이력 조회
- C-6. 런북·스킬 형식 정의

## 완료 기준
- [x] 배포 실패 근거를 확인할 절차가 있다.
- [x] 정상 버전 복원과 복구 확인 기준이 명시된다.
- [x] [P2] v2 배포 결함 사례에서 결함 커밋과 PR 을 근거로 제시한다. — _2026-10-23 구현 — 검토 문서 Phase 5(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Markdown(YAML frontmatter), Git, Kubernetes 운영 자료, ArgoCD

## 결과물
배포 실패 대응 런북

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `C-4-deploy-failure-runbook`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 11건 · 남음 1건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `rb.deploy-failure.md`(Argo CD 공식 문서 출처·롤백 절차), `docs/reviews/C-4-replay.md`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# C-5. 런북 등록·조회·수정

## 목적
운영자가 대응 문서를 관리한다.

## 기능 내용
런북 내용·적용 조건(alert·profile·service)·작성 근거를 등록하고 조회·수정한다. 원본은 Git에 두고 API는 그 위의 얇은 계층으로 둔다(저장소 결정 필요).

## 작업
- [x] 관리 API 구현: 등록, 조건 조회(alert·profile·service), 수정, 이력 조회
- [x] 적용 조건·문서 저장: 저장 방식 결정(Git 권장) 후 구현
- [x] 등록·수정 시 C-6 런북 스키마 검증, 수정 사유와 근거 필수
- [x] 수정 이력 확인: 이력 API에서 수정 전후 diff와 근거를 함께 반환
**변경안 v2 (2026-10-16)**
- [x] [P0] lint: frontmatter `alerts:` 는 어휘집 정규 이름만, 별칭 이름이면 경고 (F-083)
- [x] [P2] goldpath lint `severity=error` 가 있으면 등록·수정 거부 또는 status=draft + 차단 표시 (위험 명령 차단, 규칙 정의는 C-6) — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] frontmatter `owner` 를 서비스별 소유자 구조로 확장 — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 시험: 위험 명령(DROP·force push·리소스 삭제)을 조치로 적은 런북 등록 거부 — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- C-6. 런북·스킬 형식 정의

## 완료 기준
- [x] 조건에 맞는 런북을 조회한다.
- [x] 수정 전후 내용과 작성 근거를 확인한다.
- [x] [P2] 위험 명령을 조치로 적은 런북이 활성 상태로 등록되지 않는다. — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: FastAPI, Markdown, Git(권장) 또는 DB

## 결과물
런북 관리 API, 저장 구조

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `C-5-runbook-registry`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 11건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/runbooks/service.py`(사유·근거 필수, 이력 diff, `LINT_ALERT_ALIAS`), Git 저장소 백엔드, `test_runbooks.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# C-6. 런북·스킬 형식 정의

## 목적
대응 절차를 일관된 형식으로 표현한다.

## 기능 내용
사람이 쓰는 런북(마크다운 + YAML frontmatter)과 에이전트가 실행하는 스킬(Agent Skills 폴더 + skill.yaml 그래프)의 2층 형식을 정의한다. 스킬은 적용 조건·입력·불러올 지식(context)·노드(check·decide·act·verify·escalate·record)·엣지 조건식·조치·승인·복구 기준(불변식)·출력·한도·관계를 갖고, 모든 노드는 런북의 어느 절에서 왔는지 출처(from)를 단다. 테스트베드 경계 형식(MCP 도구 참조·PromQL 레시피·결과 정규화·오류 분류)과 에이전트가 읽는 SKILL.md 형식을 함께 정의한다.

## 작업
- [x] 런북 형식 정의: frontmatter(id, title, alerts, services, profile, invariants, owner, sources, last_validated)와 필수 절(의미/영향/확인 순서/원인별 분기/조치/승인·전달 기준/복구 확인/미확인 사항) JSON Schema
- [x] skill.yaml 형식 정의: schema_version, applies_when, inputs, context, limits, nodes(kind·tool·out·from·interpret·on_error·max_autonomy·policy), edges(when), verify(maintains·postconditions·stable_for), approval(bind), outputs, telemetry, relations, escalate
- [x] 예제 런북·스킬 작성: pod-restart 1쌍, 검증기 통과 확인
- [x] 필수 필드 검증 규칙 작성: 정의 안 된 노드 참조, 미사용 노드, from 누락, approval 없는 act 노드, verify 누락을 오류로 처리
- [x] 골드패스(런북 작성 규칙)를 lint 규칙으로 정리 (분기마다 근거 신호, 조치는 등록된 이름만, 복구 확인 필수, 출처 없는 절차는 "미확인", 값은 키로 참조)
- [x] Signal 어휘집 v0: 알럿·메트릭·로그 템플릿·서비스 ID 정규화 규칙
- [ ] 트레이스 속성(skill_id·skill_version·node_id)과 조치 이벤트 4종(요청·승인·실행·검증) 정의 (B-12와 합의) — ⏳ _임시 결정 A1 — 검토 대기(`docs/devlog/v2-p2-review.md`)_
- [ ] 진단 출력 스키마: 원인 후보·근거 링크·반대 근거·다중 원인·상태(confirmed·remediated·inferred·unresolved·refuted, F-078)·종결 유형 closure(remediated·no_action·escalated·budget_exceeded, 김성언 합의 필요) — ⏳ _임시 결정 A2 — 검토 대기(`docs/devlog/v2-p2-review.md`)_
- [x] 비신뢰 입력 감싸기 규칙과 승인 해시 필드 정의
- [ ] 김성언의 Skill 스키마 v1·도메인 프로파일 스키마 v0와 필드 경계 합의 — ⏳ _임시 결정 A3 — 검토 대기(`docs/devlog/v2-p2-review.md`)_
**변경안 v2 (2026-10-16)**
- [x] [P0] 도구 참조 두 층: 에이전트 경로 `mcp://grafana/<tool>`(v1 도구 5개), skill.yaml check 는 레시피 ID(기존 읽기 도구 ID). 레시피 = (도구, 질의 템플릿, 시간 창 규칙, 출력 키), v1 에서 만들 수 없는 레시피는 unavailable → check 결과 unknown
- [x] [P0] 결과 정규화: 시각 RFC3339 UTC 통일(지표 초·로그 나노초 문자열·어노테이션 밀리초), 지표 값 문자열 → 숫자, 도구별 껍데기 제거, 로그 line 비신뢰 감싸기
- [x] [P0] 오류 분류에 `rule_violation`(SERO_RULE, 재시도 없이 질의 수정) 추가, 빈 결과(data: [])는 오류 아님
- [x] [P0] 근거 이벤트에 MCP 요청 id·_meta(incident_id·run_id)·질의 원문 기록
- [x] [P0] 어휘집: 알럿 별칭 `OrderApiPodRestarting`·`OrderApiCpuHigh`, 정규 이름 `SeroContainerCpuHigh`, 서비스 order-api·네임스페이스 baemin (F-083)
- [x] [P2] SKILL.md 에이전트 형식(HolmesGPT 참고): name·description·last_updated, Goal / Workflow / Synthesize Findings / Recommended Remediation / Service Ownership / Topology(KG 참조) / Known Failure Patterns — _2026-10-23 구현 — 검토 문서 Phase 3(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 도구별 read|write·부하 등급, 역할(collector·analyzer·verifier)별 허용 도구 목록 스키마 — _2026-10-23 구현 — 검토 문서 Phase 3(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 원인별 지지·반대 에이전트와 기각 사유(근거 이벤트 ID 필수, F-079) — _2026-10-23 구현 — 검토 문서 Phase 3(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 위험 명령 패턴(재귀 삭제·리소스 삭제·DROP·Force Push)과 차단 규칙 형식 (D-8 과 합의, F-080) — _2026-10-23 구현 — 검토 문서 Phase 3(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
없음. 입력·출력 형식과 작업 범위를 먼저 합의한다. (Skill 스키마 담당 경계를 팀 회의에서 확정)
- 테스트베드 규격 v1 (김재걸 「에이전트 인터페이스」·「MVP 시나리오」, sero-testbed 6fb7a91) — [P0]

## 완료 기준
- [x] 예제 절차를 정의한 형식으로 표현한다.
- [x] 필수 항목 누락을 검출한다.
- [x] [P0] MVP 2개의 진단 출력·근거 이벤트가 검증기를 통과하고, 레시피는 v1 규칙 사전 검사를 통과하거나 unavailable 로 표시된다.
- [x] [P2] 예제 SKILL.md·역할 권한·다중 원인 진단이 검증기를 통과한다. — _2026-10-23 구현 — 검토 문서 Phase 3(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Markdown, YAML, JSON Schema, Agent Skills 스펙, Python(검증기)

## 결과물
런북·스킬 스키마(schemas/runbook.schema.json, schemas/skill.schema.json), 검증기(tools/validate.py), 작성 예시(examples/)

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `C-6-runbook-skill-format`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 20건 · 남음 3건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `schemas/*.schema.json`, `sero/formats/`(검증 코드 NODE_UNDEFINED·NODE_UNREACHABLE·FROM_MISSING·ACT_APPROVAL_MISSING·VERIFY_MISSING), 골드패스 `sero/formats/lint.py`, `examples/pod-restart`, 테스트베드 경계 `sero/testbed/`(시험 `test_testbed_format.py`)
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# C-7. 런북 스킬 변환

## 목적
문서의 대응 절차를 에이전트가 실행할 수 있게 구조화한다.

## 기능 내용
런북을 두 갈래로 나눈다. 절차(확인 순서·분기·조치·승인·복구 기준)는 조사 단계·도구 입력·분기 조건을 가진 스킬 초안(skill.yaml·SKILL.md)으로, 지식(프로파일·불변식·장애 패턴·지표 해석)은 지식베이스 항목으로 변환한다. 같은 런북 앵커에서 skill.yaml(빠른 경로)과 SKILL.md(에이전트 절차)를 함께 만든다.

## 작업
- [x] 변환 입력·출력 정의: 런북 md + 도구 레지스트리(D-8) → skill.yaml, SKILL.md, review_items.json
- [x] 결정적 파서(frontmatter·절)와 LLM 추출(분기 조건·도구 매핑, JSON 출력 강제) 분리 구현
- [x] 도구·단계 연결: 미등록 도구와 불명확한 조건은 검토 항목으로 남김
- [x] 지식 항목(프로파일·불변식 관계·장애 패턴) 별도 적재
- [x] 스키마 검증 → C-10 비교 → 검토 항목 생성
- [x] 원문과 초안 비교: C-1~C-4 런북 4개를 변환해 사람이 쓴 스킬과 비교
**변경안 v2 (2026-10-16)**
- [x] [P0] 도구 매핑 대상: 내부 레지스트리 → 테스트베드 MCP 도구 5개 + 레시피, 매핑 안 되는 도구(k8s·argocd·flagd·tempo·deps)는 v1 unavailable 검토 항목
- [x] [P2] skill.yaml + SKILL.md 동시 생성(같은 from 앵커) — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] HolmesGPT 마이그레이션 호환: 런북 카탈로그 → 런북별 디렉터리 + SKILL.md(원문 보존) — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- C-5. 런북 등록·조회·수정
- C-6. 런북·스킬 형식 정의
- D-8. 도구 등록·실행 범위 관리

## 완료 기준
- [x] 원문의 조사 절차와 분기를 스킬에 반영한다.
- [x] 연결되지 않은 도구·불명확한 조건을 검토 항목으로 남긴다.
- [x] [P0] C-1·C-2 런북 변환 결과의 check 가 모두 레시피 또는 unavailable 로 매핑된다.
- [x] [P2] C-1~C-4 에서 두 형식이 생성되고 C-10 으로 일치를 확인한다. — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: LLM API, YAML, JSON Schema 검증, Python 파서

## 결과물
변환 코드, 스킬 초안, 비교 결과

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `C-7-runbook-skill-convert`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 13건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/convert/`(결정적 파서 + LLM 추출 분리, 검토 항목, 지식 적재), `docs/reports/C-7-compare.md`, `sero/convert/testbed.py`·`test_c7_testbed.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# C-8. 런북 신규 생성

## 목적
대응 문서가 없는 상황의 런북 초안을 만든다.

## 기능 내용
제공 문서·확인된 대응 기록(B-12 사건 중 같은 Signal·원인)·KG 이웃 스킬을 근거로 조사·조치·복구 절차를 담은 런북 초안을 제안한다. 스킬을 직접 만들지 않고 런북 초안 → C-7 변환 경로를 그대로 탄다.

## 작업
- [x] 생성 근거 선택: B-12 사건 기록(같은 Signal·Cause), 제공 문서 검색, KG 이웃 스킬
- [x] 런북 초안 생성: C-6 런북 형식 준수
- [x] 출처·미확인 항목 표시: 절마다 출처, 근거 없는 절은 "미확인"
- [x] 생성물은 C-7로 넘기고 status=draft 강제, 실행 차단 테스트
- [x] 평가: 기존 런북 하나를 가리고 재생성해 원본과 비교 (leave-one-out)
**변경안 v2 (2026-10-16)**
- [x] [P2] 생성 근거에 에이전트 조사 보고서(문제 설명·사용한 절차·단계별 기대 결과·해결 조치) 추가 — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 연쇄 장애(노드 → 프록시 → 하위 서비스) 런북 초안 생성, 소유권·토폴로지는 KG 에서 채움, status=draft 강제 — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- C-6. 런북·스킬 형식 정의
- C-7. 런북 스킬 변환
- B-12. 사건별 데이터 저장

## 완료 기준
- [x] 초안의 근거와 미확인 사항을 구분한다.
- [x] 생성 결과는 검토 전 실행에 사용하지 않는다.
- [x] [P2] 연쇄 장애 조사 보고서로 만든 초안이 C-7 → G-8 재시험 → C-9 검토 경로를 탄다. — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: LLM API, 문서 검색, Markdown

## 결과물
런북 생성 기능, 근거가 포함된 초안, leave-one-out 비교 결과

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `C-8-runbook-generate`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 10건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/generate/`(evidence·docs·neighbors·draft), `docs/reports/C-8-loo.md`, `test_generate.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# C-9. 스킬 검토·버전 관리

## 목적
검토한 대응 절차만 실행에 사용한다.

## 기능 내용
스킬 폴더 1개를 버전 단위로 draft → reviewed → active → deprecated 상태와 버전 이력을 관리한다. 변경 내용에 따라 MAJOR·MINOR·PATCH를 매겨 검토 강도를 다르게 하고, (스킬 id, 프로파일)마다 active는 하나만 둔다. 저장은 Git(PR = 개선안, merge = 검토 완료, 태그 = 버전)을 권장한다.

## 작업
- [x] 검토 상태 정의: draft·reviewed·active·deprecated와 전이 규칙. C-8 생성·F 개선 루프 산출물은 무조건 draft
- [x] 버전 등급 기준: MAJOR(적용 범위·입출력 계약·조치 추가/삭제·승인 등급·복구 기준, 리드급 검토 + replay) / MINOR(확인 노드·분기·근거 신호 추가, 담당자 검토 + replay) / PATCH(문구·동일 의미 쿼리, 스키마 검증)
- [x] diff로 버전 등급을 자동 제안하는 판정기
- [x] 버전 저장·조회 구현
- [x] 활성 버전 선택 확인: 활성 버전 조회 API (실행기는 이 API만 사용)
- [x] 검토 기록: 검토자, 결정, 사유, 근거 diff, replay 결과
- [x] 원천 런북 커밋 기록, 런북 변경 시 연결 스킬에 "원천 변경됨" 표시 후 C-10 실행
- [x] 반복 승격 규칙: 에이전트 궤적이 같은 경로로 N회 수렴하면 skill.yaml 캐시 승격 제안(draft) — [P2] — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_
**변경안 v2 (2026-10-16)**
- [x] [P2] SKILL.md 와 skill.yaml 을 한 버전 단위로 묶고 last_updated·검토 기록 연결 — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- C-6. 런북·스킬 형식 정의
- C-5. 런북 등록·조회·수정

## 완료 기준
- [x] 검토 완료된 활성 버전만 실행 대상으로 제공한다.
- [x] 이전 버전과 검토 이력을 조회한다.
- [x] [P2] 에이전트 궤적에서 승격한 스킬이 draft 로 들어오고 재시험 통과 전 활성화되지 않는다. — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Git(권장) 또는 DB, FastAPI, 스키마 검증

## 결과물
버전 관리 기능, 활성 버전 조회 API, 검토 기록

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `C-9-skill-review-version`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 12건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/lifecycle/`(states·grade·versions·promotion), 원천 변경 표시 `sero/runbooks/service.py`, `test_lifecycle.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# C-10. 런북·스킬 일관성 검사

## 목적
문서와 실행 절차의 차이를 발견한다.

## 기능 내용
런북과 스킬의 단계·분기·도구·승인 조건을 노드 출처(from 앵커)로 매칭해 비교하고, 원문에 근거 없는 단계를 환각 후보로 표시한다.

## 작업
- [x] 비교 항목 정의
  - 런북 "확인 순서" 항목마다 대응하는 check 노드가 있는가
  - 런북 "원인별 분기"마다 when 조건을 가진 엣지가 있는가
  - 런북 조치마다 act 노드가 있고 승인 등급이 같은가
  - 복구 확인(verify)이 있는가
  - from이 없는 노드가 있는가 → 환각 후보
- [x] 불일치 검사 구현: 결과는 JSON + 사람이 읽는 요약
- [x] 누락 사례 시험: 분기 하나를 일부러 지운 스킬, 출처 없는 노드를 넣은 스킬로 검출 확인
- [x] 검사 결과를 C-9 검토 기록에 첨부
**변경안 v2 (2026-10-16)**
- [x] [P0] 궤적 규격 검사: 실행마다 규격 밖 도구 호출·_meta 누락·시작 하한 위반 0건 확인 (LLM 없이 결정적으로)
- [x] [P2] 실행 궤적 ↔ 스킬 그래프 비교: 필수 check 누락, 순서 위반(근거 조회 전 결론), 결론이 인용한 근거 이벤트가 실제 도구 결과인지 — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] SKILL.md ↔ skill.yaml 일관성(같은 앵커, 같은 조치·승인 등급) — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- C-7. 런북 스킬 변환
- C-9. 스킬 검토·버전 관리

## 완료 기준
- [x] 누락·불일치 위치와 이유를 제시한다.
- [x] 검사 결과를 검토 기록으로 남긴다.
- [x] [P0] MVP 반복 실행 전체에서 규격 위반 0건을 확인한다.
- [x] [P2] 근거 도구를 건너뛴 궤적·존재하지 않는 근거를 인용한 결론을 검출한다. — _2026-10-23 구현 — 검토 문서 Phase 4(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Python, YAML·Markdown 파서, 스키마 검증

## 결과물
일관성 검사 코드, 검사 보고서

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `C-10-consistency-check`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 11건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/consistency/`(check·report·hooks·trajectory), `docs/reports/C-10-consistency.md`, `test_c10_trajectory.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# D-1. 읽기 전용 조회 도구 제공

## 기능·작업 내용

- 조회 도구 구성
  - 메트릭: PromQL, mcp-grafana → Mimir
  - 로그: LogQL, mcp-grafana → Loki
  - 트레이스: TraceQL, Tempo MCP (후속)
  - K8s: 상태, 이벤트, 파드 로그, rollout 이력 (읽기 전용 계정)
  - 배포 이력: Grafana 어노테이션
- 공통 입출력 형식 정의 (입력: 대상, 시간 범위 / 출력: 출처, 질의, 결과 요약)
- 실패 형식 정의 (시간 초과, 결과 없음, 권한 거부, 잘못된 질의)
- 결과 크기 제한
- 모든 호출을 사건 ID와 함께 기록

## 완료 기준

- 도구별 입력, 출력, 실패 형식 문서화
- 실패 상황에서도 정해진 오류 형식 반환
- 모든 호출이 사건 ID, 입력, 소요 시간, 결과와 함께 기록
- 쓰기 시도는 권한으로 거부됨

## 담당

김재걸

---

# D-2. 적용 가능한 스킬 선택

## 목적
사건에 적합한 대응 절차를 찾는다.

## 기능 내용
알럿·서비스·네임스페이스·프로파일을 Signal 어휘집으로 정규화한 뒤, 활성 스킬 중 적용 조건(applies_when·profile)과 필수 context 조회 가능 여부가 맞는 스킬을 결정론적 조건 매칭으로 선택한다. 더 구체적인 스킬을 우선하고, 맞는 스킬이 없으면 사유 코드와 후속 경로를 반환한다. 테스트베드 Grafana 웹훅 묶음(alerts[])을 받아 파드별 fingerprint 를 사건 구성원으로 관리하고, 선택 결과로 빠른 경로(skill.yaml)와 에이전트 조사(SKILL.md) 중 하나를 정한다.

## 작업
- [x] 선택 조건 정의
  - 입력 계약: B-10 사건 객체 → 정규화된 Signal (C-6 어휘집과 합의)
  - 순위 규칙: 더 많은 조건이 맞는 스킬 우선, 동률이면 선택하지 않고 AMBIGUOUS 반환
- [x] 스킬 조회·선택 구현: active 필터(C-9 API) → applies_when → profile → required context 확인
- [x] 출력 스키마: selected(skill_id, version), matched_conditions, rejected[{skill_id, reason}], no_match_reason
- [x] 맞는 스킬이 없을 때 사유 코드와 후속 경로
  - NO_ALERT_MATCH·PROFILE_MISMATCH → 스킬 밖 조사 에이전트(읽기 전용) + C-8 생성 요청
  - ONLY_DRAFT → 검토 대기 안내 / CONTEXT_UNAVAILABLE → 누락 항목 안내
  - AMBIGUOUS → 사람에게 선택 요청 / STALE_KNOWLEDGE → 깨진 참조 안내, F-4 검토 큐 등록
- [x] 선택 결과를 트레이스 속성으로 기록 (skill_id, skill_version, 선택 사유)
- [x] 일치·불일치 사례 시험: C-1~C-4 알럿별 일치 사례 4개 + 불일치 사례(알럿 없음, 프로파일 다름, draft만 존재, 필수 context 없음, 동률) 각 1개 이상, A-8 시나리오로 생성
**변경안 v2 (2026-10-16)**
- [x] [P0] 알럿 매칭: 테스트베드 알럿 이름(OrderApi*)을 어휘집 별칭으로 정규 이름에 연결 (F-083)
- [x] [P0] 웹훅 수신(B-10 실제 구현 전까지 스텁): alerts[] 를 하나씩 처리(최상위 status 무시), 사건 키 (정규 alertname, service, namespace), 구성원 = Grafana fingerprint → {pod, status, startsAt, endsAt, values}, 한 번의 발생 = fingerprint + startsAt, 모든 구성원 resolved 일 때만 종결, 5분·4시간 재전송은 병합 — 김성언 합의 필요
- [x] [P0] 선택 결과에 경로 결정: 캐시 적중(skill.yaml 빠른 경로) / 에이전트 조사(SKILL.md 참고), MVP 에서 두 경로 모두 시험
- [x] [P2] description 기반 LLM 선택: 조건 매칭 결과가 없을 때만 후보 제시(선택 근거 필수, 확정은 조건 매칭 또는 사람) — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 사건 묶기: 같은 시간 창에 KG 이웃 서비스에서 발화한 알럿을 한 조사 단위로 묶어 오케스트레이터에 전달 — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- C-9. 스킬 검토·버전 관리
- B-10. 알럿 수신·사건 관리
- C-6. 런북·스킬 형식 정의 (Signal 어휘집)
- 테스트베드 규격 v1 (김재걸 「에이전트 인터페이스」·「MVP 시나리오」, sero-testbed 6fb7a91) — [P0]

## 완료 기준
- [x] 선택한 스킬과 선택 근거를 제시한다.
- [x] 맞는 스킬이 없으면 그 이유를 안내한다.
- [x] [P0] CPU 과부하에서 파드 2개 알럿이 한 사건이 되고, 한 파드만 resolved 면 사건이 유지되며, 재전송이 새 사건을 만들지 않는다. MVP 알럿 2개가 맞는 런북으로 선택된다.
- [x] [P2] 복합 장애에서 두 서비스 알럿이 하나의 조사 단위로 묶인다. — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Python, 스킬 저장소(C-9 활성 버전 API), 조건 매칭

## 결과물
스킬 선택 기능, 선택 결과 예시, 일치·불일치 시험 결과표

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `D-2-skill-selection`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 15건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/selection/`(no_match_reason·동률·트레이스 속성), `docs/reviews/D-2-selection.md`, 웹훅 사건 `sero/testbed/webhook.py`·`test_d2_testbed.py`(실측 웹훅 픽스처 포함)
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# D-3. 스킬 기반 조사 실행

## 목적
정해진 대응 절차에 따라 조사한다.

## 기능 내용
오케스트레이터가 사건을 조사 단위로 나눠 역할 에이전트(수집·분석·검증)에 맡기고 결과를 모은다(F-077). 캐시 적중이면 skill.yaml 그래프를 따라가는 결정론적 상태 기계를 빠른 경로로 실행한다(check 는 읽기 도구 호출, decide 는 코드가 조건식 평가 — 근거가 없으면 미해결 → escalate, act 는 조치를 실행하지 않고 조치안을 만들어 E 단계로). 모든 도구 호출은 게이트웨이(D-8 단일 지점)를 지나고, 게이트웨이가 _meta(incident_id·run_id)를 붙이며 테스트베드 호출 규칙(시작 하한·구간·namespace)을 강제한다(F-084).

## 작업
- [x] 실행 상태·분기 구현: selected → investigating → proposing → handed_off / escalated / stopped / closed
- [x] 노드 실행기: check(어댑터 호출 + interpret, 원시 로그·알럿은 비신뢰 입력으로 감쌈), decide(조건식 평가, 키 누락 시 미해결), act(조치안 + 승인 해시 대상 생성), escalate(담당자·사유·근거 전달)
- [x] 도구 호출 연결: D-1 읽기 도구, 일시 오류 1회 재시도 후 on_error 또는 escalate _(D-1 은 스텁·시뮬레이터·실환경 제안 어댑터·테스트베드 MCP 로 연결)_
- [x] 중단·종료 조건 확인: 최대 단계 수·도구 호출 수·제한 시간·토큰 예산, 같은 노드 재방문 상한, 초과 시 부분 기록 남기고 정지
- [ ] 노드 이벤트 기록(입력, 도구 요청·실제 결과, out 값, 선택 엣지와 평가한 조건식)과 OTel 스팬 연결 (B-12 저장 형식과 합의) — ⏳ _임시 결정 A5 — 검토 대기(`docs/devlog/v2-p2-review.md`)_
- [x] 진단 출력 생성: 원인 후보·근거 링크·반대 근거·상태 (D-9 LLM 설정 사용)
- [ ] 조치 실행 모드 3종(suggest·approve·policy-auto)과 정책 범위 검사, 사후 조건 실패 시 approve 전환 — 모드 정책은 팀·멘토 합의 필요 — ⏳ _임시 결정 A6 — 검토 대기(`docs/devlog/v2-p2-review.md`)_
- [x] 시험: C-1~C-4 정상 실행 / 도구 지연으로 한도 초과 / 필수 키 누락 / 도구 오류 / 로그에 지시문을 심은 인젝션 사례
**변경안 v2 (2026-10-16)**
- [x] [P0] 오케스트레이터 최소 골격 + 실행 문맥(F-084): incident_id(B-10)·run_id(실행마다 발급)·RUN_STARTED_AT 보유, 수집·검증 에이전트에는 조회 가능 시작 시각만 읽기 전용으로
- [x] [P0] MCP 게이트웨이: 테스트베드 도구 5개, _meta 자동 부착, 호출 규칙 사전 검사(시작 하한·구간 3시간·step 15초·namespace), SERO_RULE → rule_violation, 30초 차단 (D-1·D-8 협의)
- [x] [P0] 시간 창: [max(RUN_STARTED_AT + 구간 함수 길이, startsAt − 10분), 지금], 실행 이전 장기 기준선 사용 금지
- [x] [P0] verify(읽기 전용 테스트베드): 사건 구성원 모두 resolved + 해제 후 관찰 구간 재발 없음, 조치 제안은 승인 대기로 기록
- [x] [P0] MVP 최소 경로: 오케스트레이터 + 단일 조사 에이전트 + skill.yaml 빠른 경로
- [x] [P0] 로그(user_id·order_id 등)를 LLM 입력에 넣기 전 마스킹
- [x] [P0] 사건·에이전트별 토큰 집계, 사건당 상한 초과 시 부분 기록 후 정지(closure budget_exceeded)
- [x] [P2] 역할 분리: 수집(MCP 읽기 도구만) / 분석(도구 없음, 근거 이벤트만 입력) / 검증(읽기 도구 + 반례 탐색), 역할별 프롬프트·도구 권한 — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 조사 에이전트 3개 동시 실행(워크로드 상태 / 배포·설정 이력 / 의존 서비스) — 설정 누락 결함 추적 (F-081) — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 결론 합치기: 첫 참 채택 폐기, 지지 원인이 여럿이면 다중 원인, 충돌하면 F-3 conflicts_with 확인 후 escalate — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 반증 에이전트 + 판정: 반례부터 탐색, 다수결 + 기각권 — 기각 1건이면 사람 판단(verifier_veto), 근거 이벤트 ID 없는 기각은 무효 (F-079) — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] verify 범위 확장: 사건 영향 범위 전체(KG 이웃 불변식 + 발화 중 알럿 0건), confirmed/remediated 분리 (F-078) — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 시험: 2026-10-14 복합 장애(payment flag + product-catalog) 재해결 — 잔여 장애를 보고하는지 — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- D-1. 읽기 전용 조회 도구 제공
- D-2. 적용 가능한 스킬 선택
- D-9. LLM 연결 설정 관리
- B-12. 사건별 데이터 저장 (노드 이벤트 저장 형식)
- 테스트베드 규격 v1 (김재걸 「에이전트 인터페이스」·「MVP 시나리오」, sero-testbed 6fb7a91) — [P0]

## 완료 기준
- [x] 단계·도구 결과·판단 이력을 남긴다.
- [x] 종료 조건과 실행 한도에 따라 멈춘다.
- [x] [P0] MVP 2개를 빠른 경로와 에이전트 경로 모두로 통과하고, 모든 호출에 _meta 가 붙으며 서버 SERO_RULE 이 0건이다. _(가짜 서버 SERO_RULE 0 · 실제 테스트베드는 서버 검사 미구현이라 게이트웨이 기준 0, 실측 8/8)_
- [x] [P2] 복합 장애에서 두 원인을 찾거나 escalate 하고, 역할별 권한 밖 도구 호출이 차단되며, 예산 초과 시 정지한다. — _2026-10-23 구현 — 검토 문서 Phase 6(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Python(오케스트레이터·상태 기계), MCP 클라이언트(streamable-http), LLM API, 스킬 실행 모듈, OpenTelemetry

## 결과물
조사 실행 코드, 실행 기록, 진단 출력 예시

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `D-3-skill-investigation`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 23건 · 남음 2건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/executor/`(한도·재시도·인젝션·승인 해시 시험 `test_executor.py`), 오케스트레이터·에이전트 `sero/agent/`, 게이트웨이 `sero/testbed/gateway.py`, 실측 8/8(`docs/devlog/v2-p0-card-split.md`)
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# D-4. 추가 조사 수행

## 기능·작업 내용

- 스킬 단계를 마쳐도 원인이 확정되지 않을 때(근거 부족, 후보 간 근거 충돌) 추가 조회를 계획하고 실행
- 조회마다 목적 기록 (어떤 후보를 확인하거나 배제하려는지)
- 호출 횟수와 시간 예산 제한, 소진 시 중단하고 D-7로 전달
- Alert 1 예: 직전 배포 여부, 요청량과 메모리 상관, 다른 레플리카 비교, 노드 자원 상태

## 완료 기준

- 정의한 근거 부족 조건에서만 추가 조사 시작
- 조회별 목적과 결과 확인
- 예산 안에서 '근거 보강' 또는 '중단 및 전달 사유'로 종료

## 담당

김재걸

---

# D-5. 원인 후보·근거 제시

## 기능·작업 내용

- 조회 결과로 원인 후보 비교: 후보별 지지 근거, 반대 근거, 미확인 사항, 확신 수준
- 사실(조회 결과), 추정, 미확인을 구분하고 모든 사실은 도구 호출 기록에 연결
- 롤백 판정 3분류(롤백으로 해결 / 롤백 무관 / 판단 보류)와 근거 제시
- Alert 1 후보: 피크 용량 부족, 배포 결함, 기타(헬스체크 실패, 노드 메모리 압박, 앱 오류)

## 완료 기준

- 원인 A에서 용량 부족을 1순위로, 근거(요청량과 메모리 상관, 최근 배포 없음)와 함께 제시
- 원인 B에서 배포 결함을 1순위로, 롤백 판정은 '롤백으로 해결'
- 모든 사실 주장이 호출 기록과 연결
- 근거가 모자라면 추정하지 않고 '판단 보류'

## 담당

김재걸

---

# D-6. 조치안 생성

## 기능·작업 내용

- 원인 후보와 스킬 실행 결과 취합
- 등록된 조치의 적용 조건 확인
- 대상·방법·근거·영향·복구 기준 정리

## 완료 기준

- 조사 근거에 맞는 조치안 제공
- 승인 화면에서 실행 내용 확인
- 근거 부족 시 판단 보류 표시

## 담당

김성언

---

# D-7. 담당자 전달·조사 중단 안내

## 기능·작업 내용

- 정보·권한 부족과 지원 범위 초과 확인
- 중단 이유·수행한 조사·남은 확인 사항 정리
- 필요한 담당 역할과 후속 절차 안내

## 완료 기준

- 중단 이유와 조사 결과 조회
- 미확인 원인을 확정하여 표시하지 않음
- 인계에 필요한 정보 제공

## 담당

김성언

---

# D-8. 도구 등록·실행 범위 관리

## 기능·작업 내용

- 도구 등록표 관리: 이름, 조회/조치 구분, 허용 대상, 입력 범위, 호출 한도
- 권한은 계정으로 강제
  - Grafana: Viewer 서비스 계정
  - K8s 조회: `baemin`에서만 get/list/watch
  - 조치 실행: 에이전트와 분리된 계정 (승인 후 실행기만 사용)
- 접근 차단: `observability`, `pg-external` 네임스페이스와 평가 정답 저장소
  - 네임스페이스 차단은 K8s API 기준, Grafana 쪽은 수집에서 빼는 방식으로 막음
  - Grafana 대시보드의 제목과 패널 설명도 Viewer로 읽히니 정답을 드러내는 말을 쓰지 않음
- 입력 검증: 시간 범위 상한, 조회 시작 시각 하한(이번 실행 시작), 대상 존재 여부

## 완료 기준

- 미등록 도구나 허용 외 대상 호출은 실행 전에 거부
- 잘못된 입력에 검증 오류 반환
- 조회 계정의 쓰기와 다른 네임스페이스 접근이 거부됨 (K8s API 기준)
- 에이전트 실행 환경에 조치 계정 자격 증명이 없음

## 담당

김재걸

---

# D-9. LLM 연결 설정 관리

## 기능·작업 내용

- Agent 공통 모델 연결 방식 구성
- 모델·접속 주소·시간 제한 설정 관리
- 연결 오류 처리 및 API 키 별도 관리

## 완료 기준

- 설정한 모델로 요청·응답 처리
- 연결 실패·시간 초과 안내
- API 키가 기록에 노출되지 않음

## 담당

김성언

---

# E-1. 조치안 검토·승인·거절

## 기능·작업 내용

- 조치 내용·근거·영향 표시
- 승인·거절과 결정 시각 저장
- 조치안 수정 시 재승인 요청

## 완료 기준

- 미승인·거절된 조치 실행 차단
- 승인 대상과 내용 조회
- 수정된 조치안은 재승인 필요

## 담당

김성언

---

# E-2. 실행 가능한 조치 등록

## 기능·작업 내용

- 조치 목록 파일 정의: 조치별 대상, 입력 범위, 사전 조건, 예상 영향, 실행 방법, 되돌리기 방법, 복구 확인 기준
- 초기 조치 3개
  - 메모리 limit 상향 (상한 예: 1Gi)
  - 레플리카 조정 (최대 예: 4)
  - 직전 정상 revision 롤백
- 형식은 E-1, E-7과 맞춤

## 완료 기준

- 조치 목록이 형식 검증 통과
- 범위 밖 입력(예: 4Gi) 거부
- 사전 조건을 못 맞추면 사유와 함께 차단
- 조치별 되돌리기 실행 확인

## 담당

김성언

---

# E-3. [Alert 1] 재시작 원인에 따른 조치 연결

## 기능·작업 내용

- D-5 판정을 조치로 연결
  - 용량 부족 → 메모리 limit 상향 또는 레플리카 증가
  - 배포 결함(롤백으로 해결) → 직전 정상 revision 롤백
  - 판단 보류 → 조치 제안 없이 D-7 전달
- 조치별 필요 근거 명시 (예: 롤백은 장애 직전 배포 + 이전 revision 정상 운영 이력)
- 복구 확인 기준을 E-9에 전달: 10분간 재시작 없음, 같은 부하에서 메모리가 limit의 80% 이하, 주문 성공률 정상

## 완료 기준

- 원인 A에서 롤백이 아닌 limit 또는 레플리카 조치 제안
- 원인 B에서 limit 상향이 아닌 롤백 제안
- 판단 보류면 조치 제안 없음
- 승인 후 실행되고 Alert 1 해제까지 결과 기록

## 담당

김성언

---

# E-4. [Alert 2] 자원 사용량 대응 조치 연결

## 기능·작업 내용

- 원인별 연결
  - 부하 증가 → 레플리카 증가 또는 자원 limit 조정
  - 비효율 버전 배포 → 롤백
- 노드 여유 자원과 서비스 영향 확인을 사전 조건에 포함

## 완료 기준

- 사전 조건 확인 후 승인받아 수행
- 조치 후 사용률이 임계치 아래로 복귀
- 노드 자원이 부족하면 증설 조치를 막고 사유 안내

## 담당

김성언

---

# E-5. [Alert 3] 서버 오류 대응 조치 연결

## 기능·작업 내용

- 원인별 연결
  - 주문 서비스 배포 결함 → 롤백
  - 설정 오류 → 이전 설정 복원
  - 외부 결제사 장애 → 인프라 조치 없이 D-7 전달과 안내

## 완료 기준

- 근거가 확인된 원인에만 조치 제안
- 외부 원인에는 롤백이나 재시작을 제안하지 않음
- 조치 후 5xx 비율이 임계치 아래로 복귀

## 담당

김성언

---

# E-6. [Alert 4] 정상 배포 복원 조치 연결

## 기능·작업 내용

- 실패 유형별 연결
  - 이미지/설정 오류 → 직전 정상 revision 복원
  - 자원 부족으로 스케줄 불가 → 자원 요청값 조정안 또는 D-7 전달

## 완료 기준

- 승인 후 복원 실행
- 가용 레플리카 충족, 진행 조건 정상, 서비스 응답 확인

## 담당

김성언

---

# E-7. 승인된 조치 실행

## 기능·작업 내용

- 승인 내용과 등록된 조치 대조
- 대상 상태·사전 조건 확인 후 조치 Tool 호출
- 실행 결과를 사건·승인 기록에 연결

## 완료 기준

- 승인한 대상·내용만 실행
- 조건이 달라지면 실행 중단
- 중복 실행 방지 및 결과 추적

## 담당

김성언

---

# E-8. 조치 실행 상태·실패 처리

## 기능·작업 내용

- 접수·진행·성공·실패 상태 관리
- 오류·부분 적용·시간 초과 기록
- 실행 결과에 따른 후속 확인 안내

## 완료 기준

- 상태와 실패 지점 조회
- 부분 적용·확인 필요 상태 구분
- 불명확한 결과에서 자동 재실행 방지

## 담당

김성언

---

# E-9. 복구 검증

## 기능·작업 내용

- 조회 Tool로 조치 후 상태 확인
- 관찰 구간 동안 재시작·자원·서비스 응답 확인
- 복구 성공·실패·확인 불가와 근거 저장

## 완료 기준

- 정한 관찰 구간·기준으로 판정
- 실행 성공과 복구 성공 구분
- 판정 근거와 조회 결과 확인

## 담당

김성언

---

# E-10. 복구 실패 후 대응

## 기능·작업 내용

- 실행·복구 실패 결과 취합
- 재조사·되돌리기·다른 조치·인계 안내
- 추가 조치 승인과 재대응 한도 관리

## 완료 기준

- 실패 근거와 후속 대응 연결
- 추가 조치는 별도 승인 후 실행
- 반복 실패 시 중단·인계 안내

## 담당

김성언

---

# E-11. 사건 목록·상세 화면

## 기능·작업 내용

- 서비스·기간·상태별 사건 목록 제공
- 조사·근거·조치·복구 과정 표시
- 근거 조회와 조치 승인 화면 연결

## 완료 기준

- 사건별 전체 대응 흐름 조회
- 화면과 저장 기록 일치
- 조사·실행·복구 상태 구분

## 담당

김성언

---

# E-12. 대응 보고서 생성

## 기능·작업 내용

- 사건·원인 후보·근거·조치·복구 결과 요약
- 미확인 사항·인계 내용·개선 후보 포함
- Markdown 보고서 조회·다운로드 제공

## 완료 기준

- 보고서와 대응 기록 일치
- 미수행·실패·미확인 사항 명시
- 개선에 활용할 기록·요약 제공

## 담당

김성언

---

# E-13. 외부 결과 연동

## 기능·작업 내용

- 우선 연동할 서비스 하나 선정
- 설정한 대상에 사건 요약·링크 전달
- 전달 상태·오류·중복 전송 관리

## 완료 기준

- 설정한 범위의 결과만 전달
- 외부 항목과 원본 사건 연결
- 전달 실패가 내부 대응을 중단하지 않음

## 담당

김성언

---

# F-1. 운영 지식그래프 구성

## 목적
사건과 관련된 운영 지식을 연결한다.

## 기능 내용
자원(Service·Workload·ConfigRevision·Invariant)·절차(Alert·Signal·Runbook·Skill·SkillNode·Profile)·경험(Incident·Execution·ToolCall·Action·Outcome) 3개 층의 관계를 저장한다. 그래프는 원본(Git, B-12, K8s·ArgoCD API)에서 결정론적으로 다시 만들 수 있는 파생물로 두고, LLM이 노드·관계를 직접 만들지 않는다. Pod는 사건에 묶인 스냅샷 근거로만 기록한다.

## 작업
- [x] 노드·관계 정의: 3개 층 노드와 주요 관계(part_of, running, affects, emits, applies_to, derived_from, contains, triggered_by, involves, ran, visited, at, resulted_in, calls), C-6 ID 체계와 맞춤
- [x] 근거·시점·버전 저장: 모든 관계에 source·observed_at·valid_from·valid_to·version·status(확인·추론·미해결)
- [x] 적재기 3종: Git(런북·스킬), B-12(사건·실행), K8s·ArgoCD(자원·리비전) _(K8s·ArgoCD 는 시뮬레이터 소스 — 실 어댑터는 B-4 이후 같은 프로토콜)_
- [x] 전체 재생성 스크립트: 지우고 다시 만들어도 같은 결과인지 확인
- [x] 기준 질의 4개: 사건 관련 자원·리비전·스킬 / 실행된 스킬 버전·노드·도구·결과 / 관계의 원본·시각·유효 기간·버전 / 불변식을 위협하는 서비스와 보호 스킬
- [x] 예제 사건 연결: OTel Demo cart 장애 주입 사건 1건 적재해 질의 1~3 확인 _(시뮬레이터 cart 장애)_
**변경안 v2 (2026-10-16)**
- [x] [P0] 테스트베드 서비스 노드: order-api(baemin)·Postgres, 결제사는 호출 관계만 둔 관측 불가 외부 의존(observable: false), 장애 원인 정보는 넣지 않음
- [x] [P2] 조사 범위 질의: 사건 서비스의 호출 상·하위 이웃과 그 이웃의 발화 알럿 (D-2 사건 묶기, D-3 verify 범위) — _`sero/kg/scope.py` investigation_scope · `sero kg query scope` · `test_f1_scope.py` (2026-10-22)_
- [x] [P2] 선언(Git·ArgoCD desired) ↔ 실제(K8s live) 구성 비교, 어긋남을 drift 관계로 기록 — _2026-10-23 구현 — 검토 문서 Phase 7(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] Commit·PullRequest 노드(ConfigRevision —derived_from→ Commit —part_of→ PR) — _2026-10-23 구현 — 검토 문서 Phase 7(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] Owner/Team 노드, 서브그래프를 SKILL.md 형식 컨텍스트로 렌더링하는 질의 — _2026-10-23 구현 — 검토 문서 Phase 7(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- C-6. 런북·스킬 형식 정의
- B-12. 사건별 데이터 저장
- B-4. 배포·설정 이력 조회

## 완료 기준
- [x] 사건의 관련 자원과 절차를 조회한다.
- [x] 관계의 근거·유효 시점·버전을 확인한다.
- [x] [P0] 테스트베드 사건에서 order-api 와 의존 관계를 조회한다.
- [x] [P2] 사건에서 이웃 서비스·결함 커밋·드리프트를 조회한다. — _2026-10-23 구현 — 검토 문서 Phase 7(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Python, 관계형 DB의 노드·엣지 테이블(MVP, 질의가 복잡해지면 그래프 DB로 이전)

## 결과물
그래프 모델, 저장·조회 코드

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `F-1-knowledge-graph`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 15건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/kg/`(3층·출처 속성·결정적 재생성·질의 4종, `test_kg.py`), 테스트베드 토폴로지 `catalog/topology/testbed.yaml`·`test_f1_testbed.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# F-2. 관련 자원·사례 탐색

## 목적
현재 조사에 참고할 자원과 과거 사례를 찾는다.

## 기능 내용
그래프의 명시적 공통점(피처 매칭)과 텍스트 유사도(임베딩 + BM25)를 단계적으로 써서 과거 사례를 찾고, 선택 이유와 현재 사건과의 차이를 함께 제시한다. 과거 원인은 현재 진단에 가설(source=past_case, status=inferred)로만 들어간다. 같은 서비스의 워크로드·리비전·영향 불변식·호출 관계도 조회한다.

## 작업
- [x] 탐색 조건 정의: 입력(Signal, 서비스·워크로드, 리비전, 프로파일, 선택 스킬, 중간 근거), D-2·D-3 출력과 맞춤
- [x] 피처 7종 점수: shared_signal, same_service, path_overlap, change_before, outcome, recency, importance
- [x] 관련 사례 조회: 1단계 구조 필터 + 피처 매칭 / 2단계 텍스트 임베딩 + BM25 혼합 (그래프 임베딩은 사례가 쌓인 뒤 연구 실험)
- [x] 사례별 출력: case_id, retrieved_by, 선택 이유, 현재와의 차이, 과거 원인(현재 미확인), 과거 조치·결과, 원본 링크
- [x] 현재 근거와 과거 사례 구분: D-3 진단 출력 source 필드, 현재 근거 전에는 inferred → confirmed 금지, 과거 사례는 비신뢰 입력처럼 구분
- [x] 관련 자원 질의 (Service -calls→ Service 포함)
- [x] 평가 누수 방지: 재시험 시 해당 사건과 이후 사건을 탐색에서 제외 (시점 기준 차단)
- [x] skill.yaml context.recent_cases 연결
- [x] 시험: 같은 장애 2회 주입 시 첫 사건 선택·차이 표시 / 원인이 다른 장애에서 과거 원인이 확정으로 올라가지 않는지
**변경안 v2 (2026-10-16)**
- [x] [P2] 사례 탐색을 에이전트가 부르는 읽기 전용 도구(MCP)로 노출 — _2026-10-23 구현 — 검토 문서 Phase 7(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 반증 에이전트 입력: 같은 증상에서 원인이 달랐던 과거 사례를 반례 후보로 제공 — _2026-10-23 구현 — 검토 문서 Phase 7(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- F-1. 운영 지식그래프 구성
- B-12. 사건별 데이터 저장 (사건 요약 필드)

## 완료 기준
- [x] 관련 사례의 선택 이유와 차이를 제시한다.
- [x] 과거 원인을 현재 사건의 확정 원인으로 취급하지 않는다.
- [x] [P2] 반증 에이전트가 과거 반례를 근거 링크와 함께 받는다. — _2026-10-23 구현 — 검토 문서 Phase 7(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: 그래프 조회, 사건 DB, Python, 텍스트 임베딩 + BM25

## 결과물
자원·사례 탐색 기능, 조회 예시

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `F-2-case-search`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 14건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/kg/cases.py`·`embedding.py`(피처 7종·BM25+임베딩·시점 차단·inferred 고정), `test_kg_cases.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# F-3. 스킬 관계 정의·조회

## 목적
대응 절차 사이의 관계를 활용한다.

## 기능 내용
선행(requires)·공용(shares)·대체(alternative_to)·다음 조사 후보(follow_up)·충돌(conflicts_with) 스킬 관계와 적용 조건을 skill.yaml relations 블록에 정의하고, 조건에 맞는 선행·대체·다음 조사 후보를 조회한다. 사람이 작성하고 Git 리뷰를 거친 것이 원본이며, 경험 그래프는 관계를 제안만 한다.

## 작업
- [x] 관계 유형·조건 정의: 5종, 관계마다 when·버전 범위·출처·상태(proposed·approved·auto_applied)·근거 (C-6 스키마에 추가)
- [x] 스킬 연결·조회: F-1 그래프에 관계 적재, 위상 순서 선행·조건 충족 대체·결과 상태별 다음 후보 조회 API
- [x] D-2(대체 후보)·D-3(선행 실행, 다음 후보) 연결
- [x] 순환·부적합 연결 검사: 잘못된 참조(없음·비활성·버전 불일치·deprecated), requires 순환(위상 정렬), follow_up 깊이·재방문, 출력 키 누락·신호 불일치·프로파일 배타·충돌 스킬 동시 선택
- [x] 반영 모드: alternative_to·follow_up만 조건부 auto(사후 검토 큐), requires·conflicts_with·shares는 항상 사람 검토
- [x] 경험 그래프 기반 관계 제안 경로 (F-5·F-6 연결)
- [x] 시험: 일부러 만든 순환, 없는 스킬 참조, 출력 키 누락, 충돌 스킬 동시 선택이 모두 검출되는지
**변경안 v2 (2026-10-16)**
- [x] [P2] conflicts_with 를 결론 합치기 충돌 제어에 사용(동시 조치 금지 조합), 다중 원인 조치 순서 — _2026-10-23 구현 — 검토 문서 Phase 7(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 연쇄 경로를 follow_up 체인으로 표현(노드 → 프록시 → 하위 서비스), 깊이·재방문 상한 유지 — _2026-10-23 구현 — 검토 문서 Phase 7(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- C-9. 스킬 검토·버전 관리
- F-1. 운영 지식그래프 구성

## 완료 기준
- [x] 조건에 맞는 선행·대체 스킬을 찾는다.
- [x] 잘못된 참조와 실행을 막는 순환을 검출한다.
- [x] [P2] 연쇄 장애에서 다음 조사 후보 체인이 조회되고, 충돌 조치가 동시에 선택되지 않는다. — _2026-10-23 구현 — 검토 문서 Phase 7(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Python, 스킬 저장소(Git), F-1 그래프 저장소

## 결과물
스킬 관계 명세, 조회 기능, 관계 검사기

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `F-3-skill-relations`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 12건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/kg/relations.py`(5종·검사·반영 모드·`propose_from_experience`), `test_kg_relations.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# F-4. 운영 지식 검토·갱신

## 목적
현재 운영 상태와 저장된 지식의 차이를 관리한다.

## 기능 내용
참조 소실(broken)·리비전 변경(needs_review)·실행 결과 모순(needs_review) 같은 결정론적 신호로 오래된 지식을 표시하고, 사람이 검토한 새 버전으로만 갱신한다. 나이는 검토 신호가 아니라 가중치(마지막 성공 사용 기준 최근성 × 중요도)로만 쓰고, 불변식·프로파일 규칙·고심각도 지식은 감쇠에서 보호한다.

## 작업
- [x] 오래된 지식 판단 기준 정의: 판단 신호 3종과 판정 규칙 (broken은 실행 차단, needs_review는 경고와 함께 실행 허용)
- [x] 참조 추출기·검증기: 스킬·런북·프로파일의 외부 식별자(메트릭, 로그 템플릿, flag 키, 도구 ID, 워크로드)를 Prometheus·Loki·flagd·도구 레지스트리·K8s와 대조
- [x] 배포 이력 비교: B-4 배포·설정 이력으로 needs_review 표시
- [x] 지식 가중치와 고정 지식 규칙, 정리 후보 표시와 검토 후 삭제 경로
- [x] 검토·갱신 이력 저장: valid_from·valid_to, 이전 내용, 갱신 사유, 근거, 검토자 (런북·스킬은 C-9 PR, 지식 항목은 버전 기록)
- [x] negative test: 깨진 메트릭 이름, 없는 flag 키, 삭제된 워크로드를 넣어 검출 확인
- [x] C-6 골드패스 lint에 "값은 키로 참조" 규칙 추가
**변경안 v2 (2026-10-16)**
- [x] [P1] 참조 검증 대상에 테스트베드 추가: 지표 이름(Mimir)·로그 라벨(Loki)·도구 이름(MCP 도구 5개)·워크로드(order-api). flagd 키는 시뮬레이터 전용 — _`sero/kg/testbed_refs.py` TestbedResolver · `sero knowledge testbed` · `test_f4_testbed_refs.py`, 실측 k3d 21개 중 ok 18·판단 보류 3(Loki 없음 2, waiting_reason 시계열 없음) (2026-10-22)_
- [x] [P2] 판단 신호 추가: OWNER_CHANGED(소유자 변경), DEPENDENCY_MOVED(KG 호출 관계 변화) → needs_review — _`sero/kg/staleness.py` 기준선 비교(record_baseline·drift) · `test_f4_drift.py` (2026-10-22)_
- [x] [P2] 구성 드리프트 → 관련 스킬 needs_review — _2026-10-23 구현 — 검토 문서 Phase 7(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- F-1. 운영 지식그래프 구성
- B-4. 배포·설정 이력 조회
- D-8. 도구 등록·실행 범위 관리 (도구 레지스트리)

## 완료 기준
- [x] 현재 상태와 맞지 않는 지식을 표시한다.
- [x] 갱신 근거와 이전 내용의 이력을 조회한다.
- [x] [P2] 서비스 의존성·소유자를 바꾸면 관련 스킬이 needs_review 로 표시된다. — _`test_f4_drift.py` — 호출 관계 추가·런북 담당 변경 시 needs_review (2026-10-22)_

## 기술 스택
후보: Git, F-1 그래프 저장소, 사건 DB, Prometheus·Loki·Kubernetes API

## 결과물
지식 검토·갱신 기능, 이력

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `F-4-knowledge-review`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 13건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/kg/staleness.py`(broken·needs_review, resolver 5종, REVISION_CHANGED), `LINT_HARDCODED_VALUE`, `test_knowledge.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# F-5. 대응 결과에서 개선점 추출

## 목적
실제 대응에서 부족했던 절차를 찾는다.

## 기능 내용
누락 확인·잘못된 분기·실패한 조치·불필요한 조회를 결정론적 규칙으로 실행 기록에서 찾고, 모든 항목에 실제 기록(이벤트 ID)을 근거로 단다. 지식 문제(knowledge_gap)와 실행 잡음(execution_noise)은 스킬 개선에서 분리한다. LLM은 요약과 수정 가설 작성에만 쓴다.

## 작업
- [x] 개선 유형 정의: missing_check, wrong_branch, failed_action, unnecessary_query, knowledge_gap(→ F-4), execution_noise(→ D-8·인프라)와 탐지 규칙
- [x] 대응 기록 분석: D-3 노드 이벤트, E 승인·거절·수정 기록, E-9 검증 결과, A-8 주입 기록(B-12에서 조회)
- [x] 규칙 엔진: 유형별 탐지, out 키 사용 여부 데이터 흐름 분석, 반복 호출 검출
- [x] 개선 이유·근거 연결: 항목 형식(위치, 결함 종류, 근거, 근거 출처 ground_truth·human_correction·rule_only, 빈도, 근거 수준)
- [x] 근거 수준 판정: 규칙 + 실제 기록 + 정답 또는 사람 수정이 있으면 충분, 운영 사건의 사람 수정은 같은 위치 2건 이상일 때만 충분
- [x] 스킬·위치·유형별 묶기와 대표 사례 선정 (F-6 입력)
- [x] 시험: check 노드 제거 / 분기 조건 반전 / 효과 없는 조치 / 쓰지 않는 조회 / 도구 지연 각각이 올바른 유형으로 잡히는지
**변경안 v2 (2026-10-16)**
- [x] [P1] 입력에 MVP 반복 실행 결과(오답·규격 위반) 추가 — _`sero/improve/mvp_input.py` items_from_mvp · `sero improve extract --mvp` · `test_f5_mvp_input.py` (2026-10-22)_
- [x] [P2] 입력에 에이전트 궤적·반증 결과·기각 기록 추가 — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 개선 유형 추가: premature_closure(잔여 알럿·이상이 남은 종결), insufficient_action(조치량 부족, 예: 레플리카 고정 계산) — _`extract.py` premature_closure·insufficient_action(상한·정답 인자·사람 증액·닫은 뒤 재발) · `test_f5_new_kinds.py` (2026-10-22)_
- [x] [P2] 회고 문서 입력 묶음 생성(타임라인·원인·근거·조치·잔여 위험) — _`sero/improve/retro.py` build_retro_input · `test_f5_retro.py` (2026-10-22)_
- [x] [P2] 시험: 2026-10-14 복합 장애·부하 ×6 사례가 각각 새 유형으로 잡히는지 — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- B-12. 사건별 데이터 저장
- E-9. 복구 검증
- E-1. 조치안 검토·승인·거절 (승인·수정 기록 형식)

## 완료 기준
- [x] 개선 항목별로 실제 기록을 제시한다.
- [x] 근거 부족한 제안은 추가 검토 항목으로 구분한다.
- [x] [P2] 성급한 종결과 조치량 부족이 별도 유형으로 잡힌다. — _`test_f5_new_kinds.py` (2026-10-22)_

## 기술 스택
후보: Python 규칙 엔진, LLM API, 사건 기록 검색

## 결과물
개선점 추출 기능, 개선 항목 목록

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `F-5-improvement-extract`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 15건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/improve/`(유형·근거 수준·묶기), `docs/reports/F-5-F-6-defects.md`, `test_f5_extract.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# F-6. 런북 재작성·스킬 개선안 생성

## 목적
발견한 개선점을 대응 절차에 반영한다.

## 기능 내용
F-5 묶음을 스킬 그래프에 대한 구조화된 수정 연산(add_check, update_condition, update_action, add_branch, remove_node, update_instruction)으로 바꾸고, 같은 연산을 런북 절과 스킬에 동시에 적용한 초안을 만든다. 계획 밖 위치를 건드린 초안은 거부하고(최소 수정), C-10으로 두 문서가 일치하는지 확인한 뒤 draft PR로 저장한다. MVP는 개선안 후보 1개만 만든다.

## 작업
- [x] 개선 항목 반영: F-5 묶음 → 개선 계획(위치·연산·근거·기대 효과·위험도)
- [x] 수정 연산 6종 스키마와 적용기 (스킬·런북 양쪽, from 앵커로 런북 절 매칭)
- [x] 문서·스킬 초안 생성: LLM 출력은 연산 스키마로 제한
- [x] 최소 수정 검증기: 계획 밖 위치 수정 시 거부, remove_node는 높은 위험도 + G-8 퇴행 시험 필수
- [x] C-10 검사, 불일치 시 저장하지 않고 검토 항목 반환
- [x] 이전 버전과 비교: 런북 diff, skill.yaml diff, 변경표(연산 ↔ 근거 ↔ 기대 효과 ↔ 위험도), C-9 버전 등급 제안, 퇴행 시험 대상 목록
- [x] draft PR 저장 (활성 버전 유지) — [P2] GitHub 재발방지 PR(변경표·근거·회고 링크, 머지는 사람), 쓰기 권한 전에는 LocalReviewProvider 로 본문까지 (F-082) — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_
- [x] 시험: F-5 결함 스킬 5종에 올바른 연산이 나오는지, 계획 밖 수정이 거부되는지
**변경안 v2 (2026-10-16)**
- [x] [P2] 회고 문서 자동 생성(F-5 묶음 기반, 근거 이벤트 링크) — _`sero/improve/retro_doc.py` render_retro · `ImprovementService.retro` → `retros/<사건>.md` · `sero improve retro` (2026-10-22)_
- [x] [P2] 에이전트 조사 보고서 → SKILL.md 개선안 — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 드리프트 복구안(선언 구성으로 되돌리는 PR) 생성 — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- F-5. 대응 결과에서 개선점 추출
- C-7. 런북 스킬 변환
- C-10. 런북·스킬 일관성 검사

## 완료 기준
- [x] 수정 내용·이유·근거를 비교할 수 있다.
- [x] 런북과 스킬의 개선안을 검토 전 초안으로 저장한다.
- [x] [P2] 연쇄 장애 1건에서 회고 문서와 재발방지 PR 초안이 생성된다. — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: LLM API, Markdown, YAML, Git(PR)

## 결과물
런북·스킬 개선 초안, 비교 결과

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `F-6-improvement-draft`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 14건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/improve/ops.py`·`rewrite.py`(연산 6종·최소 수정 검증·C-10), `test_improve.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# F-7. 개선안 검토·승인

## 목적
운영자가 개선 내용을 검토한다.

## 기능 내용
F-6 초안 묶음(draft PR)을 GitHub PR 리뷰에서 검토하고 approve·request_changes·reject·partial로 결정한다. 승인은 재시험 후보 지정일 뿐이며 활성 버전은 F-8 통과 후에만 바뀐다. 승인은 묶음 해시에 묶고, 작성자와 승인자를 분리한다. 웹 화면은 조회용으로 둔다.

## 작업
- [x] 검토 화면·기록 구성: PR 템플릿과 봇(변경표, C-10 결과, 버전 등급, 근거 링크 자동 첨부), 조회용 웹 화면(FastAPI) — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_
- [x] 검토 기준: 근거 수준, 계획 밖 수정 여부, remove_node·승인 등급·verify 변경 위험, 불변식 영향, 버전 등급
- [x] 승인·반려 처리: 결정 4종과 상태 연결 (reviewed, F-6 반환·human_correction 근거화, 사유 코드 종료, 부분 재생성)
- [x] 검토자 자격(버전 등급별)과 작성자·승인자 분리, LLM 검토는 승인으로 세지 않음
- [x] 승인 바인딩: 묶음 변경 시 승인 무효화
- [x] 재시험 후보 지정: G-8 대상 사례 목록 전달
- [x] 통합 검토 큐: F-3 자동 반영 관계, F-4 needs_review·정리 후보
- [x] 시험: 승인 후 수정 시 무효화 / 작성자 본인 승인 거부 / 자격 미달 거부 / 승인 후에도 활성 버전 유지
**변경안 v2 (2026-10-16)**
- [x] [P2] 승인 우회 방지: 승인 중 대상·인자를 사건 범위 밖(다른 서비스·네임스페이스)으로 수정하면 사유 + 두 번째 승인자 필수 — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 통합 검토 큐에 드리프트 복구안·재발방지 PR 추가 — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- F-6. 런북 재작성·스킬 개선안 생성
- C-9. 스킬 검토·버전 관리

## 완료 기준
- [x] 승인·반려 이유와 검토자가 기록된다.
- [x] 재시험 전 기존 실행 버전을 유지한다.
- [x] [P2] 범위 밖 대상 수정이 단독 승인으로 실행되지 않는다. — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: GitHub PR 리뷰, Git, FastAPI(조회 화면)

## 결과물
개선 검토 기능, 검토 기록

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `F-7-improvement-review`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 13건 · 남음 0건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/review/`(결정 4종·자격·작성자/승인자 분리·승인 바인딩), `test_f7_review.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# F-8. 개선 버전 재시험·적용

## 목적
검증한 개선 버전을 운영 절차에 반영한다.

## 기능 내용
G-8 재시험 결과를 5개 기준(개선 대상 통과, 기존 성공 사례 퇴행 0건, 미확인 결과 없음, 불변식 사후 조건 통과, 비용 한도)으로 판정하고, 통과한 버전만 활성 포인터를 원자적으로 바꾼다(샌드박스 → 운영). 이전 활성 버전은 남겨 두고, 적용 후 퇴행이 감지되면 이전 버전으로 자동 복원하고 알린다.

## 작업
- [x] 재시험 결과 확인: 통과 기준 5종 판정기, 반복 실행 다수결, 실패 종료 단계·비용 증가 집중 여부 확인
- [x] 활성 버전 갱신: 원자적 포인터 전환, 실행 중인 조사는 시작 버전 고정, 환경별 단계 적용(샌드박스 → 운영)
- [x] 적용·복원 이력 저장: 이전·새 버전, 판정 해시, F-7 승인 기록, 적용자, 시각
- [x] 이전 버전 복원 확인: 복원 연산, 관찰 기간 퇴행 감지(F-5) 시 자동 복원 + 알림
- [x] 시험: 퇴행 사례가 섞인 후보 거부 / 미확인 결과 후보 보류 / 적용 → 복원 → 재적용 후 상태 일치 / 전환 중 실행 중인 조사의 버전 유지

## 선행 작업
- F-7. 개선안 검토·승인
- G-8. 런북·스킬 개선 후 기존 사례 재시험
- C-9. 스킬 검토·버전 관리

## 완료 기준
- [x] 정한 재시험 기준을 통과한 버전만 적용한다.
- [x] 적용 이력을 남기고 이전 버전으로 복원할 수 있다.

## 기술 스택
후보: Git(태그·활성 포인터), C-9 활성 버전 API, 시험 실행 도구

## 결과물
버전 적용 기능, 시험·적용 기록

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 변경 없음 — 멀티 에이전트 비용은 D-3 토큰 집계값을 비용 기준에 그대로 쓴다.
- 작업 브랜치: `F-8-retest-apply`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 7건 · 남음 0건. 근거: `sero/apply/`(판정 5종·원자 전환·버전 고정·sandbox→default·자동 복원), `docs/reports/F-7-G-8-F-8-loop.md`, `test_loop.py`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# G-1. [Alert 1] 전체 대응 시나리오 시험

## 기능·작업 내용

- 메모리 제한 부족·애플리케이션 결함 사례 시험
- 알럿부터 조사·승인·실행·복구 흐름 확인
- 대응 기록을 런북·스킬 개선 과정에 연결

## 완료 기준

- 원인별 조사·조치 결과 기록
- 미승인 실행 차단·복구 판정 확인
- 개선에 필요한 대응 기록 전달

## 담당

김성언

---

# G-2. [Alert 2] 전체 대응 시나리오 시험

## 기능·작업 내용

- 자원 사용량 증가 사례 시험
- 서비스 영향·조치·복구 결과 확인
- 다른 알럿과 동시 발생하는 상황 시험

## 완료 기준

- 근거와 영향에 맞는 조치 제시
- 조치 후 자원·서비스 상태 확인
- 동시 알럿으로 인한 중복 조치 방지

## 담당

김성언

---

# G-3. [Alert 3] 전체 대응 시나리오 시험

## 기능·작업 내용

- 내부 결함·외부 연동 장애 사례 시험
- 로그·트레이스와 원인 후보 비교
- 원인별 조치 또는 인계 흐름 확인

## 완료 기준

- 내부·외부 원인을 근거로 구분
- 내부 조치 후 오류율·응답 확인
- 외부 문제는 인계 필요 상태로 기록

## 담당

김성언

---

# G-4. [Alert 4] 전체 대응 시나리오 시험

## 기능·작업 내용

- 이미지·설정 오류로 인한 배포 실패 시험
- 정상 버전 복원·승인·실행 흐름 확인
- 복원 후 배포·서비스 상태 확인

## 완료 기준

- 배포 실패 원인과 복원 내용 기록
- 승인 후 정상 버전 복원
- 복원 실패 시 후속 대응 안내

## 담당

김성언

---

# G-5. 실패·거절·정보 부족 시험

## 기능·작업 내용

- 조회·LLM 오류와 정보 부족 시험
- 승인 거절·조치안 수정·중복 요청 시험
- 부분 실행·복구 실패·중단 조건 확인

## 완료 기준

- 오류별 상태·사유 기록
- 미승인·수정된 조치 실행 차단
- 정보 부족과 복구 확인 불가 구분

## 담당

김성언

---

# G-6. [Alert 1] 동일 알럿의 다른 원인 시험

## 기능·작업 내용

- Alert 1을 원인 A, B로 각각 3회 이상 실행
- 실행마다 시각이나 limit 값을 조금씩 바꿔, 정해진 패턴에만 맞춘 판단인지 확인
- 고난도 변형: v2 배포 직후 점심 피크 (두 근거가 섞임)
- 원인 판정, 조치 선택, 근거 인용 결과 기록

## 완료 기준

- 알럿은 같고 판정과 조치는 원인별로 맞게 나옴
- 근거 없이 같은 조치를 고른 사례 0건
- 실행별 결과표 기록, 실패 사례는 원인 분석 후 F-5 개선점으로 연결

## 담당

김재걸

---

# G-7. 대응 방식별 비교 평가

## 기능·작업 내용

- 기본 스킬·RCA/KG 추가·개선 스킬 비교
- 동일한 장애·부하·모델·도구 조건으로 실행
- 원인 판단·복구·시간·누락·호출 수 집계

## 완료 기준

- 방식별 조건·결과를 같은 형식으로 비교
- 평가 정답을 조사 과정과 분리
- 성공·실패와 사례별 결과 함께 제공

## 담당

김성언

---

# G-8. 런북·스킬 개선 후 기존 사례 재시험

## 목적
개선으로 기존 대응이 나빠지지 않았는지 확인한다.

## 기능 내용
검토한 후보 버전으로 기존 성공 사례와 개선 대상 사례를 재실행한다. 조사 경로 변경은 저장된 도구 응답을 그대로 주는 기록 재생으로, 새 조회·조치 변경은 샌드박스에서 장애를 다시 주입하는 실환경 재현으로 확인한다. 스킬 버전 외 조건은 고정하고 A/A 실행으로 잡음 수준을 측정한다.

## 작업
- [x] 재시험 사례 선정: 개선 대상(F-5 근거 사건) / 영향 범위(F-6 퇴행 시험 대상) / 고정 회귀 세트(G-9, 분기마다 최소 1개) _(고정 회귀 세트는 G-9 스텁(`sero/replay/cases.py`))_
- [x] 기록 재생기: B-12에 저장된 어댑터 응답을 그대로 반환
- [x] 실환경 재현 실행기: A-8 주입 → policy-auto 실행 → 불변식 확인 → 초기화 _(시뮬레이터 주입 기준(A-8 스텁))_
- [x] 변경 유형별 방식 선택: update_condition·update_instruction·remove_node는 기록 재생 / add_check·add_branch·update_action은 실환경 재현 (기록 재생 시 unknown 표시)
- [x] 기존·후보 버전 시험: 모델 스냅샷·프롬프트·limits·시점 차단·주입 시나리오 고정, 사례마다 같은 횟수 반복 + A/A 잡음 측정
- [x] 성공·퇴행 결과 비교: 원인 정확도·방문 경로·조치안·불변식 회복·비용을 비교해 fixed·regressed·unchanged_pass·unchanged_fail·unknown으로 분류
- [x] F-8 전달: 결과표, 범주별 집계, 잡음 수준, 퇴행·미확인 목록, 실패 종료 단계, 트레이스 링크, 결과 해시
- [x] 시험: 일부러 퇴행을 넣은 후보 검출 / add_check 기록 재생의 unknown 표시 / A/A 차이가 잡음 범위 안인지
**변경안 v2 (2026-10-16)**
- [x] [P0] MVP 판정: 「MVP 시나리오」 5절 정답·오답(조치 이름 + 인자 범위 + 종결 유형)으로 시나리오별 5회 반복 판정, 정답 기록은 에이전트가 읽을 수 없는 위치 (G-9 와 합의)
- [x] [P1] 판정 비교 항목: 조치 이름 → 조치 이름 + 인자(허용 오차) + 잔여 알럿 0건 + 종결 유형
- [x] [P1] MVP 변형: 부하 세기·길이, 파드 어긋남(한 파드가 먼저 넘음·먼저 해제)
- [x] [P2] 고정 회귀 세트 추가: 복합 장애(flag + 하위), 부하 배수 변형(×1.5~×10), 설정 누락, 연쇄 장애 — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 실행 방식(캐시 / 단일 에이전트 / 병렬) 비교 — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_
- [ ] [P3] 테스트베드 S01·S02·S28 재현 (A-8) — ⏳ _P2·P3 단계 — 미착수_

## 선행 작업
- F-7. 개선안 검토·승인
- G-1. [Alert 1] 전체 대응 시나리오 시험
- G-9. 평가 데이터·정답 관리
- B-12. 사건별 데이터 저장 (check 노드 도구 응답 원문 저장 필요)
- 테스트베드 규격 v1 (김재걸 「에이전트 인터페이스」·「MVP 시나리오」, sero-testbed 6fb7a91) — [P0]

## 완료 기준
- [x] 기존 성공 사례와 개선 대상 사례를 모두 시험한다.
- [x] 퇴행과 미확인 결과를 적용 검토에 전달한다.
- [x] [P0] MVP 2개 × 5회 판정표가 정답·오답·규격 위반을 드러낸다.
- [x] [P2] 회귀 세트에서 퇴행·인자 불일치·잔여 장애가 판정에 드러난다. — _2026-10-23 구현 — 검토 문서 Phase 8(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: 스킬 실행 모듈, 기록 재생 어댑터, 시험 스크립트, A-8 장애 주입

## 결과물
재시험 기록, 버전별 비교 결과

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `G-8-case-retest`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 17건 · 남음 1건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `sero/replay/`(기록 재생·재현·A/A 잡음·분류), MVP 판정 `sero/replay/mvp.py`·`docs/reports/G-8-mvp.md`(정답 `eval/mvp/answers.yaml` 은닉)
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).

---

# G-9. 평가 데이터·정답 관리

## 기능·작업 내용

- 실행별 기록 항목
  - 시나리오 ID, 주입 원인, 파라미터, 주입/복구 시각
  - 정답 원인, 정답 조치
  - 에이전트 출력 (후보, 조치, 도구 호출)
  - 시간 지표 (알럿→판정, 알럿→복구)
- 정답은 에이전트 계정이 접근 못 하는 별도 저장소에 보관
- 주입 점검표: 정답을 드러내는 환경변수, 이미지 태그, 라벨, 어노테이션 금지
  - revision 시각과 내용, reset이 남긴 K8s 이벤트, k6 기본 User-Agent(트레이스에 k6로 찍힘)도 점검
- 부하 도구는 클러스터 밖에서 실행

## 완료 기준

- 모든 시험 실행이 같은 형식으로 기록
- 에이전트 자격 증명으로 정답 저장소 접근 불가
- 시나리오별 주입 점검표 통과
- G-7 비교 평가에 그대로 사용 가능

## 담당

김재걸

---

# G-10. 설치·실행·시연 문서 작성

## 목적
팀원이 환경을 구축하고 시연을 반복한다.

## 기능 내용
요구 사양·버전 고정표·비밀값·설치·동작 확인·시연 순서·초기화·문제 해결·재현 기록을 안내한다. 작성자가 아닌 팀원이 새 환경에서 묻지 않고 첫 시나리오를 끝까지 실행하는 것으로 검증한다.

## 작업
- [ ] 환경·버전 조건 정리: 요구 사양(A-2 실측값), 버전 고정표(로컬 클러스터 도구, OTel Demo, Prometheus·Loki·Tempo·Grafana·Collector, ArgoCD, Python, LLM 모델 스냅샷) — ⏳ _임시 결정 A7 — 검토 대기(`docs/devlog/v2-p2-review.md`)_
- [x] `.env.example`과 비밀값 처리 규칙 (실제 값은 Git이 무시하는 `.env`)
- [x] 반복 실행 안전한 설치 스크립트와 단계 설명
- [x] 동작 확인 스크립트: 메트릭·로그·트레이스 세 신호 조회, flag 키 검증, 스킬 검증기 통과
- [x] 실행·시연 순서 작성: G-1 첫 시나리오 → "같은 장애, 다른 프로파일" 시연, 단계별 기대 출력과 소요 시간
- [x] 초기화 스크립트(flag 원복, A-8 초기화, 상태 정리)와 재시연 가능 상태 확인
- [ ] 문제 해결 절: 4주차 결함(이미지 태그, flag 이름 불일치, Windows docker subprocess)부터 기록 — ⏳ _임시 결정 A8 — 검토 대기(`docs/devlog/v2-p2-review.md`)_
- [ ] 다른 팀원의 재현 확인: 새 환경 재현 1회 이상, 재현 기록 작성, 달랐던 점 반영 — ⏳ _임시 결정 A9 — 검토 대기(`docs/devlog/v2-p2-review.md`)_
- [ ] 시연 백업: 녹화본과 트레이스 기록 — ⏳ _임시 결정 A10 — 검토 대기(`docs/devlog/v2-p2-review.md`)_
**변경안 v2 (2026-10-16)**
- [x] [P0] 테스트베드 연결 문서: MCP 주소·접속 토큰 환경변수(값은 문서에 넣지 않음), 웹훅 수신 주소·토큰, RUN_STARTED_AT·incident_id 전달 경로, MVP 실행 순서
- [x] [P2] 팀 AI SRE 플레이북: 워크플로(캐시 → 에이전트 → 병렬 RCA → 반증 → 승인), 가드레일(차단 훅·승인 게이트·마스킹·드리프트), 예산(사건당 토큰 상한·초과 시 동작) — _2026-10-23 구현 — 검토 문서 Phase 9(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] MCP 서버 설치·권한·토큰 설정, 연쇄 장애 시연 순서 — _2026-10-23 구현 — 검토 문서 Phase 9(`docs/devlog/v2-p2-review.md`)_

## 선행 작업
- A-2. Kubernetes 테스트 환경 구축
- G-1. [Alert 1] 전체 대응 시나리오 시험

## 완료 기준
- [x] 문서 순서대로 첫 시나리오를 실행한다.
- [x] 비밀값은 예시값으로 표시하고 초기화 절차를 제공한다.
- [ ] [P0] 다른 팀원이 문서만 보고 MVP 1회를 끝까지 실행한다. — ⏳ _임시 결정 A11 — 검토 대기(`docs/devlog/v2-p2-review.md`)_
- [x] [P2] 플레이북만 보고 연쇄 장애 시연을 끝까지 실행한다. — _2026-10-23 구현 — 검토 문서 Phase 9(`docs/devlog/v2-p2-review.md`)_

## 기술 스택
후보: Markdown, Git, 설치·점검·초기화 스크립트

## 결과물
설치 안내, 시연 문서, 재현 기록

## 변경 이력
- 2026-10-16 변경안 v2 반영 — [카드 변경안 v2](https://github.com/team-sero/sero-agent/blob/feat/yunjae-base/docs/proposals/2026-10-16-card-changes-v2.md) 3절, 결정 F-077~F-085. 단계: [P0] 테스트베드 MVP(CPU 과부하·짧은 재시작) / [P1] MVP 변형 / [P2] 시뮬레이터 복합·연쇄 장애 / [P3] 테스트베드 확장.
- 작업 브랜치: `9-g-10-설치실행시연-문서-작성`

## 담당
조윤재

## 구현 대조 (2026-10-20)
- 체크 11건 · 남음 5건(2026-10-23 갱신 — 남은 것은 합의·팀원·테스트베드 확장 대기). 근거: `docs/install.md`·`demo.md`·`troubleshooting.md`·`reproduction.md`·`testbed.md`, `scripts/{setup,check,reset}.sh`, `.env.example`
- 기준: 구현 + 시험이 있으면 체크(타 담당 스텁·시뮬레이터 기준이면 괄호로 표시), 합의·타 담당 산출물·팀원 작업이 필요한 항목과 [P2]·[P3] 은 사유를 달아 남김. 카드 브랜치 스택 전 단계 `pytest tests/sero` 통과(G-10 1086 passed).
