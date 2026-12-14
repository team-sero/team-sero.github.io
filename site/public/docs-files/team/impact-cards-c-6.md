
## 요약 <!-- summary -->

C-6은 런북·스킬 형식(스키마·검증기·lint·SKILL.md·테스트베드 경계)을 정의하는 카드로 20/23이 구현됐다. 남은 작업은 트레이스 속성·조치 이벤트 4종(A1), 진단 출력 스키마·closure(A2), 김성언 스키마와의 필드 경계(A3)이며 모두 합의·검토 대기다. 제공된 raw 스펙에는 schemas/, sero/formats/, sero/testbed/ 경계 형식을 다루는 모듈이 없어 직접 수정 대상은 색인에서 특정하지 못했다. 영향 범위는 이 형식을 따르는 카탈로그 스킬·런북, 시드·선택 모듈, 테스트베드 알럿 계약이다.

## 직접 수정 대상 <!-- direct -->

- `raw/sero-agent/specs/catalog__skills` — sk.* skill.yaml을 확정될 skill.yaml 형식(traces·조치 이벤트·diagnosis 출력·closure)에 맞춰 갱신한다. 현재 스펙은 closure(remediated·no_action·escalated·budget_exceeded)나 진단 출력 필드를 다루지 않는다.
- `raw/sero-agent/specs/docs__runbooks` — 예제 런북(RB-ORDER-001)이 런북 JSON Schema의 frontmatter(id, title, alerts, services, profile, invariants, owner, sources, last_validated)와 필수 절 8개를 만족하는지 맞춘다. 현재 메타는 id·version·alert·status·updated 중심이다.

## 영향 분석 <!-- impacted -->

- `raw/sero-agent/specs/sero__runbooks` — seed_runbooks·seed_skills가 frontmatter 파싱·검증과 skill.yaml/SKILL.md 적재에 형식을 소비: 런북·스킬 필수 필드나 파일 구성이 바뀌면 시드 적재와 검증 결과(failed 처리)가 달라진다.
- `raw/sero-agent/specs/sero__selection` — skill.yaml applies_when(알럿·서비스·프로파일·signals)과 catalog/context.yaml 어휘 소비: applies_when 구조와 Signal 어휘집(알럿 별칭 OrderApiPodRestarting·OrderApiCpuHigh, 정규명 SeroContainerCpuHigh)이 select_skill 매칭에 쓰인다.
- `raw/sero-agent/specs/sero__lifecycle` — skill.yaml(max_autonomy 등)과 status.json을 읽어 검토·활성화·분류: skill.yaml 필드가 바뀌면 classify_change 변경 분류와 일관성 검사 결과가 달라질 수 있다.
- `raw/sero-agent/specs/sero__consistency` — 스킬 궤적 검사(check_trajectory)와 조치·근거 이벤트 소비: 조치 이벤트 4종·트레이스 속성(skill_id·skill_version·node_id)이 확정되면 이벤트 형식이 바뀐다.
- `raw/sero-agent/specs/eval__mvp` — 정답 파일 answers.yaml이 closure·상태 값을 사용: closure 유형(remediated·no_action·escalated·budget_exceeded)과 진단 상태 값이 합의로 바뀌면 정답 값도 맞춰야 한다.
- `raw/sero-agent/specs/sero__replay` — load_answers·judge_run·evaluate_mvp로 진단 출력을 판정: 진단 출력 스키마(원인 후보·상태·closure)가 바뀌면 판정·리포트 로직이 영향받는다.
- `raw/sero-testbed/specs/k8s__tools` — 알럿 OrderApiCpuHigh·OrderApiPodRestarting 규칙과 웹훅 라벨 제공: 어휘집의 알럿 별칭·서비스(order-api)·네임스페이스(baemin) 정규화가 이 알럿 이름과 라벨에 의존한다.
- `raw/sero-agent/specs/sero__testbed` — 웹훅 파싱과 incident 이벤트로 알럿을 어휘집 값으로 정규화: 알럿·서비스 정규화 규칙이 바뀌면 incident 생성과 스킬 선택 입력이 달라진다.

## 충돌 / 리스크 <!-- risks -->

