
## 현재 스펙 <!-- spec -->

# .github

## pull_request_template.md
PR 본문 섹션 5개를 요구한다.
1. 관련 카드: 예 A-1, B-1. 협업 설정·문서 작업이면 '없음'. 실제 이슈 URL도 첨부.
   - `관련 이슈:` 항목. 같은 저장소 이슈는 `#12` 또는 URL로 적는다. 병합 시 닫으려면 `Closes #12`. 초안 카드는 먼저 실제 이슈로 전환한다.
   - 권장 브랜치 예: `feat/A-1-order-api`, `fix/E-7-approved-action`.
2. 이번 PR의 구현 범위: 부분 구현인지, 카드 전체 완료인지 명시.
3. 변경 내용과 서비스 간 영향: 주문·결제·관측·Agent 인터페이스, 관련 저장소.
4. 검증: 실제 실행한 명령, 결과, 미검증 항목.
5. 남은 작업·합의 필요 사항: 후속 카드와 공통 규약 충돌을 구분.
   - 안내 주석: 최초 Ready PR은 자동 리뷰한다. 이후 재리뷰는 `ai-review` 라벨을 추가한다. 코드 커밋이나 설명 수정만으로는 AI를 재호출하지 않는다.

## 변경 이력 <!-- changelog -->

- 2026-10-12 · [PR #7](https://github.com/team-sero/sero-agent/pull/7) `db1e0aa1701e` — PR 템플릿에 관련 이슈 항목, 권장 브랜치 예시, 리뷰 재요청 안내 주석을 추가했다. 관련 카드 주석에 '협업 설정·문서 작업이면 없음'을 추가했다. (결정 배경: `raw/sero-agent/prs/7`)
- 2026-10-12 · [PR #3](https://github.com/team-sero/sero-agent/pull/3) `9d456d801ba9` — pull_request_template.md 신규. 관련 카드, 구현 범위, 서비스 간 영향, 검증, 남은 작업 항목을 둔다. (결정 배경: `raw/sero-agent/prs/3`)
