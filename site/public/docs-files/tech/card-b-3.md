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
