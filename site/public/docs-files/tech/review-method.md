# 코드 리뷰 절차의 근거와 적용

현재 GPT-6 Luna와 단일 Responses 호출을 유지합니다. 추가 Agent/API 호출·유료 마켓플레이스 리뷰 서비스를 연결하지 않았습니다.

검토한 공개 자료:

- [Sentry code-review skill](https://github.com/getsentry/skills/blob/main/skills/code-review/SKILL.md): 실행 오류·호환성·부작용과 실제 요구사항을 검토하는 관점.
- [Anthropic pr-review-toolkit](https://github.com/anthropics/claude-code/blob/main/plugins/pr-review-toolkit/agents/code-reviewer.md): 프로젝트 지침과 실제 코드 근거를 비교하고 오탐을 걸러내는 관점.

외부 코드를 설치·복사한 것이 아니라 위 원칙을 참고해 프로젝트 계약에 맞는 독립 지침을 작성했습니다. Sentry의 Django 전용 규칙, Claude 전용 도구·멀티 Agent·자동 승인 절차는 가져오지 않았습니다.

Plugin Management 검색에서는 GitHub, Codex Security, Superpowers 등 후보가 확인됐지만 이것들이 기존 OpenAI API 요청의 리뷰 정책을 자동으로 바꾸지는 않습니다. 기존 호출이 `.github/skills/sero-code-review/SKILL.md`의 본문을 instructions에 실제로 포함하도록 연결했습니다.

출력은 재현 조건·기대/실제 결과·원본 근거·최소 교체 코드·회귀 테스트 제안을 포함합니다. 원본 불일치·모호한 교체 위치·변경 구간과 무관한 수정·Python 문법 오류가 있으면 해당 수정 코드를 게시하지 않고 확인 필요 이유를 표시합니다.

이 검증은 수정안의 의미적 정확성을 보장하지 않습니다. 모델이 작성한 테스트나 PR 코드를 실행하지 않으며, 회귀 테스트는 제안으로 표시합니다. 리뷰가 지목한 사례와 정상 사례에 실제 시험이 필요합니다.

구현 요약과 수정 제안은 한 번의 JSON 응답을 파싱해 표시합니다. GitHub 리뷰 API의 본문·코드 줄 댓글 구성을 사용하며, 적용 가능한 전체 줄 수정만 suggestion으로 제공합니다. 각 재요청은 새로운 COMMENT 리뷰로 남기고, Conversation의 요약은 최신 상태로 갱신합니다.

일반 텍스트는 Markdown·HTML·링크·멘션을 생성하지 못하도록 렌더링하고, 코드 블록의 경계는 별도로 보호합니다. 위치를 연결하지 못한 수정은 자동 적용 가능한 suggestion으로 표시하지 않습니다.
