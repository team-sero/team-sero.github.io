# S.E.R.O

가상의 배달 주문 서비스에서 발생한 장애를 알럿으로 접수하고, 런북·스킬과 관측 근거로 조사한 뒤 운영자가 승인한 조치를 실행하고 복구를 검증합니다. 실제 대응 기록을 바탕으로 런북·스킬 개선안을 만들고 재시험합니다.

- [전체 기능 명세](../project-spec/): 목표, MVP, 구조, 공통 규약, 합의가 필요한 항목
- [전체 71개 카드](../kanban-71/): 최신 작업 내용·완료 기준·본문 담당
- [카드별 명세](../card-readme/): PR에서 카드 번호로 참조
- [AI 리뷰 설정](../guide-ai-review-setup/): OpenAI API 기반 GitHub Actions
- [저장소 역할과 조회 범위](https://github.com/team-sero/sero-agent/blob/main/docs/repositories.json)
- [주문 API 재시작 대응 런북 v2](../runbook-v2-pod-restart/): 온콜 조회·판단·승인 후 조치 절차
- [런북 v2 검증 요약](../review-order-api-pod-restarting-v2-validation/): 실행 확인 범위·보완 내역·미검증 항목

`SERO_Kanban_71_Cards.md`에는 B-0을 포함한 전체 71개 작업 카드가 정리돼 있습니다. 문서의 요구사항은 구현 완료를 뜻하지 않으며 진행 상태는 [GitHub Project](https://github.com/orgs/team-sero/projects/4/views/1)에서 확인합니다.

최신 카드 갱신: `python3 tools/sync_kanban.py`

로컬 검증: `python3 -m unittest discover -s tests -v`

협업: 작업 브랜치에 카드 번호를 넣고 PR에 관련 이슈를 적습니다. 첫 Ready PR은 AI가 자동 리뷰하고, 이후에는 `ai-review` 라벨로 한 번씩 재요청합니다. 구현 요약은 Conversation에, 수정안은 코드 줄 댓글에 표시하며 AI는 코드를 직접 수정하지 않습니다. 현재 적용 대상은 sero-agent만입니다.

## 구현: 런북·스킬·조사·KG·개선 루프 (C·D-2·D-3·F·G-8·G-10)

런북 → 스킬 변환, 스킬 기반 조사 실행, 운영 지식그래프, 개선 루프, 개발용 워크플로우 시각화의 구현은 `sero/` 패키지에 있습니다.
설치·실행·카드↔모듈 대응·문서 지도는 [docs/IMPLEMENTATION.md](../implementation/)에 정리했습니다.

```bash
scripts/setup.sh            # venv → pip install -e '.[dev]' → .env → seed → 시각화 작업 공간
scripts/check.sh            # 동작 확인
.venv/bin/sero viz          # http://127.0.0.1:8000/viz/
```

구현 시험은 pytest(`tests/sero/`, `.venv/bin/python -m pytest -q`)로, 위 로컬 검증(unittest)과 별도로 돕니다.

CPU 장애의 Skill ON/OFF 비교 평가는 [평가 실행 안내](../exp-skill-on-off/)를 참고합니다.
평가 명령을 명시적으로 실행하며, 같은 관측 자료로 조치안까지 비교합니다. 정답표 채점(선택)과 네 항목 1~5점 LLM 정성 평가를 구분합니다. [평가 폴더 안내](../guide-eval/).
