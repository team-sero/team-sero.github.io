// 문서 하위 분류와 주 메뉴 드롭다운이 함께 쓰는 목록
import D from "../data/docs.json";
import F from "../data/features.json";

type Doc = Record<string, any>;
export const DOCS = (D as any).docs as Doc[];

export interface Sub { slug: string; label: string; value: string }
export interface DocTab { key: "tech" | "output" | "team"; label: string; field: string; subs: Sub[] }

const s = (slug: string, label: string, value = label): Sub => ({ slug, label, value });

export const DOC_TABS: DocTab[] = [
  {
    key: "tech", label: "기술 문서", field: "group",
    subs: [
      s("overview", "개요·설계"), s("spec", "명세·형식"), s("guide", "사용·운영 가이드"), s("domain", "도메인 지식"),
      s("decisions", "결정·검토"), s("reports", "보고서"), s("handoff", "인계"),
    ],
  },
  {
    key: "output", label: "산출물", field: "format",
    subs: [
      s("slides", "발표 자료", "발표 PPT"), s("scripts", "발표 대본"), s("web", "웹 페이지"), s("docs", "문서"),
      s("figures", "그림"), s("repos", "저장소"),
    ],
  },
  {
    key: "team", label: "팀 지식", field: "group",
    subs: [
      s("agreements", "합의"), s("epic", "에픽 지식"), s("reviews", "리뷰"), s("specs", "카드 스펙 · ADR"), s("impact", "영향도"),
      s("experiments", "실험 기록"), s("prs", "PR 기록"), s("extracted", "추출 스펙"), s("notion", "노션 참고"),
    ],
  },
];

export const RESULT_ANCHORS = [
  ["최종 수치", "r-top-s"], ["조사 구성 비교", "r-t1"], ["실험 카드", "experiments"], ["스킬 캐시 계산기", "calculator"], ["원자료", "r-raw"],
] as const;

export const docsOf = (tab: DocTab, sub?: Sub) =>
  DOCS.filter((d) => d.tab === tab.key && (!sub || d[tab.field] === sub.value));

// 문서가 하나도 없는 하위 분류는 메뉴·페이지에서 뺀다
export const liveSubs = (tab: DocTab) => tab.subs.filter((x) => docsOf(tab, x).length > 0);

export const subHref = (tab: DocTab, sub?: Sub) => `docs/${tab.key}/` + (sub ? `${sub.slug}/` : "");

export const subOfDoc = (d: Doc) => {
  const t = DOC_TABS.find((x) => x.key === d.tab);
  return t ? { tab: t, sub: t.subs.find((x) => x.value === d[t.field]) } : undefined;
};

// 주 메뉴 드롭다운
export interface MenuCol { title: string; href: string; items: [string, string][] }
export const MENU: Record<"features" | "blog" | "docs", MenuCol[]> = {
  features: (F as any).groups.map((g: any) => ({
    title: g.name, href: `features/#${g.id}`,
    items: g.screens.map((x: any) => [x.name, `features/#${g.id}/${x.id}`]),
  })),
  blog: [
    { title: "블로그", href: "blog/", items: [["글", "blog/"], ["흐름 지도", "blog/?tab=map"], ["주간 기록", "blog/?tab=weeks"]] },
  ],
  docs: [
    { title: "결과", href: "docs/", items: RESULT_ANCHORS.map(([l, a]) => [l, `docs/#${a}`] as [string, string]) },
    ...DOC_TABS.map((t) => ({ title: t.label, href: subHref(t), items: liveSubs(t).map((x) => [x.label, subHref(t, x)] as [string, string]) })),
  ],
};
