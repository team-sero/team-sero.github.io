
## 현재 스펙 <!-- spec -->

# sero/generate (C-8 런북 신규 생성)

## 흐름
- `select_evidence(signal, ...)` → `EvidenceBundle`. 근거 원천은 모두 선택이다(`events`, `documents`, `neighbors`, `reports`). 없으면 그 부분은 (미확인).
- `generate_runbook(signal, evidence, generator=None, registries=...)` → `GeneratedRunbook`.
- `propose_runbook(...)` → `Proposal`: C-5 등록(있으면 update) → C-7 변환(C-10 일관성 훅) → C-9 draft 저장(`origin=generated`) → `proposals/<id>/{plan.json, runbook.md, status}` 기록.

## 근거
- 사건(`find_incidents`): `incident.created` 의 알럿·서비스로 일치 수준 `signal` > `alert` > `family`. `cause` 를 주면 그 원인 사건만. `tool.called`·`tool.result`·`expr.evaluated`(`atoms` 펼침)·`diagnosis.created`·`action.executed`·`action.verified` 를 읽는다. `action.verified` 는 `ok` 또는 `outcome == "success"` 를 성공으로 본다.
- 문서(`KeywordDocumentSource`): 저장소 `runbooks/*.md` + `catalog/seeds/upstream/**.md`. BM25(k1=1.5, b=0.75), 청크는 H3(없으면 H2). `SEED_COLLECTIONS_EXCLUDED` 기본 `scoutflo` 와 `README.md` 는 제외. 생성에는 이 Signal 을 다루는 문서만 최대 2개(`DOC_MAX`).
- 이웃(`ActiveSkillNeighbors`): 활성 스킬 중 같은 알럿·대표(첫) 알럿 계열이 같은 스킬(`alert_family`) 또는 도구를 공유하는 스킬(`shared_tools`).
- 보고서(`build_investigation_report`): 에이전트 단계 이벤트(`agent.step`, `agent.role_step`)에서 문제·절차·단계별 기대 결과·원인·조치를 만든다. 평가 정답(`fault.injected`)은 읽지 않는다. 에이전트 단계가 없으면 `None`.

## 출처 표기
`evt:<id>`, `doc:<path>#<fragment>`, `skill:<id>@<version>#<node>`, `rule:<name>`.

## 관문 규칙
1. C-6 검증 오류가 있으면 거부(`rejected`).
2. frontmatter 강제: `status: draft`, `origin: generated`, `card: C-8`, `generator`.
3. 근거 묶음에 없는 출처를 인용하면 거부(`GENERATION_UNKNOWN_SOURCE`).
4. 출처도 (미확인)도 없는 항목은 미확인으로 간주하고 검토 항목을 남긴다.
- 결과에는 `provenance`, `unverified`, `review_items` 가 있다.

## 생성기
- `OfflineGenerator`: 결정적 조립. 분기는 과거 사건의 진단 원인별 1개, 근거 신호는 원인별 참 조건의 교집합(원인이 둘 이상이면 공통 조건 제외). 크기 비교 숫자는 `params`, 사건 서비스명은 `inputs.service` 로 일반화. 마지막은 `else` 원인 불명 → `escalate-unknown`.
- 보고서 원인은 구조화된 근거 신호가 없어 `false` 조건의 (미확인) 분기로 만든다. 제안만 된 조치는 (미확인).
- `LLMGenerator`: JSON Schema `{"markdown": str}` 로 출력 강제. 관문 미통과 시 거부.
- `get_generator(config)`: `config.llm.provider` 가 offline 이면 `OfflineGenerator`.
- `CascadeGenerator(topology)`: 노드 → 프록시 → 하위 서비스 층 구성. 소유권·호출 경로는 `TopologySource` 주입으로만 얻는다(KG 를 import 하지 않음). 자동 조치는 만들지 않고 `notify.oncall` 위임만 한다. 노드 소유자는 (미확인).

## 평가
`python -m sero.generate.loo --out docs/reports/C-8-loo.md`. C-1~C-4 런북 하나를 가리고 재생성해 원본과 비교한다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #53](https://github.com/team-sero/sero-agent/pull/53) `08637c6b9dcf` — 신규 패키지. 근거 선택, 초안 조립, 관문 검사, 제안 파이프라인, 에이전트 조사 보고서, 연쇄 장애 생성기, LOO 평가를 제공한다. (결정 배경: `raw/sero-agent/prs/53`)
