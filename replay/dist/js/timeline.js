/* S.E.R.O 콘솔 — 타임라인 모니터링(W8a). 목업: 서비스별 레인(4·2·1시간 범위, 레이어 칩 4종) → 선택 항목 상세 + 직전 60분 상관 → 이상 히트맵(Severity 색).
   데이터는 /timeline 한 번(모든 레이어) — 레이어 켜고 끄기·항목 선택은 화면에서만 바꾼다. 사건·알럿·배포·비즈니스 이벤트 색은 목업 그대로. */
import { api } from "./api.js";
import { app, gen } from "./runtime.js";
import { errorBox, fmt, h, link, pageHead, sevInfo } from "./ui.js";

const KINDS = { dep: ["배포", "#FFB26B", "deploys"], biz: ["비즈니스 이벤트", "#F58FC4", "business"], alt: ["알럿", "#F5DC6B", "alerts"], inc: ["인시던트", "#FF6B6B", "incidents"] };
const WINDOWS = [[4, "4시간"], [2, "2시간"], [1, "1시간"]];
const HEAT_ALPHA = { critical: 0.95, high: 0.75, warning: 0.55, info: 0.4, unknown: 0.5, alert: 0.35 };      // 목업: SEV1 .95 · SEV2 .75 · SEV3 .55 · 알럿 .35(밝기만 다르게) — SEV4·미분류는 규칙표 순서대로
const NS = "http://www.w3.org/2000/svg";
const min = (a, b) => Math.round((b - a) / 60000);
const ms = (v) => new Date(v).getTime();
const hm = (v) => new Date(v).toLocaleTimeString("ko-KR", { hour12: false, hour: "2-digit", minute: "2-digit" });
let off = new Set();            // 꺼 둔 레이어(dep·biz·alt·inc) — 화면을 오가도 유지
let selKey = null;

/** 서버 응답 → 화면 항목 하나로 펴기(레이어 4종 공통 모양). */
export function flatten(r) {
  const out = [];
  for (const lane of r.lanes) {
    for (const i of lane.incidents) out.push({ key: `inc:${i.id}`, k: "inc", lane: lane.service, at: ms(i.starts_at), end: i.ended_at ? ms(i.ended_at) : null, title: i.id, sev: i.severity, inc: i.id,
      desc: `${i.alert} · ${sevInfo(i.severity).n} · ${i.closed_at || i.ended_at ? "종료" : "진행 중"}` });
    for (const a of lane.alerts) out.push({ key: `alt:${a.incident_id}:${a.pod}:${a.starts_at}`, k: "alt", lane: lane.service, at: ms(a.starts_at), title: a.alert, inc: a.incident_id,
      desc: `${a.pod || "—"} · ${a.status === "resolved" ? "해제됨" : "발화 중"}` });
    for (const d of lane.deploys) out.push({ key: `dep:${d.service}:${d.at}`, k: "dep", lane: lane.service, at: ms(d.at), title: `배포 ${d.revision || ""}`.trim(), desc: `${d.service} 배포${d.source ? ` · 출처 ${d.source}` : ""}` });
  }
  for (const b of r.business || []) out.push({ key: `biz:${b.id}`, k: "biz", lane: "비즈니스", at: ms(b.starts_at), end: b.ends_at ? ms(b.ends_at) : null, title: b.title,
    desc: `${b.kind_label}${b.services.length ? ` · ${b.services.join(", ")}` : ""}${b.description ? ` — ${b.description}` : ""}` });
  return out;
}

/** 선택 항목과 시간상 겹치는 것(인과 아님) — 인시던트·알럿은 직전 60분의 배포(같은 서비스)·비즈니스 이벤트, 배포·비즈니스는 이후 30분의 알럿·인시던트. */
export function related(items, sel) {
  const out = [];
  if (sel.k === "inc" || sel.k === "alt") {
    for (const e of items) {
      if ((e.k !== "dep" && e.k !== "biz") || (e.k === "dep" && e.lane !== sel.lane)) continue;
      const end = e.end ?? e.at;
      if (e.at <= sel.at && end >= sel.at - 3600e3) out.push({ e, w: end >= sel.at && e.end ? "진행 중" : `${Math.max(0, min(e.at, sel.at))}분 전`, t: sel.at - e.at });
    }
    return out.sort((a, b) => a.t - b.t);
  }
  for (const e of items) if ((e.k === "inc" || e.k === "alt") && e.at >= sel.at && e.at - sel.at <= 1800e3) out.push({ e, w: `${min(sel.at, e.at)}분 후`, t: e.at - sel.at });
  return out.sort((a, b) => a.t - b.t);
}

