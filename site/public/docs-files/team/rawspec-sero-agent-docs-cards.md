
## 현재 스펙 <!-- spec -->

# docs/cards

- GitHub Project #4의 2026-10-12 스냅샷. B-0 포함 71개 카드가 `<ID>.md`로 있다. 카드 ID 형식은 `[A-G]-\d+`.
- `index.json`: `source`, `snapshot_date`, `cards[]`(`id`, `title`, `path`, `epic`, `issue`). 리뷰어는 이 인덱스로 카드를 읽는다.
- `README.md`: 카드 링크 목록. PR에는 `관련 카드: A-1, B-1`처럼 번호를 적는다. 모든 백로그를 이번 PR의 요구사항으로 보지 않는다.
- 영역 에픽: A 테스트 환경·장애 재현, B 관측 데이터·알럿, C 런북·스킬, D 조사·원인 분석, E 조치·복구·보고, F KG·지식 개선, G 시험·평가.
- `A-1`만 `issue`가 `https://github.com/team-sero/sero-order-api/issues/1`이고 나머지는 null이다.
- 카드 파일은 `tools/sync_kanban.py`가 생성한다. 개별 수정은 금지한다.

## 변경 이력 <!-- changelog -->

- 2026-10-12 · [PR #3](https://github.com/team-sero/sero-agent/pull/3) `9d456d801ba9` — A-1~G-10 카드별 md 71개, README.md, index.json 신규. (결정 배경: `raw/sero-agent/prs/3`)
