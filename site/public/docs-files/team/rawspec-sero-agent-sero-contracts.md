
## 현재 스펙 <!-- spec -->

# sero/contracts (추가분)

- `AnthropicProvider`·`ClaudeCLIProvider` 에 `cache_prefix_supported = True` 를 둔다. 역할 에이전트가 이 플래그를 보고 바뀌지 않는 앞부분을 `cache_prefix` 로 뗀다.
- `events.py`·`records.py` 는 import 정리, lambda → def 로 바꿨을 뿐 동작은 같다.

## 변경 이력 <!-- changelog -->

- 2026-11-05 · [PR #50](https://github.com/team-sero/sero-agent/pull/50) `9f0a15e58b86` — LLM 공급자 두 곳에 cache_prefix_supported 플래그를 추가했다. 나머지는 ruff 정리다. (결정 배경: `raw/sero-agent/prs/50`)
- 2026-11-05 · [PR #49](https://github.com/team-sero/sero-agent/pull/49) `b8b3851c70ec` — LLM 공급자 인터페이스에 cache_prefix·history_blocks, 사용량에 캐시 분해 추가. (결정 배경: `raw/sero-agent/prs/49`)
- 2026-11-05 · [PR #48](https://github.com/team-sero/sero-agent/pull/48) `438cd1f1d5e1` — trace 도우미·실행 문맥 검사·가상 생성 칸, 근거 검증 지표, 정답 저장소·BlobStore, claude-cli 공급자, 프로파일 설명 갱신 (결정 배경: `raw/sero-agent/prs/48`)