- **[미합의 사항] 임시 결정 A1~A3 미합의** — 트레이스 속성·조치 이벤트 4종(B-12 합의), 진단 출력 스키마·closure(김성언 합의), Skill 스키마 v1·도메인 프로파일 v0 필드 경계가 모두 임시 결정 검토 대기다. 하위 소비자가 임시값에 고정될 수 있다. _(근거: 카드 작업 목록의 미완료 3건, docs/devlog/v2-p2-review.md)_
- **[코드-스펙 갭] 카탈로그 스킬과 진단 출력 형식 불일치 가능** — sk.http-5xx·sk.deploy-failure 스펙에는 closure·진단 상태(confirmed 등)·다중 원인 출력이 없다. 카드는 구현됐다고 하나 카탈로그 반영 여부는 raw로 확인되지 않는다. _(근거: catalog/skills 스펙, 카드 완료 기준 [P2] 다중 원인 진단)_
- **[기존 정책 충돌] 런북 형식 불일치** — docs/runbooks의 RB-ORDER-001 메타(id·version·alert·status·updated)가 카드의 런북 frontmatter 필수 필드와 다르고, 절 구성도 필수 절 8개와 달라 보인다. _(근거: docs/runbooks 메타 vs 카드의 런북 형식 정의)_
- **[계약 변경] 알럿 이름 별칭 이중 체계** — 알럿 별칭(OrderApiCpuHigh)과 정규명(SeroContainerCpuHigh)을 병행한다. sero/runbooks에는 LINT_ALERT_ALIAS 경고가 있다. 매핑 방향이 어긋나면 스킬 선택이 실패한다. _(근거: 카드 변경안 v2 어휘집, sero__runbooks 변경 이력 PR #41, k8s/tools 알럿 규칙)_

## 확인 필요 <!-- questions -->

- [ ] 트레이스 속성(skill_id·skill_version·node_id)과 조치 이벤트 4종(요청·승인·실행·검증)의 필드는 B-12 와 합의돼 확정됐는가? (선행 미완료)
- [ ] closure 4종과 진단 상태 5종(confirmed·remediated·inferred·unresolved·refuted)은 김성언과 합의됐는가? (선행 미완료)
- [ ] 김성언의 Skill 스키마 v1·도메인 프로파일 스키마 v0 와 필드 경계는 어디까지로 확정하는가? (선행 미완료)
- [ ] 임시 결정 A1~A3 의 검토 결과가 나오면 기존 스킬 파일의 skill.yaml 을 소급 갱신할 것인가?
- [ ] docs/runbooks 의 RB-ORDER-001 은 카드의 런북 JSON Schema 를 통과하도록 frontmatter 와 필수 절로 맞추는가, 별도 형식으로 두는가?
- [ ] 알럿 별칭 OrderApiCpuHigh·OrderApiPodRestarting 과 정규명 SeroContainerCpuHigh 의 매핑은 어느 모듈이 책임지는가?
- [ ] 테스트베드 규격 v1 이 병합·확정됐는가? 레시피 unavailable 판정이 이에 의존한다. (선행 미완료)

## 근거(SSOT) <!-- basis -->

- `raw/sero-agent/specs/catalog__skills` — 식별자 `OrderApiCpuHigh`, 식별자 `OrderApiPodRestarting`, 식별자 `SKILL.md`
- `raw/sero-agent/specs/sero__runbooks` — 식별자 `F-083`, 식별자 `check`, 식별자 `find`
- `raw/sero-agent/specs/docs` — 식별자 `agent`, 식별자 `auto`, 식별자 `budget_exceeded`
- `raw/sero-agent/specs/sero__api` — 식별자 `alert`, 식별자 `limit`, 식별자 `markdown`
- `raw/sero-agent/specs/docs__runbooks` — 식별자 `OrderApiPodRestarting`, 식별자 `baemin`, 식별자 `order-api`
- `raw/sero-testbed/specs/k8s__tools` — 식별자 `OrderApiCpuHigh`, 식별자 `OrderApiPodRestarting`, 별칭·의도 '임시 웹훅 수신기'
- 모델 claude-sonnet-5-5 · 토큰 in 22,927 / out 2,820
