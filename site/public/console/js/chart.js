/* S.E.R.O 콘솔 — 모니터링 차트(G12, 목업 치수): 제목 줄 + 84px 상자(기준 띠·이상 구간·이벤트선·실측 선·예측 점선·한도선·커서). DOM·SVG API 만 쓴다. */
import { cursor } from "./cursor.js";
import { h } from "./ui.js";

const NS = "http://www.w3.org/2000/svg";
const BAD = "#FF8A8A";
export const KIND_COLOR = { start: "#FF6B6B", deploy: "#6EA8FE", action: "#5BC8AF" };      // 슬라이더 눈금과 같은 색
export const UNIT_FMT = {
  bytes: (v) => (v >= 2 ** 30 ? `${(v / 2 ** 30).toFixed(1)}Gi` : `${Math.round(v / 2 ** 20)}Mi`),
  cores: (v) => `${v.toFixed(2)}`, count: (v) => `${Math.round(v)}`, pods: (v) => `${Math.round(v)}`,      // 재시작 횟수·파드 수는 정수(increase() 외삽 소수 2.04 → 2)
};
const hhmm = (v) => new Date(v).toLocaleTimeString("ko-KR", { hour12: false, hour: "2-digit", minute: "2-digit" });      // 목업·슬라이더 축과 같은 'HH:MM'
const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };

/** 지표 응답에서 가장 최근 점의 값(시리즈가 여럿이면 가장 큰 값) — 없으면 null. */
export function latestValue(m) {
  let best = null;
  for (const s of m.series || []) { const p = s.points[s.points.length - 1]; if (p && (best == null || p[1] > best)) best = p[1]; }
  return best;
}

/** 시각 t(ms) 이전의 가장 가까운 점 — 시리즈(파드)가 여럿이면 가장 큰 값. */
export function valueAt(m, t) {
  let best = null;
  for (const s of m.series || []) {
    let v = null;
    for (const p of s.points) { if (new Date(p[0]).getTime() <= t) v = p[1]; else break; }
    if (v != null && (best == null || v > best)) best = v;
  }
  return best;
}

const okBand = (m) => (m.baseline && m.baseline.status === "ok" ? m.baseline : null);

/** 값 v 의 표시(목업 머리글): 값 글자·색, 상태, 정상 범위 글자. 빨간 영역과 같은 기준 — 한도 초과 또는 기준 띠 이탈(준비 파드처럼 아래쪽만 보는 지표는 위쪽 제외). */
export function panelState(m, v) {
  const f = UNIT_FMT[m.unit] || ((x) => String(x)), band = okBand(m), low = !!band && band.side === "low";
  let range = "", status = "", bad = false;
  const bandRange = band ? (low ? `정상 ≥ ${f(band.lo)}` : band.lo > 0 ? `정상 ${f(band.lo)}–${f(band.hi)}` : `정상 ≤ ${f(band.hi)}`) : "";
  range = m.limit ? `정상 ≤ ${f(m.limit)}` : bandRange;
  if (v != null) {
    if (m.limit && v > m.limit) { bad = true; status = `×${(v / m.limit).toFixed(1)} 초과`; }
    else if (band && !low && v > band.hi) { bad = true; status = band.hi > 0 ? `×${(v / band.hi).toFixed(1)} 초과` : "초과"; range = bandRange; }      // 한도 안이어도 기준 띠를 넘으면 띠 기준으로 말한다(빨간 영역과 같은 기준)
    else if (band && v < band.lo) { bad = true; status = v >= band.lo * 0.1 ? `×${(band.lo / v).toFixed(1)} 미달` : "미달"; range = bandRange; }      // 0 근처는 배수가 무의미해 글자만
  }
  return { cur: v == null ? "—" : f(v), bad, status, range };
}

