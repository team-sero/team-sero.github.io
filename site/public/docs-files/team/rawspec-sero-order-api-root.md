
## 현재 스펙 <!-- spec -->

# order-api 저장소 루트

## 의존성(`requirements.txt`)
* `fastapi==0.142.2`
* `uvicorn[standard]==0.53.0`
* `pydantic-settings==2.15.0`
* `asyncpg==0.31.0`
* `httpx==0.28.1`

## 로컬 개발
* 준비물: Python 3.11 이상(팀 기준 3.13), Docker Desktop.
* `compose.yaml`: 로컬 Postgres용. `postgres:17-alpine`, 사용자·비밀번호 `order`, DB `orders`, 포트 `5432:5432`, 볼륨 `pgdata`.
* `postgres:17-alpine`은 18부터 데이터 경로가 바뀌어 볼륨 경로가 안 맞아서 17로 고정했다.
* 5432가 이미 쓰이면 `15432:5432`로 바꾸고 `DATABASE_URL` 포트도 맞춘다.
* 결제사 `payment-mock`은 `sero-payment-mock` 저장소를 옆 폴더에 받아 `docker compose up -d --build`로 띄운다. 안 떠 있으면 주문 생성은 502.
* 실행: `docker compose up -d`, venv 생성, `pip install -r requirements.txt`, `python -m app`.

## 이미지 빌드
* `Dockerfile`, `.dockerignore`. 상세는 app 모듈 스펙.
* `.dockerignore`는 `.git`, `.venv`, `venv`, `__pycache__`, `*.py[cod]`, `.env`, `.vscode`, `.idea`, `compose.yaml`, `README.md`를 뺀다.
* 로컬은 k3d, 서버는 k3s의 `baemin` 네임스페이스에 올린다(Dockerfile 주석).

## 저장소 규칙
* `.gitattributes`: `* text=auto eol=lf`, `*.bat text eol=crlf`. 컨테이너와 쿠버네티스(리눅스)에서 돌 파일이라 LF로 고정.
* `.gitignore`: `.env`, `.env.*`는 제외하고 `!.env.example`만 허용. 공개 저장소라 비밀값을 올리지 않는다.

## 진행 단계(README)
1. 뼈대: 완료
2. 주문 API와 Postgres: 완료
3. 결제 호출: 완료
4. 요청 로그
5. OTel
6. 메모리 구조(처리 중 주문 버퍼, 주문 캐시)
7. Dockerfile과 v1 이미지

## 변경 이력 <!-- changelog -->

- 2026-10-14 · [push 403c0b6..5fa8eff](https://github.com/team-sero/sero-order-api/commit/5fa8eff206fa7345af91d0c61e5653719dea4bf5) `5fa8eff206fa` — 저장소 루트 신규 파일: README, requirements.txt, compose.yaml, Dockerfile, .dockerignore, .gitignore, .gitattributes (결정 배경: `raw/sero-order-api/pushes/403c0b6-5fa8eff`)
