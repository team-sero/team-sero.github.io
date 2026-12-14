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
