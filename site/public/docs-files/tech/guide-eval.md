# S.E.R.O 평가

실행 안내: **[Skill ON/OFF 비교 평가](../exp-skill-on-off/)**

평가 코드는 `sero/evaluation/`, 설정·프롬프트·사용 안내는 이 `eval/` 폴더에 있음. 실행은 저장소 루트에서 진행함. `evaluation`이라는 별도 폴더를 새로 만들지 않고 기존 평가 폴더를 사용함.

## 평가 흐름

```text
관측 응답 저장(capture)
 → 같은 자료로 Skill ON/OFF 조사(compare)
 → 시간·토큰·도구 호출·완료 여부 저장
 → 완료된 조사만 네 항목 1~5점 평가(judge-llm)
 → 로컬 보고서 + 선택적으로 LangSmith 피드백 전송
```

- 조사: 최신 `sero.graph.single.StandardInvestigator`를 사용함. 스킬 ON은 기존 선택기·Executor를 먼저 실행함.
- 평가: `gpt-6-luna`가 근거 일치·대안 원인 검토·미확인 표시·조치 판단을 각각 채점함.
- **현재 기본 점수는 v2, 1~5점.** 예전 v1의 0~4점 파일과 피드백은 보존하며 자동 환산하지 않음.
- [평가 지시문 코드](https://github.com/team-sero/sero-agent/blob/main/sero/evaluation/llm_judge.py) + [모델·점수 기준](https://github.com/team-sero/sero-agent/blob/main/eval/skill-comparison/llm-judge.yaml)을 조합함.
- 평가 프롬프트 전체 보기: `.venv/bin/python -m sero.evaluation prompt` — 모델 호출 없음.
- 명시적으로 명령을 실행할 때만 평가함. 일상적인 사건 조사에 자동 평가를 붙이지 않음.
- 실제 증설·롤백은 실행하지 않음. 승인된 골든 정답표 없이 진행하면 원인 정답률이 아니라 근거·런북과 판단의 일치도를 평가함.
