/* S.E.R.O 콘솔 — 버전과 승인 탭: 버전 이력(상태·출처·승인자·성공률) + 고른 버전의 변경 내용(두 버전 비교) + 승인/반려 + 열린 변경 제안(PR 초안). */
import { api } from "./api.js";
import { decisionBar } from "./skillreview.js";
import { errorBox, fmt, h, pct } from "./ui.js";

const MARK = { cur: ["#7BE0C6", "rgba(91,200,175,.16)"], pend: ["#FFB26B", "rgba(255,169,77,.16)"], rej: ["#FF8A8A", "rgba(255,107,107,.16)"], old: ["#A9B4C3", "rgba(147,160,178,.16)"] };
const COLOR = { "+": "#7BE0C6", "-": "#FF8A8A", "@": "#8DBBFF", " ": "#93A0B2" };

export const diffBox = (lines, empty = "변경 내용이 없어요") => h("div", { class: "sk-diff", "data-diff": "" },
  lines.length ? lines.map((l) => h("div", { class: "sk-dl", "data-t": l.t, style: `color:${COLOR[l.t] || COLOR[" "]}`, text: l.t === "@" ? l.text : `${l.t === " " ? " " : l.t} ${l.text}` })) : h("div", { class: "muted", text: empty }));

export async function renderVersions(ctx, it, ver, body, alive) {
  let vb;
  try { vb = await api(`/skills/${encodeURIComponent(it.skill_id)}/version-board`); } catch (e) { if (alive()) body.replaceChildren(errorBox(e)); return; }
  if (!alive()) return;
  const rows = vb.versions.slice().reverse();                       // 최신 먼저
  const st = ctx.st;
  if (!rows.some((r) => r.version === st.ver)) st.ver = (rows.find((r) => r.mark === "pend") || rows[0]).version;
  const sel = () => rows.find((r) => r.version === st.ver);
  const list = h("section", { class: "card sk-vlist" }, h("h3", { text: "버전 이력" }));
  const detail = h("section", { class: "card sk-vdetail" });
  let cmp = null;                                                       // 두 버전 비교 결과 {from,to,lines}
  const paint = () => {
    list.replaceChildren(h("h3", { text: "버전 이력" }), ...rows.map((r) => h("button", { class: `sk-ver${r.version === st.ver ? " sel" : ""}`, "data-ver": r.version, onclick: () => { st.ver = r.version; cmp = null; history.replaceState(null, "", `#/skills?skill=${encodeURIComponent(it.skill_id)}&tab=ver&v=${encodeURIComponent(r.version)}`); paint(); } },
      h("span", { class: "sk-vh" }, h("b", { class: "mono", text: `v${r.version}` }), h("span", { class: "muted small", text: r.kind }), h("span", { class: "pill2 sk-tag", style: `color:${MARK[r.mark][0]};background:${MARK[r.mark][1]}`, text: r.mark_label })),
      h("span", { class: "small", text: `${r.grade ? `변경 등급 ${r.grade} · ` : ""}${r.summary}` }),
      h("span", { class: "muted small", text: `${r.created_at ? fmt.time(r.created_at) : "—"} · 승인 ${r.approved_by || "—"} · 성공률 ${r.success_rate == null ? "—" : pct(r.success_rate)}${r.runs ? ` (${r.runs}건)` : ""}` }))));
    const r = sel();
    const lines = cmp ? cmp.lines : r.diff;
    const opts = rows.slice().reverse();
    const from = h("select", { id: "sk-cmp-from", "aria-label": "비교 기준 버전" }, opts.map((o) => h("option", { value: o.version, selected: o.version === (cmp ? cmp.from : r.base) ? "" : null, text: `v${o.version}` })));
    const to = h("select", { id: "sk-cmp-to", "aria-label": "비교 대상 버전" }, opts.map((o) => h("option", { value: o.version, selected: o.version === (cmp ? cmp.to : r.version) ? "" : null, text: `v${o.version}` })));
    const run = async () => {
      try { const d = await api(`/skills/${encodeURIComponent(it.skill_id)}/diff?from=${encodeURIComponent(from.value)}&to=${encodeURIComponent(to.value)}`); cmp = { from: d.from, to: d.to, lines: d.lines }; paint(); }
      catch (e) { detail.prepend(errorBox(e)); }
    };
    const pending = vb.changes;
    detail.replaceChildren(...[h("h3", { id: "sk-diff-title", text: cmp ? `v${cmp.from} → v${cmp.to} 변경 내용` : `v${r.version} 변경 내용${r.base ? ` (v${r.base} 대비)` : ""}` }),
      h("div", { class: "sk-cmp" }, h("span", { class: "muted small", text: "두 버전 비교" }), from, "→", to, h("button", { id: "sk-cmp-run", onclick: run, text: "비교" })),
      diffBox(lines, r.base || cmp ? "변경 내용이 없어요" : "최초 버전이라 비교할 이전 버전이 없어요"),
      r.mark === "pend" ? h("div", null, h("div", { class: "muted small", style: "margin-top:12px", text: "승인 정책: 변경 등급에 맞는 역할이 승인해요. 승인 전에는 에이전트가 이 버전을 쓰지 않아요." }),
        h("div", { id: "sk-ver-dec" }, "…")) : r.mark === "cur" ? h("div", { class: "notice ok", style: "margin-top:12px", text: "승인되어 배포 중이에요. 문제가 생기면 이전 버전을 다시 배포할 수 있어요." }) : null,
      pending.length ? h("div", { class: "sk-changes", id: "sk-changes" }, h("h3", { style: "margin-top:16px", text: `열린 변경 제안 ${pending.length}건 (PR 초안)` }),
        pending.map((c) => h("div", { class: "sk-chg", "data-pr": c.pr_id }, h("b", { text: c.title }), h("div", { class: "muted small", text: `${c.by || "—"} · ${fmt.time(c.created_at)} · v${c.base_version} → v${c.new_version} · ${c.status} — ${c.note}` }), diffBox(c.diff)))) : null].filter(Boolean));
    if (r.mark === "pend") {            // 승인 대기 버전 → 승인/반려(변환 검토 탭과 같은 C-9 경로)
      api(`/skills/${encodeURIComponent(it.skill_id)}/${encodeURIComponent(r.version)}/conversion`).then((v) => {
        const slot = detail.querySelector("#sk-ver-dec");
        if (!slot || !alive()) return;
        slot.replaceChildren(decisionBar(ctx, it.skill_id, r.version, v.decision, async (text) => { ctx.st.note = { key: `${it.skill_id}@${r.version}`, text }; await ctx.refresh(); }, "승인하고 배포"));
      }).catch(() => { /* 승인 정보를 못 읽으면 버튼 없이 */ });
    }
  };
  paint();
  body.replaceChildren(h("div", { class: "sk-split" }, list, detail));
}
