import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";
// 블로그 글 원본은 archive-site/blog/posts/*.md 를 그대로 읽는다(복사 없음).
const blog = defineCollection({
  loader: glob({ pattern: "*.md", base: "../blog/posts" }),
  schema: z.object({
    slug: z.string(), title: z.string(), summary: z.string(), category: z.string(),
    date: z.coerce.string(), author: z.string(), cover: z.string(),
    cards: z.array(z.string()).optional(),
    records: z.array(z.object({ kind: z.string(), label: z.string(), ref: z.string() })).default([]),
  }),
});
export const collections = { blog };
