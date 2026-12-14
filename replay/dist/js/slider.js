/* S.E.R.O 콘솔 — 사건 상세 타임라인 슬라이더(G6): 재생·일시정지·1분 앞뒤·라이브로, 장애 시작·배포·조치 눈금. 커서는 차트와 나눈다(cursor.js). */
import { api } from "./api.js";
import { KIND_COLOR } from "./chart.js";
import { cursor } from "./cursor.js";
import { every, gen } from "./runtime.js";
import { errorBox, h } from "./ui.js";

const CELL = { past: "#2B5A4B", future: "#1B232D", anomaly: "#8A3A3A", cursor: "#E8ECF2" };
const hhmm = (ms) => new Date(ms).toLocaleTimeString("ko-KR", { hour12: false, hour: "2-digit", minute: "2-digit" });

export function timelineSlider(id, g) {
  const sec = h("section", { class: "card slider", "aria-label": "타임라인" });
  let d = null, idx = null, timer = null;       // d = 서버 응답, idx = 커서 칸(null = 라이브)
  const clock = h("span", { class: "mono", id: "tl-time" }), rel = h("span", { class: "small muted", id: "tl-rel" });
  const cells = h("div", { class: "cells" }), marks = h("div", { class: "marks" });
  const range = h("input", { type: "range", min: 0, max: 0, value: 0, "aria-label": "시간 이동", id: "tl-range", oninput: (e) => { stop(); move(+e.target.value); } });
  const axis = h("div", { class: "axis small" });
  const bPrev = h("button", { "aria-label": "1분 전", id: "tl-prev", text: "◀", onclick: () => { stop(); move((idx ?? liveIdx()) - 1); } });
  const bPlay = h("button", { id: "tl-play", text: "재생", onclick: () => play() });
  const bNext = h("button", { "aria-label": "1분 후", id: "tl-next", text: "▶", onclick: () => { stop(); move((idx ?? liveIdx()) + 1); } });
  const bLive = h("button", { class: "live", id: "tl-live", onclick: () => { stop(); idx = null; paint(); } });
  sec.append(h("div", { class: "tl-head" }, h("h3", { text: "타임라인" }), clock, rel, bPrev, bPlay, bNext, bLive),
    h("div", { class: "tl-bar" }, cells, marks), range, axis);

  const ms = (iso) => new Date(iso).getTime();
  const step = () => (d ? d.step_s * 1000 : 60000);
  const n = () => (d ? Math.floor((ms(d.axis_to || d.to) - ms(d.from)) / step()) + 1 : 0);      // axis_to = 차트와 같은 오른쪽 끝(예측 자리 '미래' 칸 포함)
  const liveIdx = () => Math.min(n() - 1, Math.max(0, Math.round((ms(d.live_at) - ms(d.from)) / step())));
  const at = (i) => ms(d.from) + i * step();
  const idxOf = (iso) => (ms(iso) - ms(d.from)) / step();
  const pct = (i) => (n() > 1 ? (i / (n() - 1)) * 100 : 0);

  function move(i) { idx = Math.max(0, Math.min(liveIdx(), i)); if (idx >= liveIdx()) idx = null; paint(); }
  function stop() { clearInterval(timer); timer = null; }
  function play() {
    if (timer) { stop(); paint(); return; }
    const startIdx = Math.max(0, Math.round(idxOf(d.start)) - 12);
    idx = (idx == null || idx >= liveIdx()) ? startIdx : idx;
    timer = setInterval(() => {
      if (g !== gen) { stop(); return; }
      const nx = (idx ?? 0) + 1;
      if (nx > liveIdx()) { stop(); idx = null; } else idx = nx;
      paint();
    }, 300);
    paint();
  }

  function build() {                      // 칸 수·눈금·축은 서버 응답이 바뀔 때만 다시 만든다
    cells.replaceChildren(...Array.from({ length: n() }, () => h("div", { class: "c" })));
    const placed = [];
    marks.replaceChildren(...d.events.map((e) => {
      const p = pct(Math.min(n() - 1, Math.max(0, idxOf(e.at)))), c = KIND_COLOR[e.kind] || "#93A0B2";
      const row = placed.filter((q) => Math.abs(q - p) < 12).length;           // 가까운 눈금끼리는 글자를 위로 쌓아 겹치지 않게
      placed.push(p);
      return h("div", { class: "mk", title: e.label, "data-kind": e.kind, style: `left:${p.toFixed(2)}%;border-color:${c}` },
        h("span", { style: `color:${c};top:${-2 - row * 13}px;${p > 70 ? "right:4px;left:auto" : ""}`, text: `${e.label} ${hhmm(ms(e.at))}` }));       // 오른쪽 끝에서는 글자를 왼쪽으로 펼쳐 카드 밖으로 나가지 않게
    }));
    range.max = String(n() - 1);
    const sp = pct(idxOf(d.start)), late = sp > 70;       // 장애 시작이 오른쪽 끝에 가까우면 글자를 왼쪽으로 펼치고 끝 시각과 겹치지 않게 뺀다
    axis.replaceChildren(...[h("span", { text: hhmm(ms(d.from)) }),
      h("span", { style: `left:${sp.toFixed(2)}%${late ? ";transform:translateX(-100%)" : ""}`, text: `${hhmm(ms(d.start))} 장애 시작` }),
      sp > 92 ? null : h("span", { class: "r", text: hhmm(ms(d.axis_to || d.to)) })].filter(Boolean));       // replaceChildren(null) 은 'null' 글자가 된다
  }

  function paint() {
    if (!d) return;
    const live = liveIdx(), cur = idx ?? live, s0 = Math.round(idxOf(d.start)), an = Math.min(live, Math.round(idxOf(d.anomaly_to)));
    [...cells.children].forEach((c, i) => { c.style.background = i === cur ? CELL.cursor : i > live ? CELL.future : (i >= s0 && i <= an) ? CELL.anomaly : CELL.past; });
    range.value = String(cur);
    clock.textContent = hhmm(at(cur));
    const rm = cur - s0;
    rel.textContent = rm >= 0 ? `장애 시작 후 ${rm}분` : `장애 시작 ${-rm}분 전`;
    bPlay.textContent = timer ? "일시정지" : "재생";
    bLive.textContent = idx == null ? (d.closed ? "종결 시점" : "● 라이브") : (d.closed ? "종결 시점으로" : "라이브로 돌아가기");
    bLive.dataset.live = String(idx == null);
    cursor.set(idx == null ? null : at(idx), ms(d.live_at));
  }

  let sig = "";
  async function load() {
    try {
      const r = await api(`/incidents/${encodeURIComponent(id)}/slider`);
      if (g !== gen) return;
      const k = JSON.stringify([r.from, r.to, r.axis_to, r.start, r.events, r.anomaly_to]);
      d = r;
      if (k !== sig) { sig = k; build(); }
      paint();
    } catch (e) { if (g === gen && !d) sec.replaceChildren(errorBox(e)); }
  }
  load();
  every(g, 5000, () => (document.hidden ? null : load()));
  return sec;
}
