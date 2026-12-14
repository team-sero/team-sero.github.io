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
