// 블로그 글 공통: 목록 정렬·본문 렌더·본문 HTML 다듬기. 원본 md(../blog/posts)는 고치지 않고 렌더 결과만 바꾼다.
//
// 왜 getCollection("blog") 대신 직접 읽나: 본문에 아직 없는 그림(figures/f1~f7.png)이 있으면 Astro 콘텐츠 계층이
// 그 그림을 import 하려다 빌드 전체가 ImageNotFound 로 멈춘다(astro:asset-imports). md 를 고치지 않고
// '그림 준비 중' 자리로 바꾸려면 렌더 단계를 우리가 쥐어야 한다. 그래서 같은 파일(../blog/posts/*.md)을
// content.config.ts 와 같은 스키마로 읽고, Astro 와 같은 마크다운 처리기(@astrojs/markdown-remark)로 렌더한다.
// 그림이 다 들어오면 getCollection + render 로 바꿔도 된다(카드·상세 코드는 data 필드만 쓴다).
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import yaml from "js-yaml";
import { z } from "astro/zod";
import { createMarkdownProcessor } from "@astrojs/markdown-remark";
import { u } from "../../lib/url";

const POSTS_DIR = path.resolve("../blog/posts");
const schema = z.object({
  slug: z.string(), title: z.string(), summary: z.string(), category: z.string(),
  date: z.coerce.string(), author: z.string(), cover: z.string(),
  cards: z.array(z.string()).optional(),
  records: z.array(z.object({ kind: z.string(), label: z.string(), ref: z.string() })).default([]),
  featured: z.boolean().optional(), updated: z.coerce.string().optional(),
});
export type Heading = { depth: number; slug: string; text: string };
export type Post = { id: string; filePath: string; data: z.infer<typeof schema>; body: string; html: string; headings: Heading[] };

export const CATEGORIES = ["에이전트", "지식 그래프·스킬", "실험", "콘솔", "운영·협업"];
export const KIND_COLOR: Record<string, string> = {
  일지: "#1F6FD1", 결정: "#C2410C", 실험: "#0F8A5F", PR: "#475569", 문서: "#6B4FA0",
};

let cache: Promise<Post[]> | null = null;
async function load(): Promise<Post[]> {
  const md = await createMarkdownProcessor({});
  const files = fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith(".md")).sort();
  const out: Post[] = [];
  for (const f of files) {
    const file = path.join(POSTS_DIR, f);
    const src = fs.readFileSync(file, "utf-8");
    const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
    const fm: any = m ? yaml.load(m[1]) : {};
    if (fm && fm.date instanceof Date) fm.date = fm.date.toISOString().slice(0, 10);
    if (fm && fm.updated instanceof Date) fm.updated = fm.updated.toISOString().slice(0, 10);
    const data = schema.parse(fm);
    const body = m ? src.slice(m[0].length) : src;
    const r = await md.render(body, { fileURL: pathToFileURL(file) });
    out.push({ id: f.replace(/\.md$/, ""), filePath: file, data, body, html: r.code, headings: r.metadata.headings as Heading[] });
  }
  return out;
}

export function extra(p: Post) {
  return { featured: !!p.data.featured, updated: p.data.updated || "" };
}

export async function allPosts(): Promise<Post[]> {
  cache ??= load();
  const ps = await cache;
  return [...ps].sort((a, b) => (a.data.date < b.data.date ? 1 : a.data.date > b.data.date ? -1 : 0));
}

export const mmdd = (d: string) => String(d).slice(5, 10);
export function longDate(d: string) {
  const [y, m, dd] = String(d).slice(0, 10).split("-").map(Number);
  return `${y}년 ${m}월 ${dd}일`;
}
export function readMin(p: Post) {
  const n = (p.body || "").replace(/<!--[\s\S]*?-->/g, "").replace(/\s+/g, "").length;
  return Math.max(1, Math.round(n / 500));
}
export const postUrl = (slug: string) => u(`blog/${slug}/`);
export const coverUrl = (p: Post) => u(`blog/${p.data.cover.replace(/^\/+/, "")}`);
export const mapUrl = (ref: string) => u(`blog/?tab=map&node=${encodeURIComponent(ref.split("#")[0])}`);

const FIG_DIR = POSTS_DIR;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// 본문 HTML → [html 조각 | {video}] 목록
export type Part = { html: string } | { video: string };
export function bodyParts(html: string): Part[] {
  let h = html.replace(/<!--[\s\S]*?-->/g, "");
  // 내부 링크에 base 경로 + 끝 '/'
  h = h.replace(/href="\/(blog|docs|console|features)(\/[^"#?]*)?([?#][^"]*)?"/g, (_m, sec, rest = "", tail = "") => {
    let p = `${sec}${rest || "/"}`;
    if (!p.endsWith("/")) p += "/";
    return `href="${u(p)}${tail}"`;
  });
  // 마크다운 처리기가 로컬 그림을 __ASTRO_IMAGE_ 속성으로 남긴다 → 보통 img 로 되돌림
  h = h.replace(/<img __ASTRO_IMAGE_="([^"]+)">/g, (_m, j) => {
    const o = JSON.parse(j.replace(/&#x22;/g, '"').replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
    return `<img src="${esc(o.src)}" alt="${esc(o.alt || "")}">`;
  });
  // 그림: 파일이 있으면 base 경로로, 없으면 '그림 준비 중' 자리
  h = h.replace(/<img\b([^>]*?)\bsrc="([^"]+)"([^>]*)>/g, (m, a, src, b) => {
    if (/^(https?:)?\/\//.test(src) || src.startsWith("data:")) return m;
    const alt = (a + b).match(/\balt="([^"]*)"/)?.[1] || "";
    const clean = src.replace(/^\.\//, "").split("?")[0];
    const local = clean.startsWith("/_astro/") ? "" : path.join(FIG_DIR, clean);
    if (local && fs.existsSync(local)) return `<img${a}src="${u("blog/" + clean)}"${b}>`;
    if (clean.startsWith("/_astro/")) return m;
    return `<span class="fig-wait" role="img" aria-label="${alt ? esc(alt) + " — " : ""}그림 준비 중"><b>그림 준비 중</b>${alt ? `<span>${alt}</span>` : ""}</span>`;
  });
  // 그림만 든 문단은 figure 로
  h = h.replace(/<p>\s*(<span class="fig-wait"[\s\S]*?<\/span><\/span>|<span class="fig-wait"[\s\S]*?<\/b><\/span>)\s*<\/p>/g, '<div class="fig">$1</div>');
  // ‹갱신› 표시는 남기되 흐리게
  h = h.replace(/‹갱신›/g, '<span class="upd" title="사이트판에서 고친 곳">‹갱신›</span>');
  // 표는 가로 스크롤 상자로
  h = h.replace(/<table>/g, '<div class="tbl"><table>').replace(/<\/table>/g, "</table></div>");
  // [[video: id]] → <Video id>
  const parts: Part[] = [];
  const re = /<p>\s*\[\[video:\s*([\w-]+)\s*\]\]\s*<\/p>|\[\[video:\s*([\w-]+)\s*\]\]/g;
  let last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(h))) {
    parts.push({ html: h.slice(last, m.index) });
    parts.push({ video: m[1] || m[2] });
    last = m.index + m[0].length;
  }
  parts.push({ html: h.slice(last) });
  return parts;
}
