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
