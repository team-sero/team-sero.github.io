# S.E.R.O 아카이브

AI SRE 에이전트 캡스톤 S.E.R.O(team-sero)의 공개 아카이브 사이트입니다. https://team-sero.github.io/

- 사이트: `site/` (Astro 5, bun)
- 블로그 글: `blog/posts/*.md`
- 콘솔 재생판: `replay/dist` → 사이트 `console/`
- 화면 캡처: `captures/`, 홈 그림: `figures/home/`

## 로컬 실행

```sh
cd site
bun install
bun run dev      # 개발 서버
bun run build    # site/dist 에 정적 파일
```

`main` 에 push 하면 GitHub Actions 가 빌드해 GitHub Pages 에 올립니다.