/** 타임라인 끝 시각(ISO) — 최근 사건 시작 + 1시간 여백이되 '지금'(nowMs)보다 미래로 가지 않는다. 사건이 없거나 anchor=now 면 지금. */
export function timelineEnd(latest, anchorNow, nowMs) {
  return new Date(latest && !anchorNow ? Math.min(new Date(latest).getTime() + 3600e3, nowMs) : nowMs).toISOString();
}

export async function renderTimeline(params, g) {
  let list;
  try { list = await api("/incidents"); } catch (e) { if (g === gen) app.replaceChildren(errorBox(e)); return; }
  const win = [1, 2, 4].includes(Number(params.get("win"))) ? Number(params.get("win")) : 4;
  const latest = list.items.map((i) => i.starts_at).filter(Boolean).sort().pop();
  const to = params.get("to") || timelineEnd(latest, params.get("anchor") === "now", Date.now());
  const from = new Date(new Date(to).getTime() - win * 3600e3).toISOString();      // 범위 = 끝 시각에서 4·2·1시간 앞(from 은 따로 받지 않는다)
  let r;
  try { r = await api(`/timeline?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`); } catch (e) { if (g === gen) app.replaceChildren(errorBox(e)); return; }
  if (g !== gen) return;
  const go = (change) => { const p = new URLSearchParams(location.hash.split("?")[1] || ""); for (const [k, v] of Object.entries(change)) v ? p.set(k, v) : p.delete(k); location.hash = `#/timeline?${p}`; };
  const shift = (dir) => go({ to: new Date(new Date(r.to).getTime() + dir * win * 3600e3).toISOString(), anchor: "" });
  const items = flatten(r);
  if (!items.some((x) => x.key === selKey)) selKey = (items.find((x) => x.k === "inc") || {}).key || null;      // 목업: 처음엔 첫 인시던트가 선택돼 있다
  const body = h("div", { class: "stack" });
  const draw = () => {
    const shown = items.filter((x) => !off.has(x.k));
    const sel = items.find((x) => x.key === selKey);
    body.replaceChildren(
      h("section", { class: "card", id: "tm-lanes", "aria-label": "서비스 레인" },
        h("div", { class: "tm-head" }, h("h3", { class: "tm-h", text: `서비스별 타임라인 · ${new Date(r.to).toLocaleString("ko-KR", { hour12: false, month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}까지` }),
          h("div", { class: "chips", role: "group", "aria-label": "범위" }, WINDOWS.map(([hrs, label]) => h("button", { type: "button", "data-win": hrs, "aria-pressed": String(hrs === win), onclick: () => go({ win: hrs === 4 ? "" : hrs }), text: label }))),
          h("span", { class: "tm-sep" }),
          h("div", { class: "chips", role: "group", "aria-label": "레이어" }, Object.entries(KINDS).map(([k, [label, c]]) => h("button", { type: "button", "data-layer": k, "aria-pressed": String(!off.has(k)),
            onclick: () => { off.has(k) ? off.delete(k) : off.add(k); draw(); } }, h("i", { class: "tm-dot", style: `background:${c}` }), label)))),
        shown.length || r.lanes.length ? h("div", { class: "scroll-x" }, laneSvg(r, shown, win, selKey, (k) => { selKey = k; draw(); })) : h("div", { class: "empty", text: "구간 안 사건·배포 없음" })),
      h("div", { class: "ov-row" }, detailCard(sel, related(items.filter((x) => !off.has(x.k)), sel || { k: "" })), corrCard(r, items)),
      h("section", { class: "card", id: "tm-heat" }, h("h3", { class: "tm-h", text: "이상 히트맵" }),
        h("div", { class: "ov-sub", text: `서비스 × ${r.heatmap.bucket_s / 60}분 구간. 진할수록 심각한 인시던트가 겹친 구간이에요(SEV1이 가장 진해요).` }), heat(r.heatmap), legend()));
  };
  app.replaceChildren(
    pageHead("", `${fmt.time(r.from)} ~ ${fmt.time(r.to)} · 서비스별 사건·알럿·배포(지식 그래프 배포 이력)·비즈니스 이벤트`,
      h("div", { class: "filters" }, h("button", { text: "← 이전", onclick: () => shift(-1) }), h("button", { text: "다음 →", onclick: () => shift(1) }), h("button", { text: "지금", onclick: () => go({ anchor: "now", to: "" }) }))),
    body);
  draw();
}

