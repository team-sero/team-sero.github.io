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
