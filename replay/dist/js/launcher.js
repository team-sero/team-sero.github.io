/* S.E.R.O 콘솔 — 다른 화면에 떠 있는 대화(목업 launcher): 오른쪽 아래 동그란 버튼 + 승인 필요 티저 + 빨간 뱃지, 누르면 사건 대화 패널(사건 칩으로 사건을 고른다).
   뱃지·티저 = 지금 승인 대기인 사건 수·온콜 이름(실제 데이터). 사건 상세 화면에서는 오른쪽 레일이 대신하므로 없다(목업 showLauncher). 서버 문자열은 textContent 로만 넣는다. */
import { api } from "./api.js";
import { gen } from "./runtime.js";
import { threadPanel } from "./thread.js";
import { h } from "./ui.js";

const NS = "http://www.w3.org/2000/svg";
const ICON = { open: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z", close: "M6 6l12 12M18 6 6 18" };
const icon = (d) => {
  const svg = document.createElementNS(NS, "svg");
  for (const [k, v] of Object.entries({ width: 26, height: 26, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 1.9, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) svg.setAttribute(k, v);
  const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); svg.append(p);
  return svg;
};

let root = null, fab = null, teaser = null, badge = null, panel = null;
let pending = [], current = null, shownOn = false, openSeq = 0;
const owners = new Map();      // 사건 → 온콜 1순위 이름(카드 응답)

function ensure() {
  if (root) return;
  teaser = h("button", { type: "button", class: "teaser", id: "chat-teaser", hidden: true, onclick: () => open(pending[0] && pending[0].id) });
  badge = h("span", { class: "badge", id: "chat-badge", hidden: true });
  fab = h("button", { type: "button", class: "fab", id: "chat-fab", "aria-label": "에이전트 대화 열기", onclick: () => (panel ? close() : open()) }, icon(ICON.open), badge);
  root = h("div", { class: "launcher", id: "chat-launcher", hidden: true }, teaser, fab);
  document.body.append(root);
}

function close() {
  if (panel) { if (typeof panel.dispose === "function") panel.dispose(); panel.remove(); panel = null; }
  const d = document.getElementById("step-drawer"); if (d) d.remove();
  if (!fab) return;
  fab.setAttribute("aria-label", "에이전트 대화 열기");
  fab.replaceChildren(icon(ICON.open), badge);
  paintBadge();
}

async function open(id) {
  ensure();
  close();
  const g = gen, tok = ++openSeq;      // 연달아 눌러 겹친 open 은 마지막 것만 패널을 만든다(앞 것이 만들면 dispose 못 한 패널이 남는다)
  let list = [];
  try { list = (await api("/incidents?limit=200")).items; } catch { /* 칩 없이 열린다 */ }
  if (g !== gen || !shownOn || tok !== openSeq) return;      // 기다리는 사이 화면이 바뀌었다
  const open_ = list.filter((i) => i.progress !== "closed");
  const ids = [...new Set([...pending.map((p) => p.id), ...open_.reverse().map((i) => i.id)])].slice(0, 6);
  current = id || (ids.includes(current) ? current : ids[0]) || current || (list.length ? list[list.length - 1].id : null);
  if (!current) { close(); return; }
  const chips = h("div", { class: "inc-chips", id: "inc-chips" }, (ids.includes(current) ? ids : [current, ...ids]).map((i) => h("button", { type: "button", "data-id": i, "aria-pressed": String(i === current), text: i, onclick: () => open(i) })));
  panel = threadPanel(current, gen, { overlay: { chips, onClose: close, openDetail: (i) => { location.hash = `#/incidents/${encodeURIComponent(i)}`; } } });
  document.body.append(panel);
  fab.setAttribute("aria-label", "에이전트 대화 접기");
  fab.replaceChildren(icon(ICON.close), badge);
  paintBadge();
}

function paintBadge() {
  if (!badge) return;
  const on = !panel && pending.length > 0;
  badge.hidden = !on; badge.textContent = String(pending.length);
  teaser.hidden = !on;
  if (on) {
    const o = owners.get(pending[0].id);
    teaser.textContent = o ? `@${o}님, 조치안 승인이 필요해요` : "조치안 승인이 필요해요";
  }
}

/** 화면이 바뀔 때마다 — 상세 화면이면 숨기고 떠 있던 대화를 접는다(레일이 대신한다). */
export function updateLauncher(screen) {
  ensure();
  close();
  shownOn = screen !== "detail";
  root.hidden = !shownOn;
}

/** 승인 대기 사건 목록(주기 갱신) — 뱃지 수·티저의 온콜 이름. */
export async function setPending(items) {
  ensure();
  pending = items || [];
  const first = pending[0];
  if (first && !owners.has(first.id)) {
    try { const c = await api(`/incidents/${encodeURIComponent(first.id)}/card`); const o = ((c.escalation || {}).oncall || [])[0]; owners.set(first.id, o && o.name ? o.name : ""); } catch { /* 이름 없이 */ }
  }
  paintBadge();
}
