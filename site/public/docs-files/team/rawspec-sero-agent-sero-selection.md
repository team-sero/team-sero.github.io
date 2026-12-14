
## 현재 스펙 <!-- spec -->

# sero/selection (D-2)

## select_skill(signal, *, lifecycle, registries=None, probe=None, profile=None, vocab=None, context_vocab=None, stale_check=None, stale_queue=None, events=None, route=None) -> SelectionResult
- 입력: B-10 사건·알럿 dict 또는 정규화된 `Signal`. 어휘집으로 정규화한다. `profile` 을 주면 덮어쓴다.
- 후보는 `lifecycle.list_active()` 의 활성 스킬만이다.
- 스킬별 평가 순서. 처음 실패한 단계가 그 스킬의 거절 사유다.
  1. `applies_when.alerts` → ALERT_MISMATCH
  2. `applies_when.services`(정확 일치 또는 `*`) → SERVICE_MISMATCH
  3. profile(활성 포인터 프로파일 = 사건 프로파일, applies_when.profile 포함) → PROFILE_MISMATCH
  4. `applies_when.signals` 조건식이 모두 참(UNKNOWN·오류는 불일치) → SIGNAL_MISMATCH
  5. `context.required` 가 프로브로 조회 가능 → CONTEXT_UNAVAILABLE
  6. `stale_check` 콜백(F-4 자리, 기본 없음)이 broken 이면 → STALE_KNOWLEDGE
  - `needs_review` 는 선택을 막지 않고 warnings(NEEDS_REVIEW)만 남긴다.
- 구체성 점수: 알럿 1 + 서비스(정확 2 / `*` 1) + 프로파일(명시 1 / 생략·`*` 0) + signals 조건 수. context 는 가중치 0이다.
- 최고 점수 1개면 선택. 최고 점수 동률이면 선택하지 않고 AMBIGUOUS.

## 사유 코드(no_match_reason)
NO_ALERT_MATCH · PROFILE_MISMATCH · ONLY_DRAFT · CONTEXT_UNAVAILABLE · AMBIGUOUS · STALE_KNOWLEDGE.
- 가장 멀리 간 단계 기준 우선순위: AMBIGUOUS > STALE_KNOWLEDGE > CONTEXT_UNAVAILABLE > ONLY_DRAFT > PROFILE_MISMATCH > NO_ALERT_MATCH.
- ONLY_DRAFT: 활성 스킬은 안 맞지만 사건에 맞는 draft·reviewed 버전이 있을 때. rejected 에 NOT_ACTIVE 로 남긴다.
- 스킬별 거절 사유(rejected[].reason)에는 위 단계 코드와 NOT_ACTIVE 가 있다.
- 선택 실패에도 결과를 돌려주며 next_steps 로 후속 경로를 안내한다.
  - NO_ALERT_MATCH·PROFILE_MISMATCH → explore(D-4, read_only) + generate(C-8, POST /generate/runbook)
  - ONLY_DRAFT → review(C-9)
  - CONTEXT_UNAVAILABLE → provide_context
  - AMBIGUOUS → human_choice(D-7)
  - STALE_KNOWLEDGE → knowledge_review(F-4). `stale_queue` 훅이 있으면 broken 건을 넘기고 queued=true.

## 조사 경로 route (auto|cache|agent, 기본 auto)
- auto: 스킬을 고르면 cache, 못 고르면 agent.
- agent 요청: 스킬을 골라도 agent. 선택된 스킬의 SKILL.md 는 참고 자료다.
- cache 요청인데 스킬이 없으면 agent(route_reason 에 "cache 요청" 포함).
- 그 외 값은 ValueError.
- 결과에 `route`·`route_reason` 이 들어간다.

## 이벤트
`events` 가 있으면 `skill.selected` / `skill.no_match` 를 기록한다. trace 는 skill_id·skill_version 이고 payload 에 route 가 들어간다. 반환값에 event_id 가 들어간다.

## 대체 후보
`sero.kg.relations` 가 있으면 F-3 `alternative_to` 중 조건을 만족하는 활성 대체 스킬을 alternatives 로 붙인다(참고용, 선택을 바꾸지 않음). 모듈이 없으면 빈 목록이다.

## context 어휘와 프로브
- `catalog/context.yaml` 이 항목 ID → 읽기 도구 ID(`tools`) 또는 내부 지식원(`provider`)을 정한다. 선택적으로 `probe` 를 둔다. `load_context_vocab()` 으로 읽는다.
- 어휘에 없는 항목은 항상 불가(`unknown_context`).
- `RegistryProbe`(기본): 도구가 모두 레지스트리에 read 도구로 등록돼 있으면 가능. 레지스트리가 없으면 불가. provider 항목은 `providers` 에 이름이 있어야 가능.
- `ToolRunnerProbe`: 레지스트리 확인 후 항목당 가벼운 조회 1건을 실제 호출. 실패하면 probe_failed. 서비스·네임스페이스가 없으면 호출 생략.
- `StaticProbe(unavailable=...)`: 지정 항목만 불가(시험·시연용).

## 시험표
`python -m sero.selection.report --out docs/reviews/D-2-selection.md` 로 재생성한다. A-8 시나리오 알럿으로 사건을 만들어 일치 4, 불일치 6, 구체성 1 사례와 14개 시나리오 결과를 표로 만든다.

## 변경 이력 <!-- changelog -->

- 2026-10-27 · [PR #44](https://github.com/team-sero/sero-agent/pull/44) `0a8382cc58db` — 신규. 결정론적 스킬 선택(select_skill), context 어휘·프로브, 사유 코드 6종, 구체성 점수, route(cache|agent) 결정, 이벤트 기록, 시험표 생성기. (결정 배경: `raw/sero-agent/prs/44`)
