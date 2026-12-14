
## 현재 스펙 <!-- spec -->

# payment-mock (root)

## 역할
S.E.R.O 테스트 환경의 가짜 외부 결제사를 컨테이너로 띄우는 설정이다.

## 이미지 (Dockerfile)
* 베이스는 `python:3.13-slim` 이다.
* `requirements.txt` 를 먼저 설치하고 `app` 을 복사한다. 코드만 바뀌면 의존성 층은 캐시를 쓴다.
* uid 10001 사용자 `app` 으로 실행한다. root 로 돌리지 않는다.
* `EXPOSE 8090`, 실행 명령은 `python -m app` 이다.
* 서버에서는 같은 이미지를 k3s의 pg-external 에 올린다.

## 로컬 실행 (compose.yaml)
* 서비스 `payment-mock`, 이미지 `sero-payment-mock:dev`, 포트 `8090:8090` 이다.
* `restart: unless-stopped` 이다.
* healthcheck 는 `/healthz` 를 10초 간격, 타임아웃 3초, 재시도 3회로 호출한다.
* 시작은 `docker compose up -d --build`, 중지는 `docker compose down` 이다.

## 의존성 (requirements.txt)
* `fastapi==0.142.2`
* `uvicorn[standard]==0.53.0`
* `pydantic-settings==2.15.0`

## 저장소 설정
* `.gitattributes`: 줄바꿈은 LF 로 고정한다. `*.bat` 만 crlf 이다.
* `.gitignore`: 파이썬 캐시, 가상환경, `.env`, `.env.*` 를 제외한다. `.env.example` 은 예외로 올린다.
* `.dockerignore`: `compose.yaml`, `README.md` 등을 빌드 컨텍스트에서 뺀다.

## 운영 규칙 (README.md)
* 설정은 프로세스 메모리에만 있다. 워커 1개, 레플리카 1개로 돌린다.
* 다시 시작하면 설정은 기본값으로 돌아간다.
* 관리 API는 시나리오 러너만 부른다. 쿠버네티스에서는 pg-external 네임스페이스에 두고 Ingress로 열지 않는다.
* 계측과 로그 수집은 하지 않는다.

## 장애 시나리오 매핑
* S11 결제사 5xx: `error_rate`, `error_status`
* S12 결제사 지연: `latency_ms` (예: 3000)
* S13 결제사 연결 불가: 설정이 아니라 레플리카 0 으로 한다.
* S27 재시도 폭주: `max_concurrency` 와 짧은 지연 상승

## 변경 이력 <!-- changelog -->

- 2026-10-09 · [push 04d04c8..04d04c8](https://github.com/team-sero/sero-payment-mock/commit/04d04c86783fca34d08f839791947276eacead4a) `04d04c86783f` — 컨테이너 이미지, 로컬 compose 실행, 저장소 설정, README, 의존성 목록을 추가했다. (결정 배경: `raw/sero-payment-mock/pushes/04d04c8-04d04c8`)
