# 재현 기록 (G-10)

> 목적: 작성자가 아닌 사람이 **새 환경에서 묻지 않고** [install.md](../guide-install/) → [demo.md](../guide-demo/) 첫 시나리오까지 끝내는지 확인하고,
> 달랐던 점을 문서에 되돌린다. 아래 양식을 복사해 기록을 하나씩 추가한다(최신이 위).

## 진행 상태

- [x] R-1 작성자 머신, 새 디렉터리에 clone → setup → check(--full) → 시연 1~2절 (2026-10-09)
- [ ] **다른 팀원의 새 환경 재현 — 미완료**(카드 완료 기준). 최소 1회, 가능하면 macOS·Windows(WSL2) 각 1회
- [ ] 실클러스터(A-2) 환경 재현 — A-2 확정 후
- [ ] **팀원 재현(실제 테스트베드, [testbed.md §3.4](../guide-testbed/#34-내-기계에-실제-테스트베드를-띄워-재현-k3d-2026-10-22-확인) + [playbook.md](../playbook/)) — 팀원 실행 대기**
- [ ] 시연 녹화 — 사람이 해야 한다(코드로 대신하지 않는다)

> **작성자 실측만 — 팀원 실행 대기.** 아래 R-1 은 작성자 본인 머신 기록이다. 팀원 칸(R-T1~)은 비어 있고, 채워지기 전까지 "문서만 보고 따라 할 수 있다"는 확인되지 않은 것이다.

## 기록 양식

```markdown
### R-<번호> <날짜> <기록자> — <한 줄 요약: 성공/부분/실패>
- 환경: OS·버전 / CPU·메모리 / Python 버전(`python3 -V`) / ensurepip 유무 / git 버전 / 브라우저 / 네트워크 조건(프록시 등)
- 시작 상태: 저장소 URL·브랜치·커밋(`git log --oneline -1`), 기존 .venv·pip 캐시 유무
- 따라 한 문서: install.md §3 (스크립트) | §4 (손으로), demo.md 1~5절 중 어디까지
- 단계별 결과·소요 시간:
  | 단계 | 명령 | 결과 | 시간 |
  |---|---|---|---|
  | 설치 | scripts/setup.sh | | |
  | 재설치(멱등) | scripts/setup.sh | | |
  | 동작 확인 | scripts/check.sh [--full] | | |
  | 첫 시나리오 CLI | sero run --scenario bad-deploy-crash … | | |
  | 첫 시나리오 화면 | sero viz → ③④⑤ | | |
  | 초기화 | scripts/reset.sh --yes | | |
- 질문 없이 끝났나: 예 / 아니오(어디서 막혔고 누구에게 무엇을 물었나)
- 문서와 달랐던 점: (출력·버전·경로·시간 차이)
- 반영: (고친 문서·스크립트, 또는 이슈 번호)
```

## 팀원 재현 기록 칸 (비어 있음 — 팀원이 채운다)

| 번호 | 누가 | 언제 | 환경(OS·docker·k3d·Python) | 결과(성공/부분/실패) | 문서와 달랐던 점 |
|---|---|---|---|---|---|
| R-T1 | (팀원 실행 대기) | | | | |
| R-T2 | (팀원 실행 대기) | | | | |
| R-T3 | (팀원 실행 대기) | | | | |

각 기록의 단계별 표는 위 "기록 양식"을 쓴다. 실제 테스트베드까지 하면 `scripts/testbed/up.sh` → 수신기 → `scripts/testbed/scenario.sh cpu` → `scripts/testbed/judge.py` 결과를 함께 적는다.

---

### R-1 2026-10-09 조윤재(에이전트 실행) — 성공 (단, 같은 머신·작성자 환경)

- 환경: Ubuntu 22.04.5 LTS, Linux 6.8 x86_64 / Ryzen 9 7845HX, 메모리 30 GiB / Python 3.10.12(**ensurepip 없음**) / git 2.34.1 /
  node v12.22.9 / 네트워크 있음, `~/.cache/pip` 35 MB 있음(이전 설치 캐시)
- 시작 상태: `git clone -b feat/yunjae-runbook-skill-pipeline ~/sero-agent <임시 디렉터리>` — 로컬 저장소에서 clone(커밋 `5686fbb`).
  **Phase 17 파일이 아직 커밋 전이라** 작업 트리의 미커밋 파일(`scripts/{_lib,setup,check,reset}.sh`, `scripts/sim_check.py`)을 clone 에 복사한 뒤 진행.
- 따라 한 문서: install.md §3, demo.md 0~2절(3~5절은 원 작업 디렉터리에서 실행 — demo.md 에 기록)
- 단계별 결과·소요 시간:

  | 단계 | 명령 | 결과 | 시간 |
  |---|---|---|---|
  | clone | `git clone -b … ~/sero-agent …` | 성공 | 0.05초 |
  | 설치 | `bash scripts/setup.sh` | 성공 — venv `--without-pip` + get-pip 경로, `.env` 복사, seed 생성 8, 작업 공간 활성 스킬 4종 | 11.5초(최대 RSS 124 MB) |
  | 재설치(멱등) | `bash scripts/setup.sh` | 성공 — venv 그대로, `.env` 덮어쓰지 않음, seed 건너뜀 8 | 2.5초 |
  | 동작 확인 | `bash scripts/check.sh` | 9항목 PASS | 6.6초 |
  | 전체 확인 | `bash scripts/check.sh --full` | 12항목 PASS(ruff·node --check·pytest 포함) | 240.9초(pytest 234초) |
  | 초기화 | `bash scripts/reset.sh --yes` | 성공 — 시뮬레이터 flag 원복 확인 PASS 3, 작업 공간 재생성, DB·저장소 삭제 후 seed 생성 8, `[SELECTED] sk.pod-restart@1.0.0` | 3.4초 |
  | 첫 시나리오 CLI | demo.md 1절 3개 명령 | bad-deploy-crash closed/recovered(0), oom-leak reject handed_off/rejected(3), policy-auto closed/recovered(0) | 각 약 2초 |
  | 타임라인 | demo.md 2절 | `trace.py --list` 사건 3개, 최근 사건 이벤트 91건 76줄 | 1초 미만 |

- 질문 없이 끝났나: 예(작성자 본인이라 의미 제한적).
- 문서와 달랐던 점:
  - 새 venv 에 **더 새 패키지**가 설치됨: fastapi 0.143.0(작성자 0.142.2), pydantic 2.14.0 / pydantic_core 2.50.0(2.13.5 / 2.46.5), tomli 2.5.0(2.4.1).
    전체 테스트는 통과.
  - 설치 시간은 pip 캐시가 있어서 짧았음 — 캐시 없는 머신 시간은 미측정.
- 반영: install.md §1 소요 시간·§2.1 버전 차이 주석, troubleshooting.md 1-3.
