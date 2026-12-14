
## body <!-- body -->

대부분 근거와 일치하나, 문서에 없는 사실(GPT-6 Luna 등 일부는 근거에 있음)을 제외하고 확정 표현·누락·플로우 불일치가 일부 있다. 특히 CI 설명과 카드 안내 댓글 관련 서술에 확인이 필요하다.

- **[미합의를 확정으로]** body > 규칙·한도: 'concurrency는 저장소·PR별 직렬화다' 및 questions의 cancel-in-progress 관련 항목 — cancel-in-progress 변경 이유는 추정임을 명시하고 본문에 이유를 쓰지 않도록 유지 _(근거: raw/sero-agent/prs/7 decisions: cancel-in-progress false의 직접 이유는 PR 본문에 없고 '취소 방지로 보인다'는 추정. 문서 본문은 이유를 단정하지 않아 문제 없으나 questions에서 '직접 이유'를 확인 대상으로 둔 것은 적절. 다만 ai-review.yml을 흐름도에서 확정 모듈로 표기)_
- **[누락]** body > 규칙·한도 (모델 입력·검증) — 검증 3항목과 검증 실패 시 미게시·확인 필요 표시 규칙을 추가 _(근거: AI_REVIEW_SETUP: 지적마다 재현 조건·기대/현재 결과·원본 근거·최소 교체 코드·회귀 테스트 제안을 요구하고, 수정 코드의 원본 매칭·변경 구간 연결·Python 문법을 검증하며 실패 시 게시하지 않고 확인 필요 이유를 표시. 문서는 '의미적 정확성을 보장하지 않는다'만 적음)_
- **[누락]** body > 규칙·한도 (리뷰 게시) — 위치 확인 필요 폴백과 일반 텍스트 무력화 규칙을 추가 _(근거: AI_REVIEW_SETUP: 위치가 불명확하거나 GitHub가 인라인 위치를 거부하면 Conversation '위치 확인 필요'에 코드 블록으로 남기며 API를 재호출하지 않음. 일반 텍스트 Markdown·HTML·링크·멘션 무력화(safe_text)도 문서에 없음)_
- **[누락]** body > 규칙·한도 (활성화·적용 범위) — 라벨 생성 위치, 주문·결제 저장소 미적용, PR 코드 미실행을 명시 _(근거: AI_REVIEW_SETUP: sero-agent에 ai-review 라벨을 만들고 주문·결제 저장소에는 워크플로·CI·Secret을 추가하지 않음; PR 코드는 checkout·실행하지 않음. 문서는 '설정(sero-agent만)'만 언급)_
- **[누락]** body > 규칙·한도 (모델 입력) — '변경 파일'과 '텍스트 코드'로 정확히 표기 _(근거: 근거: PR 제목·본문·변경 파일·diff, repositories.json의 모든 저장소 텍스트 코드, PROJECT_SPEC.md 전체. 문서는 '변경 파일'을 빼고 '저장소 코드'로 축약)_
- **[기타]** flow.edges / 흐름 절 — method 엣지를 '방법론 참조' 등으로 표기하고 라벨 재요청 분기를 노드로 추가 검토 _(근거: 근거에 setup→wf, wf→main(SHA 조회), wf→tool 관계는 있으나 REVIEW_METHOD가 tool에 '렌더링·검증 방법'을 전달한다는 관계는 문서 설명일 뿐 구현 흐름이 아님. 또한 자동 리뷰 1회/라벨 재요청 분기가 맵에 없음)_
- **[근거 없음]** body > 규칙·한도 'CI: 모든 PR에서 unittest' — 문제 없음. 근거 간 불일치(PR7 summary) 때문에 미합의 절에 한 줄 언급 고려 _(근거: PR 7 summary는 'CI는 모든 PR과 main push에서 돈다'고 하나 AI_REVIEW_SETUP과 decisions는 'push는 main 한정'. 문서는 spec(최신)을 따라 정확. 그러나 'unittest' 한정은 AI_REVIEW_SETUP 근거에 있음)_
