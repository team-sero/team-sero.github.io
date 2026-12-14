# F-7 개선안 검토 PR 템플릿 (GitHubPRProvider 자리)

> 지금은 `LocalReviewProvider` 가 같은 내용을 지식 저장소 `proposals/<id>/review.md` 에 쓴다(`sero review show <id> --md`).
> GitHub PR 을 붙일 때(`sero/review/provider.py` `GitHubPRProvider`) 이 형식을 PR 본문으로 쓴다. 본문은 봇(`review_summary_md`)이
> 저장된 개선안만으로 결정적으로 만든다 — 시각·리비전처럼 바뀌는 값은 넣지 않는다.

## PR 메타

| 항목 | 값 |
|---|---|
| 브랜치 | `improve/<proposal-id>` (base: 지식 저장소 기본 브랜치) |
| 제목 | `[F-7] <skill-id> <base> → <new> (<개선 유형>)` |
| 상태 | draft PR (F-6 저장 = draft, 검토 시작 = ready for review) |
| 변경 파일 | `runbooks/<runbook-id>.md`(개선 런북), `skills/<skill-id>/<new>/`(draft 스킬 버전) |
| 라벨 | `F-7`, `grade:<MAJOR|MINOR|PATCH>`, `retest:<replay|live>` |
| 리뷰어 | 등급별 역할(MAJOR lead · MINOR lead/owner · PATCH +reviewer), 작성자(`sero-improve`/요청자) 제외 |

## 본문 (봇 요약)

```markdown
## [F-7] sk.pod-restart 1.1.0 → 1.2.0 (wrong_branch)

- 개선안 `prop-…` · 묶음 `bun-…` · 작성자 `sero-improve`
- 버전 등급 **MINOR** (검토 역할: lead/owner, replay 필수)
- 내용 해시 `sha256:…` — 승인은 이 해시에 묶인다(묶음이 바뀌면 승인 무효)
- 승인 = 재시험(G-8) 후보 지정. 활성 버전은 F-8 적용 전까지 그대로

### 변경표
| 연산 | 위치 | 근거 | 기대 효과 | 위험도 | 재시험 |

### 검토 기준
| 기준 | 결과 | 내용 |      ← 근거 수준 · 계획 밖 수정 · 위험 변경 · 불변식 영향 · 버전 등급 · C-10 일관성

### 재시험 대상(G-8) N건
| 시나리오 | 기대 분기 | 종류 | 방식 |

### 근거 링크
- `evt:…`
```

## 리뷰 결정 ↔ 서비스

| PR 리뷰 | `ReviewService.decide` | 결과 상태 |
|---|---|---|
| Approve | `approve` | approved (재시험 후보, 활성 버전 그대로) |
| Request changes | `request_changes` | changes_requested + `improve/feedback/<bundle>.jsonl`(human_correction) |
| Close (사유 라벨) | `reject` + `reason_code` | rejected |
| Comment "partial: 0,2" | `partial` + `ops` | 원 PR superseded, 승인 연산만으로 새 PR(in_review) |
| 봇·LLM 리뷰 | `reviewer_kind=llm|bot` | 승인으로 세지 않음(approve 거부, 그 밖은 comment) |

- 해시 바인딩의 PR 판: 승인 시점 `headRefOid` 와 현재 head 가 다르면 승인 무효(`validate_approval`).
- 재시험(G-8)·적용(F-8) 결과는 PR 코멘트로 붙인다: 결과 해시·분류 집계·판정 해시.
