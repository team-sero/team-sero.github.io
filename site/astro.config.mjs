import { defineConfig } from "astro/config";
// 저장소 이름이 정해지면 SITE_BASE=/<저장소이름> 로 빌드 (GitHub Pages 프로젝트 사이트).
export default defineConfig({
  site: process.env.SITE_URL || "https://team-sero.github.io",
  base: process.env.SITE_BASE || "/",
  trailingSlash: "always",
  build: { format: "directory" },
});