/** 차트 제목 줄(목업): 지표 이름 · 커서 시각의 값 · 한도(또는 기준 띠) 대비 · 정상 범위. 값은 데이터가 있을 때만. */
export function chartHead(m) {
  const cur = h("span", { class: "cur" }), st = h("span", { class: "st" }), rg = h("span", { class: "rg" });
  const t0 = m.from ? new Date(m.from).getTime() : 0;
  const place = (t) => {
    const s = panelState(m, t == null ? null : valueAt(m, t));
    cur.textContent = s.cur; cur.style.color = s.bad ? BAD : "";
    // 목업: 정상이면 초록 '정상'
    st.textContent = s.status || (s.cur === "—" ? "" : "정상"); st.style.color = s.bad ? BAD : "#7BE0C6";
    rg.textContent = s.range;
  };
  const row = h("div", { class: "ch-head" }, h("span", { class: "k", text: m.title }), cur, st, rg, okBand(m) ? null : h("span", { class: "nb", text: "기준 데이터 부족" }));
  place(cursor.at() ?? t0);
  const off = cursor.subscribe((t) => { if (!row.isConnected) { off(); return; } place(t); });
  return row;
}

/** 모든 패널·슬라이더가 같이 쓰는 x축 [t0, tEnd](ms). 슬라이더 응답이 실려 있으면 그 범위(예측 자리 포함), 없으면 패널의 요청 구간 + 예측선 끝. */
export function chartAxis(panels) {
  const ok = panels.filter((m) => !m.error && m.from);
  const sl = ok.find((m) => m.axis);
  if (sl) return { t0: new Date(sl.axis.from).getTime(), tEnd: new Date(sl.axis.to).getTime() };
  const fcEnd = (m) => (m.forecast && m.forecast.points && m.forecast.points.length ? new Date(m.forecast.points[m.forecast.points.length - 1][0]).getTime() : 0);
  return { t0: Math.min(...ok.map((m) => new Date(m.from).getTime())), tEnd: Math.max(0, ...ok.map((m) => Math.max(new Date(m.to).getTime(), fcEnd(m)))) };
}

