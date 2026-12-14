
## 현재 스펙 <!-- spec -->

# sero/plugins/generate.py (C-8)

- CLI `generate`: 옵션 `--alert`(필수), `--service`(기본 `*`), `--namespace`, `--profile`, `--cause`, `--events-db`, `--store`, `--catalog`, `--json`, `-q/--quiet`.
- `--store` 없이는 초안만 출력한다. `--store` 면 C-5 등록 → C-7 변환 → C-9 draft 저장 + 제안 기록.
- 생성이 거부되면 종료 코드 1.
- 이벤트 DB 는 `--events-db` 또는 설정 `db.path` 파일이 있을 때만 연다.
- `build_services(state)` 는 `state.generator = None`, `state.neighbors = None` 을 둔다(교체 지점).
- `routers()` 는 `sero.api.routers.generate` 라우터를 등록한다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #53](https://github.com/team-sero/sero-agent/pull/53) `08637c6b9dcf` — generate CLI 명령과 서비스·라우터 훅 추가. (결정 배경: `raw/sero-agent/prs/53`)
- 2026-11-05 · [PR #49](https://github.com/team-sero/sero-agent/pull/49) `b8b3851c70ec` — sero serve 의 오케스트레이터에 다중 경로 기본 훅을 연결. (결정 배경: `raw/sero-agent/prs/49`)
- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — sero run 에 상한 초과 옵션, sero kg query service-context 추가 (결정 배경: `raw/sero-agent/prs/48`)
- 2026-10-27 · [PR #44](https://github.com/team-sero/sero-agent/pull/44) `0a8382cc58db` — sero/plugins/selection.py 신규: CLI sero select, 선택·웹훅 서비스 조립, 라우터 등록. (결정 배경: `raw/sero-agent/prs/44`)
- 2026-10-27 · [PR #43](https://github.com/team-sero/sero-agent/pull/43) `7d5c44c6c636` — plugins/consistency.py 추가: sero consistency CLI, build_services 에서 C-9·C-7 연결, /consistency 라우터 등록. (결정 배경: `raw/sero-agent/prs/43`)
- 2026-10-27 · [PR #42](https://github.com/team-sero/sero-agent/pull/42) `395767e61ecf` — sero/plugins/lifecycle.py 추가. `sero seed` CLI, SkillLifecycle 서비스 구성과 런북 변경 훅 연결, skills 라우터 등록. (결정 배경: `raw/sero-agent/prs/42`)
- 2026-10-27 · [PR #41](https://github.com/team-sero/sero-agent/pull/41) `c74d7c1d8098` — C-5 플러그인 추가: RunbookService 를 app.state.runbooks 로 연결하고 /runbooks 라우터를 등록. (결정 배경: `raw/sero-agent/prs/41`)
