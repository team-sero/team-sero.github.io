
## 현재 스펙 <!-- spec -->

# sero/runbooks (C-5, C-9 seed 추가)

`VersionedStore` 위의 얇은 계층이다. Git 을 직접 호출하지 않는다. 저장 경로는 `runbooks/<runbook-id>.md`. 등록·수정·검증·조회·이력·변경 훅 규칙은 C-5 스펙과 같다.

## 시드 (`sero.runbooks.seed`)
`catalog/` 의 사람이 쓴 원본을 지식 저장소에 올린다. 모두 멱등이다(두 번 돌려도 새 리비전 없음).

- `seed_runbooks(service, catalog_dir, author="seed", reason="catalog seed")`: `<catalog>/runbooks/*.md` 를 등록한다. 없으면 `register`, 같으면 skip, 다르면 `update`. evidence 는 카탈로그 상대경로. frontmatter 파싱 실패나 id 없음은 `failed` 로 남기고 계속한다. `RunbookError` 는 이슈와 함께 `failed`.
- `seed_skills(store, catalog_dir, author, reason)`: `<catalog>/skills/<id>/{skill.yaml,SKILL.md}` 를 `skills/<id>/<version>/…` 로 적재한다. `prepare_version_files` 로 불변 검사와 최초 `status.json`(draft)을 같은 리비전에 쓴다. 커밋 meta 는 `{reason, evidence, card: "C-5", op: "seed", skill_id, version}`. 같은 버전이 다른 내용으로 있으면 `failed`(`SKILL_VERSION_EXISTS`)이고 버전을 올려야 한다. version 없음, skill.yaml 없음, YAML 오류도 `failed`. 한 스킬 실패가 나머지를 막지 않는다.
- `seed_catalog(store, catalog_dir, *, service=None, registries=None, skills=True, lifecycle=True)`:
  - 런북 → 스킬 순으로 적재한다.
  - `service` 를 주면 그 서비스(훅 포함)로 런북을 등록한다. 없으면 새 `RunbookService` 를 만든다.
  - `lifecycle=True` 이면 `SkillLifecycle(store, registries)` 를 만들고(직접 만든 런북 서비스면 `attach` 로 원천 변경 훅도 연결) 시드 스킬에 `activate_seeded` 를 적용해 reviewed → active 로 올린다. `SkillLifecycle` 인스턴스를 줄 수도 있다. False 면 파일 적재만.
  - 결과 `SeedReport{items, lifecycle}`. `ok` 는 items 와 lifecycle 에 `failed` 가 없을 때 True. `to_dict()` = `{ok, summary{created, updated, skipped, failed}, items, lifecycle}`.
- `SeedItem{kind(runbook|skill), id, path, source, action(created|updated|skipped|failed), revision, version, error, issues}`.
- `SEED_AUTHOR="seed"`, `SEED_REASON="catalog seed"`, `SKILL_FILES=("skill.yaml", "SKILL.md")`.

## 변경 이력 <!-- changelog -->

- 2026-10-27 · [PR #42](https://github.com/team-sero/sero-agent/pull/42) `395767e61ecf` — seed 하위 모듈 추가(seed_catalog, seed_runbooks, seed_skills, SeedItem, SeedReport). 카탈로그를 저장소에 멱등 적재하고 C-9 활성화까지 연결. (결정 배경: `raw/sero-agent/prs/42`)
- 2026-10-27 · [PR #41](https://github.com/team-sero/sero-agent/pull/41) `c74d7c1d8098` — 신규 RunbookService(등록·수정·조회·검색·이력·검증), 오류·결과 모델, LINT_ALERT_ALIAS 경고, 지연 로딩 __init__ 추가. (결정 배경: `raw/sero-agent/prs/41`)
