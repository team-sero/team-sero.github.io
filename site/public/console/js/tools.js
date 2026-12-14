/* S.E.R.O 콘솔 — 툴 연동 화면. */
import { api } from "./api.js";
import { app, gen } from "./runtime.js";
import { errorBox, fmt, h, link, pageHead, pct, table } from "./ui.js";

export const windowQuery = (params) => { const q = new URLSearchParams(); for (const k of ["days", "until"]) if (params.get(k)) q.set(k, params.get(k)); const t = q.toString(); return t ? `?${t}` : ""; };

export async function renderTools(params, g) {
  let r;
  try { r = await api(`/tools${windowQuery(params)}`); } catch (e) { if (g === gen) app.replaceChildren(errorBox(e)); return; }
  if (g !== gen) return;
  const groups = [...new Set(r.items.map((i) => i.group))];
  const statusTone = { available: "ok", partial: "warn", unavailable: "bad", approval_required: "info" };
  const statusLabel = { available: "사용 가능", partial: "일부", unavailable: "조회 불가", approval_required: "승인 필요" };
  const calls = r.items.reduce((n, i) => n + ((i.group === "mcp" && i.stats && i.stats.calls) || 0), 0);
  const hint = !calls && r.latest_call_at && new Date(r.latest_call_at) < new Date(r.since)
    ? h("div", { class: "notice", style: "margin-bottom:16px" }, `이 구간에는 호출이 없습니다 — 마지막 호출 ${fmt.time(r.latest_call_at)}. `,
      link(`#/tools?until=${encodeURIComponent(r.latest_call_at)}&days=${r.days}`, "그 시각 기준으로 보기"))
    : null;
  app.replaceChildren(pageHead("", `조사 도구는 읽기 전용 · 조치는 승인 뒤 실행기만 · 호출 수는 ${fmt.time(r.since)} ~ ${fmt.time(r.until)} (${r.days}일)`), hint,
    ...groups.map((grp) => {
      const items = r.items.filter((i) => i.group === grp);
      return h("section", { class: "card", style: "margin-bottom:16px", "data-group": grp }, h("h2", { text: `${items[0].group_label} (${items.length})` }),
        table(["도구", "설명", "읽기/쓰기", "상태", "허용 역할", grp === "action" ? "실행" : "호출", grp === "action" ? "승인 수준" : "오류율"], items.map((i) => {
          const st = i.stats || {};
          const href = `#/tools/${encodeURIComponent(i.name)}${windowQuery(params)}`;      // 같은 구간으로 상세
          return h("tr", { onclick: () => { location.hash = href; }, "data-tool": i.name },
            h("td", null, link(href, i.name, "mono")), h("td", { class: "muted small desc", text: i.description }),
            h("td", null, h("span", { class: `chip ${i.access === "write" ? "warn" : ""}`, text: i.access === "write" ? "쓰기" : "읽기" })),
            h("td", null, h("span", { class: `chip ${statusTone[i.status] || ""}`, text: statusLabel[i.status] || i.status })),
            h("td", { class: "muted small", text: i.roles == null ? "(표준 엔진 없음)" : i.roles.join(", ") || (grp === "action" ? "실행기만" : "—") }),
            h("td", { text: grp === "action" ? st.executed ?? 0 : grp === "kg" ? "—" : st.calls ?? 0 }),
            h("td", { text: grp === "action" ? i.approval_level || "—" : pct(st.error_rate) }));
        })));
    }));
}

export async function renderTool(name, params, g) {
  let t;
  try { t = await api(`/tools/${encodeURIComponent(name)}${windowQuery(params)}`); } catch (e) { if (g === gen) app.replaceChildren(errorBox(e)); return; }
  if (g !== gen) return;
  const st = t.stats || {};
  const kv = [["종류", t.group_label], ["설명", t.description], ["읽기/쓰기", t.access], ["상태", t.status], ["허용 역할", t.roles == null ? "(표준 엔진 없음)" : t.roles.join(", ") || "—"],
    ["쓰는 스킬", (t.used_by_skills || []).join(", ") || "—"], ["최근 호출", t.group === "kg" ? "통계 없음(게이트웨이 밖)" : t.group === "action" ? `실행 ${st.executed ?? 0}회` : `${st.calls ?? 0}회 · 오류 ${st.errors ?? 0} · 평균 ${st.avg_elapsed_s ?? "—"}s`]];
  if (t.limits) kv.push(["허용 범위", fmt.json(t.limits)]);
  if (t.recipe) kv.push(["레시피", `${t.recipe.status} — MCP ${t.recipe.mcp_tools.join(", ") || "없음"}${t.recipe.description ? ` · ${t.recipe.description}` : ""}`]);
  if (t.args) kv.push(["인자", Array.isArray(t.args) ? [...t.args, ...(t.optional_args || []).map((a) => `${a}?`)].join(", ") : fmt.json(t.args)]);
  if (t.approval_level) kv.push(["승인", `${t.approval_level} · 영향 ${t.blast_radius} · 되돌림 ${t.reversible ? "가능" : "불가"}`]);
  if (t.rollback) kv.push(["롤백", t.rollback]);
  app.replaceChildren(h("p", null, link(`#/tools${windowQuery(params)}`, "← 툴 연동")), pageHead(t.name, t.group_label),
    h("div", { class: "detail" },
      h("section", { class: "card" }, h("dl", { class: "kv" }, kv.map(([k, v]) => [h("dt", { text: k }), h("dd", { text: v })])),
        (t.policies || []).length ? [h("h3", { style: "margin-top:12px", text: "자동 허용 정책" }), h("ul", { class: "checks" }, t.policies.map((p) => h("li", { class: "ok", text: `${p.id} — ${p.description || ""} ${fmt.json(p.constraints || {})}` })))] : null,
        (t.preconditions || []).length ? [h("h3", { style: "margin-top:12px", text: "사전 조건" }), h("ul", { class: "checks" }, t.preconditions.map((p) => h("li", { class: "unk", text: p })))] : null),
      h("section", { class: "card" }, h("h2", { text: "구간 안 최근 호출 (인자·결과 본문 없음)" }),
        table(["시각", "사건", "호출자", "결과", "소요"], (t.recent_calls || []).map((c) => h("tr", { style: "cursor:default" },
          h("td", { class: "muted nowrap", text: fmt.short(c.ts) }), h("td", null, c.incident_id ? link(`#/incidents/${encodeURIComponent(c.incident_id)}`, c.incident_id, "mono small") : "—"),
          h("td", { class: "muted small", text: c.caller || "—" }), h("td", null, h("span", { class: `chip ${c.ok ? "ok" : "bad"}`, text: c.ok ? "성공" : c.error_kind || "실패" })),
          h("td", { class: "muted", text: c.elapsed_s != null ? `${Number(c.elapsed_s).toFixed(2)}s` : "—" }))), { empty: "호출 기록 없음" }))));
}