function detailCard(sel, rel) {
  if (!sel) return h("section", { class: "card", id: "tm-detail" }, h("div", { class: "empty", text: "항목을 눌러 자세히 보세요" }));
  const [label, color] = KINDS[sel.k];
  const when = `${hm(sel.at)}${sel.end ? `–${hm(sel.end)}` : sel.k === "inc" ? "–진행 중" : ""}`;
  return h("section", { class: "card", id: "tm-detail", "data-key": sel.key },
    h("span", { class: "tm-kind", style: `color:${color}`, text: label }), h("div", { class: "tm-t", text: sel.title }),
    h("div", { class: "muted small", text: `${when} · ${sel.lane}` }), h("div", { class: "tm-d", text: sel.desc }),
    h("div", { class: "muted small", style: "margin-top:10px", text: sel.k === "inc" || sel.k === "alt" ? "직전 60분 안의 변경·이벤트" : "이후 30분 안의 알럿·인시던트" }),
    rel.length ? rel.map((x) => h("div", { class: "tm-rel" }, h("span", { class: "tm-rk", style: `color:${KINDS[x.e.k][1]}`, text: KINDS[x.e.k][0] }), h("span", { class: "tm-rt", text: x.e.title }), h("span", { class: "muted", text: x.w })))
      : h("div", { class: "muted small tm-none", text: "연관된 항목이 없어요." }),
    sel.inc ? h("a", { class: "btn-primary", id: "tm-open", href: `#/incidents/${encodeURIComponent(sel.inc)}`, text: "인시던트 상세 열기" }) : null);
}

function corrCard(r, items) {
  return h("section", { class: "card", id: "tm-corr" }, h("h3", { class: "tm-h", text: "변경·이벤트와 인시던트의 상관" }),
    h("div", { class: "ov-sub", style: "margin-bottom:6px", text: "발생 직전 60분 안에 있었던 배포와 비즈니스 이벤트예요. 인과가 아니라 시간상의 겹침이에요." }),
    r.correlations.length ? r.correlations.map((c) => {
      const parts = [...c.deploys_before.map((d) => `배포 ${d.revision} ${hm(d.at)} (${d.minutes_before}분 전)`), ...(c.business_before || []).map((b) => `${b.title} ${hm(b.starts_at)}`)];
      return h("div", { class: "tm-corr", "data-incident": c.incident_id }, link(`#/incidents/${encodeURIComponent(c.incident_id)}`, c.incident_id, "mono"), " ← ", parts.length ? parts.join(" · ") : "직전 60분 안에 연관 변경 없음");
    }) : h("div", { class: "empty", text: "이 구간에 사건이 없어요" }));
}

const el = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text) e.textContent = text; return e; };

