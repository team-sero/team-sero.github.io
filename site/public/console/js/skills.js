/* S.E.R.O 콘솔 — 지식·표준 > 런북·스킬(목업: 왼쪽 스킬 목록 + 업로드, 오른쪽 변환 결과 검토 · 버전과 승인 · 실행 이력 기반 개선 3탭).
   서버 문자열은 모두 textContent 로 넣는다. 탭·선택은 주소(#/skills?skill=&tab=)에 남기되 다시 그리지 않고 이 화면 안에서만 바꾼다. */
import { api } from "./api.js";
import { app, gen } from "./runtime.js";
import { renderImprovement } from "./skillimp.js";
import { renderReview } from "./skillreview.js";
import { uploadPanel } from "./skillup.js";
import { renderVersions } from "./skillver.js";
import { errorBox, fmt, h, link, pageHead, pct, pre } from "./ui.js";

const TABS = [["review", "변환 결과 검토"], ["ver", "버전과 승인"], ["imp", "실행 이력 기반 개선"]];
const STC = { 승인됨: ["#7BE0C6", "rgba(91,200,175,.16)"], "검토 대기": ["#FFB26B", "rgba(255,169,77,.16)"], 반려됨: ["#FF8A8A", "rgba(255,107,107,.16)"], 폐기됨: ["#A9B4C3", "rgba(147,160,178,.16)"] };

export const statusPill = (label) => { const [c, bg] = STC[label] || STC["폐기됨"]; return h("span", { class: "pill2", style: `color:${c};background:${bg}`, text: label }); };

export async function renderSkills(params, g) {
  let board;
  const load = async () => { board = await api("/skills/board"); };
  try { await load(); } catch (e) { if (g === gen) app.replaceChildren(errorBox(e)); return; }
  if (g !== gen) return;
  const st = { skill: params.get("skill") || (board.items[0] || {}).skill_id || null, tab: TABS.some((t) => t[0] === params.get("tab")) ? params.get("tab") : "review", up: { state: "idle" }, ver: params.get("v") || null };
  const left = h("div", { class: "sk-left" });
  const right = h("div", { class: "sk-right" });
  const upSlot = h("div", { class: "sk-upslot" });
  const url = () => `#/skills?${new URLSearchParams({ ...(st.skill ? { skill: st.skill } : {}), tab: st.tab, ...(st.ver && st.tab === "ver" ? { v: st.ver } : {}) })}`;
  const sync = () => history.replaceState(null, "", url());
  const cur = () => board.items.find((x) => x.skill_id === st.skill) || null;
  const ctx = {
    st, g, board: () => board,
    refresh: async (select) => { try { await load(); } catch { /* 목록은 그대로 */ } if (select) st.skill = select; paint(); },
    go: (patch) => { Object.assign(st, patch); sync(); paint(); },
    paintUp: () => upSlot.replaceChildren(uploadPanel(ctx)),
  };

  function paintLeft() {
    left.replaceChildren(
      h("button", { class: "sk-upbtn", id: "sk-upload", onclick: () => { st.up = st.up.state === "idle" ? { state: "pick" } : st.up; ctx.paintUp(); }, text: "+ 런북(.md) 업로드" }),
      ...(board.items.length ? board.items.map((s) => h("button", { class: `sk-item${s.skill_id === st.skill ? " sel" : ""}`, "data-skill": s.skill_id, onclick: () => ctx.go({ skill: s.skill_id, ver: null }) },
        h("span", { class: "mono sk-id", text: s.skill_id }),
        h("span", { class: "sk-row" }, h("span", { class: "muted", text: `v${s.version}` }), statusPill(s.status_label), s.chips.map((c) => h("span", { class: "pill2 sk-chip", text: c }))),
        h("span", { class: "muted small", text: `실행 ${s.runs}회 · 성공률 ${s.success_rate == null ? "—" : pct(s.success_rate)}` })))
        : [h("div", { class: "empty", text: "스킬이 없어요 — 런북(.md)을 올려 보세요" })]));
  }

  function paintRight() {
    const it = cur();
    ctx.paintUp();
    const parts = [upSlot];
    if (!it) { parts.push(h("div", { class: "empty-screen", text: "왼쪽에서 스킬을 고르거나 런북(.md)을 올려 주세요." })); right.replaceChildren(...parts); return; }
    const ver = it.pending || it.active || it.latest;
    parts.push(h("section", { class: "card sk-head" },
      h("div", { class: "sk-title" }, h("span", { class: "mono sk-name", id: "sk-name", text: it.skill_id }),
        h("span", { class: "muted small", text: `v${ver}${it.source_runbook ? " · " : ""}` }), it.source_runbook ? link(`#/runbooks/${encodeURIComponent(it.source_runbook)}`, it.source_runbook, "mono small") : null,
        statusPill(it.pending ? "검토 대기" : it.status_label)),
      h("div", { class: "tabs pills", role: "tablist" }, TABS.map(([k, label]) => h("button", { role: "tab", "data-tab": k, "aria-selected": st.tab === k ? "true" : "false", onclick: () => ctx.go({ tab: k }), text: label })))));
    const body = h("div", { class: "sk-body", id: "sk-body" }, h("div", { class: "empty", text: "불러오는 중…" }));
    parts.push(body);
    right.replaceChildren(...parts);
    const draw = st.tab === "ver" ? renderVersions : st.tab === "imp" ? renderImprovement : renderReview;
    const token = `${st.skill}|${st.tab}|${Date.now()}`;
    body.dataset.token = token;
    draw(ctx, it, ver, body, () => body.dataset.token === token && g === gen);
  }
  function paint() { paintLeft(); paintRight(); }
  app.replaceChildren(h("div", { class: "sk-wrap" }, left, right));
  paint();
}

export async function renderRunbook(id, g) {
  let rb;
  try { rb = await api(`/runbooks/${encodeURIComponent(id)}`); } catch (e) { if (g === gen) app.replaceChildren(errorBox(e)); return; }
  if (g !== gen) return;
  const m = rb.meta || {};
  app.replaceChildren(h("p", null, link("#/skills", "← 런북 · 스킬")),
    pageHead(m.title || id, `${id} · ${rb.status} · 리비전 ${(rb.revision || {}).id || "—"} · 마지막 검증 ${m.last_validated || "—"}`),
    h("section", { class: "card" }, h("dl", { class: "kv" },
      h("dt", { text: "알럿" }), h("dd", { text: (m.alerts || []).join(", ") || "—" }),
      h("dt", { text: "서비스" }), h("dd", { text: (m.services || []).join(", ") || "—" }),
      h("dt", { text: "불변식" }), h("dd", { text: (m.invariants || []).map((x) => (typeof x === "string" ? x : x.id || fmt.json(x))).join(", ") || "—" })),
      h("h3", { style: "margin-top:12px", text: "원문" }), pre(rb.text || "")));
}
