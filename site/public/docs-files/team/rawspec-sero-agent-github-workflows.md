
## 현재 스펙 <!-- spec -->

# .github/workflows

## ai-review.yml (SERO AI Review)
- 트리거: `pull_request_target` types `opened`, `synchronize`, `reopened`, `ready_for_review`, `edited`, `labeled`.
- 권한: `contents: read`, `pull-requests: write`, `issues: write`. `pull-requests: write`는 PR 조회와 코드 줄 댓글을 포함한 리뷰 게시에 쓴다.
- 동시성: `sero-ai-review-${{ github.repository }}-${{ github.event.pull_request.number }}`, `cancel-in-progress: false`. 실행 중인 작업은 유지한다. 같은 그룹의 대기 작업은 GitHub가 합칠 수 있다.
- 실행 조건: Draft가 아니고 head 저장소가 base 저장소와 같을 때만(fork 제외). 타임아웃 15분.
- 신뢰 소스 결정 단계(`Resolve trusted review source`, id `source`):
  - 저장소가 `team-sero/sero-agent`가 아니면 실패한다.
  - `GITHUB_TOKEN`(`github.token`)으로 `https://api.github.com/repos/team-sero/sero-agent/git/ref/heads/main`을 조회해 최신 main의 SHA를 얻는다(타임아웃 30초).
  - 40자리 소문자 hex가 아니면 `Invalid trusted main commit SHA`로 실패한다.
  - 조회 실패 시 이전 버전으로 대체하지 않고 실패한다.
  - `vars.SERO_SPEC_SHA`와 PR base SHA는 더 이상 쓰지 않는다.
  - 결과를 `ref` 출력으로 남기고 `Trusted reviewer main commit: <sha>`를 로그에 찍는다.
- 해당 SHA의 `team-sero/sero-agent`를 checkout한다. 토큰은 `secrets.REPO_CONTEXT_TOKEN || github.token`, `persist-credentials: false`. PR 코드는 checkout하지 않는다.
- 리뷰 단계 환경변수: `GITHUB_TOKEN`, `OPENAI_API_KEY`, `OPENAI_REVIEW_MODEL`, `REPO_CONTEXT_TOKEN`, `PROJECT_READ_TOKEN`(신규, `secrets.PROJECT_READ_TOKEN`), `PR_NUMBER`. 실행 명령은 `python3 tools/ai_review.py`.
- `PROJECT_READ_TOKEN`은 Project #4 조회용이다. 미등록이면 `tools/ai_review.py`가 `REPO_CONTEXT_TOKEN`을 쓴다.

## spec-check.yml (Specification and Reviewer Checks)
- 트리거: `push`(브랜치 `main`만), `pull_request`(모든 PR). 권한 `contents: read`.
- `python3 -m unittest discover -s tests -v` 실행. checkout은 `persist-credentials: false`.

## notify-sero-pm.yml (Notify sero-pm)
- 목적: 변경이 생기면 `team-sero/sero-pm` 에 `repository_dispatch` 를 보내 code → raw → knowledge → 영향도 갱신을 시작시킨다.
- 트리거:
  - `push`: 브랜치 `main`.
  - `pull_request`: types `opened`, `synchronize`, `reopened`, `ready_for_review`, `edited`(신규), `closed`.
  - `issues`: types `opened`, `edited`, `closed`, `reopened`.
- 권한: `permissions: {}`. checkout·코드 실행 없음. PR 코드를 읽지 않는다.
- job `notify`: `ubuntu-latest`, `timeout-minutes: 2`. 단계 1개(`repository_dispatch → team-sero/sero-pm`).
- 환경변수: `GH_TOKEN`(`secrets.SERO_PM_DISPATCH_TOKEN`), `REPO`(`github.event.repository.name`), `EVENT`(`github.event_name`), `ACTION`(`github.event.action`), `NUMBER`(`github.event.pull_request.number || github.event.issue.number || ''`), `SHA`(`github.sha`).
- 동작:
  - `GH_TOKEN` 이 비어 있으면 `SERO_PM_DISPATCH_TOKEN 없음 — 건너뜀` 을 찍고 `exit 0`. 실패 표시 없이 끝난다.
  - 있으면 `gh api repos/team-sero/sero-pm/dispatches` 로 `event_type=repo-changed` 를 보낸다.
  - `client_payload` 키: `repo`, `event`, `action`, `number`, `sha`.
  - 전송이 실패해도 `dispatch 실패 — sero-pm 의 정기 확인(6시간)이 따라잡는다` 를 찍고 성공으로 끝난다.
- 시크릿 `SERO_PM_DISPATCH_TOKEN`: fine-grained PAT, 대상 저장소 `team-sero/sero-pm` 하나, 권한 Contents = Read and write. 등록 전에는 아무 동작도 하지 않는다.
- 파일 주석상 같은 파일을 sero-agent·sero-testbed·sero-order-api·sero-payment-mock 에 둔다.

## 공통
- 액션은 커밋 SHA `11d5960a326750d5838078e36cf38b85af677262`로 고정한다. (notify-sero-pm.yml 은 외부 액션을 쓰지 않는다.)

## 변경 이력 <!-- changelog -->

- 2026-10-22 · [PR #34](https://github.com/team-sero/sero-agent/pull/34) `1b8d5c76cac2` — ai-review.yml 리뷰 단계에 PROJECT_READ_TOKEN 환경변수를 추가했다. notify-sero-pm.yml의 pull_request types에 edited를 추가했다. (결정 배경: `raw/sero-agent/prs/34`)
- 2026-10-19 · [PR #31](https://github.com/team-sero/sero-agent/pull/31) `f241b829d9e1` — notify-sero-pm.yml 추가. 저장소 변경 시 sero-pm 에 repo-changed 신호를 보낸다. (결정 배경: `raw/sero-agent/prs/31`)
- 2026-10-12 · [push 3a21513..2a6a0ab](https://github.com/team-sero/sero-agent/commit/2a6a0abe319714fdfcb5a1d29bafdaa9cf918ff8) `2a6a0abe3197` — ai-review.yml: pull-requests 권한 read→write 변경. 신뢰 소스를 SERO_SPEC_SHA/PR base SHA 대신 GitHub API로 조회한 최신 main SHA로 결정 (결정 배경: `raw/sero-agent/pushes/3a21513-2a6a0ab`)
- 2026-10-12 · [PR #7](https://github.com/team-sero/sero-agent/pull/7) `db1e0aa1701e` — ai-review.yml에 `labeled` 트리거를 추가했다. concurrency의 `cancel-in-progress`를 false로 바꿨다. 권한 `pull-requests`를 write로 올렸다. spec-check.yml의 push는 main 브랜치로 한정했다. (결정 배경: `raw/sero-agent/prs/7`)
- 2026-10-12 · [PR #5](https://github.com/team-sero/sero-agent/pull/5) `d78b81e95afb` — ai-review.yml 권한에 `pull-requests: read` 추가. 나머지 트리거·조건·단계는 그대로. (결정 배경: `raw/sero-agent/prs/5`)
- 2026-10-12 · [PR #3](https://github.com/team-sero/sero-agent/pull/3) `9d456d801ba9` — ai-review.yml(pull_request_target 기반 OpenAI 리뷰)과 spec-check.yml(unittest CI) 신규. (결정 배경: `raw/sero-agent/prs/3`)