/** 차트 상자. events = 슬라이더 눈금과 같은 목록([{at, kind, label}]). 그린 요소는 상자의 data-* 로 알린다(범례·시험). */
export function lineChart(m, events = [], axis = null) {
  const series = m.series || [];
  if (!series.some((s) => s.points.length)) return h("div", { class: "empty", text: "데이터 없음(수집되지 않았거나 라벨이 다름)" });
  const t0 = axis ? axis.t0 : new Date(m.from).getTime(), t1 = new Date(m.to).getTime();      // 왼쪽 끝도 모든 패널이 같다(데이터가 늦게 시작해도 빈 칸으로 둔다)
  const fc = m.forecast && m.forecast.points && m.forecast.points.length ? m.forecast : null;
  const tEnd = Math.max(t1, axis ? axis.tEnd : 0);      // 모든 패널이 같은 오른쪽 끝을 쓴다(예측 자리 — 슬라이더와 같은 범위)
  const band = okBand(m);
  const vals = series.flatMap((s) => s.points.map((p) => p[1])).concat(m.limit || 0, band ? band.hi : 0, fc ? fc.points.map((p) => p[1]) : []);
  const ymax = Math.max(...vals) * 1.12 || 1;
  const xp = (t) => ((t - t0) / Math.max(1, tEnd - t0)) * 100;
  const yp = (v) => Math.min(97, Math.max(3, (1 - v / ymax) * 100));
  const pct = (n) => n.toFixed(2);
  const box = h("div", { class: "cbox", style: "position:relative;height:84px;margin-top:4px;background:#0F1318;border:1px solid #242D39;border-radius:6px;overflow:hidden" });
  const drawn = { band: false, anomaly: false, forecast: !!fc, events: 0 };
  if (band) {
    const top = yp(band.hi), bottom = band.lo > 0 ? yp(band.lo) : 100;
    box.append(h("div", { class: "band", style: `position:absolute;left:0;right:0;top:${top.toFixed(1)}%;height:${Math.max(1, bottom - top).toFixed(1)}%;background:rgba(91,200,175,.10)` }));
    drawn.band = true;
  }
  for (const a of m.anomalies || []) {
    const l = Math.max(0, xp(new Date(a.from).getTime())), r = Math.min(100, xp(new Date(a.to).getTime()));
    if (r > l) { box.append(h("div", { class: "anom", style: `position:absolute;top:0;bottom:0;left:${pct(l)}%;width:${pct(r - l)}%;background:rgba(255,107,107,.14)` })); drawn.anomaly = true; }
  }
  if (m.limit) box.append(h("div", { class: "limit", style: `position:absolute;left:0;right:0;top:${yp(m.limit).toFixed(1)}%;border-top:1px dashed ${BAD}` }));
  for (const e of events) {
    const t = new Date(e.at).getTime();
    if (!(t >= t0 && t <= tEnd)) continue;
    box.append(h("div", { class: "ev", "data-kind": e.kind, title: e.label, style: `position:absolute;top:0;bottom:0;left:${pct(xp(t))}%;border-left:1px dashed ${KIND_COLOR[e.kind] || "#93A0B2"}` }));
    drawn.events += 1;
  }
  const svg = svgEl("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "none", style: "position:absolute;inset:0;width:100%;height:100%", "aria-label": m.title, role: "img" });
  const poly = (pts, attrs) => svgEl("polyline", { points: pts.map((p) => `${pct(xp(new Date(p[0]).getTime()))},${pct(yp(p[1]))}`).join(" "), fill: "none", "vector-effect": "non-scaling-stroke", ...attrs });
  for (const s of series.slice(0, 8)) {
    if (!s.points.length) continue;
    const line = poly(s.points, { class: "series", stroke: "#6EA8FE", "stroke-width": 1.6 });
    const title = svgEl("title", {}); title.textContent = `${Object.values(s.labels).join(" ") || m.title}`; line.append(title);
    svg.append(line);
  }
  if (fc) svg.append(poly(fc.points, { class: "forecast", stroke: "#FFB26B", "stroke-width": 1.4, "stroke-dasharray": "4 3" }));
  box.append(svg);
  const cline = h("div", { class: "cursor", style: "position:absolute;top:0;bottom:0;border-left:1px solid #E8ECF2" });
  const dot = h("div", { class: "cdot", style: "position:absolute;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:#E8ECF2" });
  const place = (t) => {
    const inside = t != null && t >= t0 && t <= t1;
    cline.style.display = dot.style.display = inside ? "" : "none";
    if (!inside) return;
    cline.style.left = dot.style.left = `${pct(xp(t))}%`;
    const v = valueAt(m, t);
    dot.style.top = `${(v == null ? 50 : yp(v)).toFixed(1)}%`;
  };
  place(cursor.at());
  const off = cursor.subscribe((t) => { if (!box.isConnected) { off(); return; } place(t); });
  box.append(cline, dot);
  box.dataset.band = String(drawn.band); box.dataset.anomaly = String(drawn.anomaly); box.dataset.forecast = String(drawn.forecast); box.dataset.events = String(drawn.events);
  return h("div", null, box, h("div", { class: "axis small" }, h("span", { text: hhmm(t0) }), h("span", { class: "r", text: hhmm(tEnd) })));
}

/** 범례 한 줄 — 목업 문구 그대로, 실제로 그린 요소만 말한다. 예측 근거는 한 줄 더. */
export function chartLegend(panels) {
  const ok = panels.filter((m) => !m.error);
  const fc = ok.find((m) => m.forecast && m.forecast.points && m.forecast.points.length);
  const band = ok.some((m) => okBand(m)), anom = ok.some((m) => (m.anomalies || []).length);
  const a = ["파란 선은 실측", fc ? "점선은 조치 승인 후 예측" : null].filter(Boolean).join(", ") + "이에요.";
  const b = [band ? "초록 띠는 정상 범위" : null, anom ? "붉은 영역은 이상 구간" : null].filter(Boolean).join(", ");
  return h("div", { class: "cleg", id: "chart-legend" }, h("div", { text: b ? `${a} ${b}이에요.` : a }),
    fc ? h("div", { id: "forecast-basis", text: `예측: ${fc.title} = ${fc.forecast.basis} (${fc.forecast.from_replicas}대 → ${fc.forecast.to_replicas}대). 다른 지표는 대수에 비례하지 않아 예측선이 없어요.` }) : null);
}
