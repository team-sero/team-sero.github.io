/* S.E.R.O 콘솔 — 지식 그래프 그림(W7b). 서버가 고른 노드·관계를 결정적 힘 배치로 놓고(같은 입력 → 같은 그림), 목업처럼 알약 모양 노드 버튼 + 관계 색 선으로 그린다. */
import { h } from "./ui.js";

const NS = "http://www.w3.org/2000/svg";
const CENTER = { code: [30, 32], agent: [50, 82], domain: [68, 52] };       // 계층별 시작 위치(%)

function rnd(id) {                                                         // 노드 ID 로 정해지는 0~1 값(mulberry32)
  let a = 0;
  for (const c of id) a = (a * 31 + c.charCodeAt(0)) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function layout(nodes, edges) {
  const pos = new Map();
  for (const n of nodes) {
    const r = rnd(n.id), c = CENTER[n.ui_layer] || [50, 50];
    pos.set(n.id, { x: c[0] + (r() - 0.5) * 30, y: c[1] + (r() - 0.5) * 30, vx: 0, vy: 0, c });
  }
  const list = nodes.map((n) => pos.get(n.id));
  const links = edges.filter((e) => pos.has(e.source) && pos.has(e.target)).map((e) => [pos.get(e.source), pos.get(e.target)]);
  for (let it = 0; it < 220; it++) {
    const cool = 1 - it / 240;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        const dx = (a.x - b.x) * 0.55, dy = a.y - b.y, d2 = dx * dx + dy * dy + 0.5;
        const f = 90 / d2;
        a.vx += (dx / 0.55) * f; b.vx -= (dx / 0.55) * f; a.vy += dy * f; b.vy -= dy * f;
      }
    }
    for (const [a, b] of links) {
      const dx = b.x - a.x, dy = b.y - a.y;
      a.vx += dx * 0.005; a.vy += dy * 0.005; b.vx -= dx * 0.005; b.vy -= dy * 0.005;
    }
    for (const p of list) {
      p.vx += (p.c[0] - p.x) * 0.004; p.vy += (p.c[1] - p.y) * 0.004;
      p.x = Math.min(86, Math.max(14, p.x + Math.max(-4, Math.min(4, p.vx)) * cool)); p.y = Math.min(93, Math.max(7, p.y + Math.max(-4, Math.min(4, p.vy)) * cool));
      p.vx *= 0.5; p.vy *= 0.5;
    }
  }
  // 알약 모양(글자 길이만큼 넓다)끼리 겹치지 않게 밀어낸다 — 캔버스 약 680×560px 기준
  const box = nodes.map((n) => ({ p: pos.get(n.id), w: Math.min(150, 40 + (n.label || n.id).length * 7) / 6.8, h: 28 / 5.6 }));
  for (let pass = 0; pass < 80; pass++) {
    let moved = false;
    for (let i = 0; i < box.length; i++) {
      for (let j = i + 1; j < box.length; j++) {
        const a = box[i], b = box[j];
        const ox = (a.w + b.w) / 2 - Math.abs(a.p.x - b.p.x), oy = (a.h + b.h) / 2 - Math.abs(a.p.y - b.p.y);
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        if (oy < ox) { const d = (oy / 2 + 0.2) * (a.p.y <= b.p.y ? 1 : -1); a.p.y -= d; b.p.y += d; }
        else { const d = (ox / 2 + 0.2) * (a.p.x <= b.p.x ? 1 : -1); a.p.x -= d; b.p.x += d; }
        for (const q of [a, b]) { q.p.x = Math.min(100 - q.w / 2 - 1, Math.max(q.w / 2 + 1, q.p.x)); q.p.y = Math.min(95, Math.max(5, q.p.y)); }
      }
    }
    if (!moved) break;
  }
  return pos;
}

const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const pathLayer = (d, stroke, extra) => {
  const svg = svgEl("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true", class: "kg-lines" });
  svg.append(svgEl("path", { d, fill: "none", stroke, "vector-effect": "non-scaling-stroke", ...extra }));
  return svg;
};

/** 그래프 캔버스를 그린다. sel = 고른 노드 ID, layer = all|code|agent|domain, pick(id) = 노드를 눌렀을 때. */
export function drawGraph(canvas, ov, pos, { sel, layer, pick }) {
  const on = (e) => e.source === sel || e.target === sel;
  const d = (list) => list.map((e) => { const a = pos.get(e.source), b = pos.get(e.target); return a && b ? `M${a.x.toFixed(2)} ${a.y.toFixed(2)} L${b.x.toFixed(2)} ${b.y.toFixed(2)}` : ""; }).join(" ");
  const colors = Object.fromEntries(ov.legend.map((l) => [l.group, l.color]));
  const groups = [...new Set(ov.edges.map((e) => e.group))];
  const kids = groups.map((g) => pathLayer(d(ov.edges.filter((e) => e.group === g && !on(e))), colors[g] || "#6B7686", { "stroke-opacity": ".38", "stroke-width": "1" }));
  kids.push(pathLayer(d(ov.edges.filter(on)), "#E8ECF2", { "stroke-width": "2", class: "kg-hl" }));
  const related = new Set(ov.edges.filter(on).flatMap((e) => [e.source, e.target]));
  for (const n of ov.nodes) {
    const p = pos.get(n.id), t = ov.types[n.ui_type];
    const dim = layer !== "all" && n.ui_layer !== layer && !related.has(n.id);
    const isSel = n.id === sel;
    kids.push(h("button", { type: "button", class: `kg-node${isSel ? " sel" : ""}`, "data-id": n.id, "data-layer": n.ui_layer, title: `${t.label} · ${n.id}`,
      style: `left:${p.x}%;top:${p.y}%;opacity:${dim ? 0.25 : 1};border-color:${isSel ? "#E8ECF2" : related.has(n.id) ? t.color : "#34414F"};background:${isSel ? "#243041" : "#161C24"}`,
      onclick: () => pick(n.id) },
    h("span", { class: "kg-dot", style: `background:${t.color}` }), h("span", { class: "kg-label", text: n.label })));
  }
  canvas.replaceChildren(...kids);
}