export function laneSvg(r, shown, win, selKey, pick) {
  const t0 = ms(r.from), t1 = ms(r.to);
  const lanes = [...r.lanes.map((l) => l.service), ...((r.business || []).length || shown.some((x) => x.k === "biz") ? ["비즈니스"] : [])];
  const L = 140, W = 1100, RH = 38, H = lanes.length * RH + 24;
  const x = (t) => L + ((Math.min(t1, Math.max(t0, t)) - t0) / (t1 - t0)) * (W - L - 10);
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", style: "min-width:720px", role: "img", "aria-label": "서비스별 레인", class: "lanes" });
  const step = win === 4 ? 30 : win === 2 ? 15 : 10;
  for (let t = Math.ceil(t0 / (step * 60000)) * step * 60000; t <= t1; t += step * 60000) {
    svg.append(el("line", { x1: x(t), x2: x(t), y1: 0, y2: H - 18, stroke: "var(--line)" }), el("text", { x: x(t), y: H - 4, "text-anchor": "middle", "font-size": 10, fill: "var(--muted)" }, hm(t)));
  }
  lanes.forEach((name, i) => {
    const y = i * RH + 8;
    svg.append(el("line", { x1: L, x2: W - 10, y1: y + 28, y2: y + 28, stroke: "#1B232D" }), el("text", { x: 4, y: y + 17, "font-size": 12, fill: "var(--text)" }, name.slice(0, 20)));
    for (const it of shown.filter((s) => s.lane === name)) {
      const [, c] = KINDS[it.k], on = it.key === selKey;
      const gEl = el("g", { "data-key": it.key, style: "cursor:pointer", role: "button", tabindex: "0", "aria-label": `${KINDS[it.k][0]} ${it.title}` });
      if (it.k === "inc" || it.k === "biz") {
        const x1 = x(it.at), x2 = it.end ? x(it.end) : it.k === "inc" ? x(t1) : x1;
        const fill = it.k === "inc" ? "rgba(255,107,107,.30)" : "rgba(245,143,196,.30)";
        gEl.append(el("rect", { x: x1, y: y + 2, width: Math.max(it.k === "biz" ? 6 : 4, x2 - x1), height: 24, rx: 4, fill, stroke: on ? "#E8ECF2" : c, "data-incident": it.inc || "", ...(it.k === "biz" ? { "data-business": it.key.slice(4) } : {}) }),
          el("title", {}, `${it.title} · ${it.desc}`));
        if (x2 - x1 > 60) gEl.append(el("text", { x: x1 + 4, y: y + 18, "font-size": 11, fill: "#FFD0D0", "pointer-events": "none" }, it.title.slice(0, 18)));
      } else {
        const px = x(it.at);
        gEl.append(el("line", { x1: px, x2: px, y1: y + 2, y2: y + 26, stroke: c, "stroke-width": 2 }), el("circle", { cx: px, cy: y + 14, r: 5, fill: c, stroke: on ? "#E8ECF2" : "none", "stroke-width": 1.5 }), el("title", {}, `${it.title} · ${it.desc}`));
      }
      gEl.addEventListener("click", () => pick(it.key));
      gEl.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(it.key); } });
      svg.append(gEl);
    }
  });
  return svg;
}

const cellBg = (lv) => (lv ? `rgba(255,107,107,${HEAT_ALPHA[lv] ?? 0.5})` : "#0F1318");
const lvName = (lv) => (lv === "alert" ? "알럿" : lv ? sevInfo(lv).n : "");

export function heat(hm_) {
  if (!hm_.services.length) return h("div", { class: "empty", text: "구간 안 사건·알럿 없음" });
  const t0 = ms(hm_.start), rows = hm_.services.map((s, i) => h("div", { class: "tm-hrow", "data-service": s }, h("span", { class: "tm-hname", title: s, text: s }),
    h("div", { class: "tm-hcells" }, hm_.counts[i].map((n, k) => { const lv = (hm_.levels && hm_.levels[i][k]) || (n ? "unknown" : "");
      return h("div", { class: "tm-hc", "data-level": lv, style: `background:${cellBg(lv)}`, title: `${s} · ${hm(t0 + k * hm_.bucket_s * 1000)} · ${lv ? `${lvName(lv)} · ${n}건` : "이상 없음"}` }); }))));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => hm(t0 + Math.min(hm_.buckets - 1, Math.round(f * (hm_.buckets - 1))) * hm_.bucket_s * 1000)).join("   ·   ");
  return h("div", { class: "scroll-x" }, h("div", { class: "tm-heat" }, rows, h("div", { class: "tm-hax", text: ticks })));
}

function legend() {
  return h("div", { class: "legend", id: "tm-legend" }, ["critical", "high", "warning", "info", "unknown", "alert"].map((lv) => h("span", null, h("i", { style: `background:${cellBg(lv)}` }), lvName(lv))));
}
