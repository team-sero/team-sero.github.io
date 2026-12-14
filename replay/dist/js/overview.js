/* S.E.R.O 콘솔 — 개요 화면(G2·G3): KPI 4개(활성·MTTA·MTTR·승인 대기)·Severity 도넛·일별 추이·서비스×일자 히트맵(오늘 열 테두리)·인시던트 목록(칩 필터·진행바). 목업 치수 그대로. */
import { api } from "./api.js";
import { app, every, gen } from "./runtime.js";
import { SEV, SEV_ORDER, errorBox, fmt, h, sevChip, sevInfo, sevKey, stageProgress, statusChip } from "./ui.js";

// 알럿 라벨이 표에 없는 값이면 미분류로 합친다(같은 키가 여러 번 나오면 더한다)
const bucket = (counts) => { const o = {}; for (const [k, n] of Object.entries(counts || {})) o[sevKey(k)] = (o[sevKey(k)] || 0) + n; return o; };
const SEV_SHOWN = ["critical", "high", "warning", "info"];      // 목업의 SEV1~4 — 미분류(unknown)는 있을 때만 막대·범례에 더한다

export async function renderOverview(params, g) {
  const sev = params.get("severity") || "";
  const status = params.get("status") || "";
  const q = (params.get("q") || "").trim();
  const days = Number(params.get("days") || 7);
  const until = params.get("until") || "";             // 지난 기록을 볼 때(구간 끝 시각) — 기본은 지금
  // 머리·필터는 한 번만 만든다(5초마다 다시 그리면 열어 둔 드롭다운·포커스가 사라짐) — 숫자·표만 갱신
  const err = h("div"), kpiBox = h("div"), charts = h("div"), heat = h("div"), listTitle = h("h2", { text: "인시던트 목록" }), listBody = h("div");
  const chip = (label, key) => h("button", { type: "button", "data-sev": key, "aria-pressed": String(sev === key), onclick: () => nav({ severity: key }), text: label });
  const unknownChip = h("span", { hidden: true }, chip("미분류", "unknown"));       // 미분류 건수가 있을 때만 보인다(임시 상태 — W5 심각도 4축이 들어오면 없어짐)
  const chips = h("div", { class: "chips", role: "group", "aria-label": "Severity 필터" },
    chip("전체", ""), ...SEV_ORDER.filter((k) => k !== "unknown").map((k) => chip(SEV[k].n, k)), unknownChip,
    status ? h("button", { type: "button", "aria-pressed": "true", title: "필터 해제", onclick: () => nav({ status: "" }), text: `상태: ${statusName(status)} ✕` }) : null,
    q ? h("button", { type: "button", "aria-pressed": "true", title: "검색 해제", onclick: () => nav({ q: "" }), text: `검색: ${q} ✕` }) : null);
  app.replaceChildren(
    err, kpiBox, charts, heat,
    h("section", { class: "card inc-list", "aria-label": "인시던트 목록" }, h("div", { class: "head" }, listTitle, chips), listBody));

  const draw = async () => {
    let summary, list;
    try {
      summary = await api(`/incidents/summary?days=${days}${until ? `&until=${encodeURIComponent(until)}` : ""}`);
      // 목록 = 집계 구간(최근 N일) 안에 시작한 사건 + 구간 밖이어도 지금 열려 있는 사건(운영자가 놓치면 안 되므로). 도넛·추이·히트맵은 구간 안에 시작한 사건만.
      const base = [];
      if (sev && sev !== "unknown") base.push(["severity", sev]);       // 미분류는 표에 없는 라벨(page·error 등)도 합쳐야 해서 서버에 보내지 않고 아래에서 거른다
      const get = (extra) => api(`/incidents?${new URLSearchParams([...base, ["limit", "1000"], ...Object.entries(extra)])}`);
      const openStatus = status && status !== "closed";                   // 열린 상태 필터(승인 대기 등)는 구간과 무관하게 지금 값
      const [inWindow, open] = await Promise.all([get(status ? { status, ...(openStatus ? {} : { since: summary.from }) } : { since: summary.from }), status ? null : get({ status: "open" })]);
      const seen = new Map();
      for (const r of [...inWindow.items, ...(open ? open.items : [])]) seen.set(r.id, r);
      list = { items: [...seen.values()].filter((r) => r.progress !== "closed" ? true : (r.starts_at || "") <= summary.until) };
    } catch (e) { if (g === gen) err.replaceChildren(errorBox(e)); return; }
    if (g !== gen) return;
    err.replaceChildren();
    const env = document.getElementById("env");
    env.textContent = summary.env && summary.env.namespace ? `테스트베드 · ${summary.env.namespace}` : ""; env.hidden = !env.textContent;
    let tok = null;
    try { tok = await api(`/budget/overview?days=${days}${until ? `&until=${encodeURIComponent(until)}` : ""}`); } catch { /* 토큰 타일만 빠진다 */ }
    if (g !== gen) return;
    kpiBox.replaceChildren(kpis(summary, days, tok));
    unknownChip.hidden = !(sev === "unknown" || Object.keys(bucket(summary.by_severity)).includes("unknown") || Object.keys(bucket(summary.kpi.open_by_severity)).includes("unknown"));
    charts.replaceChildren(h("div", { class: "ov-row" }, sevCard(summary, days), trendCard(summary, days)));
    heat.replaceChildren(heatCard(summary, days));
    const bySev = sev === "unknown" ? list.items.filter((r) => sevKey(r.severity) === "unknown") : list.items;
    const items = q ? bySev.filter((r) => [r.id, r.title, r.alert, r.service, r.summary].some((x) => String(x || "").toLowerCase().includes(q.toLowerCase()))) : bySev;
    listBody.replaceChildren(listTable(items));
  };
  await draw();
  every(g, 5000, draw);
}

const clip = (s, n) => (String(s).length > n ? `${String(s).slice(0, n)}…` : String(s));      // 목록 화면에서만 줄인다(원문은 상세에서)
const statusName = (s) => ({ awaiting_approval: "승인 대기", open: "열림", investigating: "조사 중", executing: "실행 중", verifying: "복구 확인 중", closed: "종결" }[s] || s);

export function nav(change) {
  const [, query = ""] = location.hash.slice(1).split("?");
  const p = new URLSearchParams(query);
  for (const [k, v] of Object.entries(change)) v ? p.set(k, v) : p.delete(k);
  location.hash = `#/?${p}`;
}

export function select(id, options, value, onchange) {
  const s = h("select", { id, onchange: (e) => onchange(e.target.value) });
  for (const [v, label] of options) s.append(h("option", { value: v, selected: v === value, text: label }));
  return s;
}

function kpis(s, days, tok) {
  const k = s.kpi;
  const card = (label, value, sub, color, extra) => h("div", { class: "card kpi", ...extra }, h("div", { class: "label", text: label }),
    h("div", { class: "value", style: color ? `color:${color}` : null, text: value }), h("div", { class: "sub" }, sub));
  const bySev = Object.entries(bucket(k.open_by_severity)).sort((a, b) => SEV_ORDER.indexOf(a[0]) - SEV_ORDER.indexOf(b[0]));
  const openSub = bySev.length ? bySev.flatMap(([x, n], i) => [i ? " · " : "", h("span", { style: "white-space:nowrap", text: `${sevInfo(x).n} ${n}건` })]) : "";
  const wait = k.awaiting_approval;
  return h("div", { class: "kpis" },
    card("활성 인시던트", k.open, openSub),
    card("평균 인지 시간 (MTTA)", fmt.dur(k.mtta_s), `최근 ${days}일`),
    card("평균 복구 시간 (MTTR)", fmt.dur(k.mttr_s), `최근 ${days}일${k.mttr_excluded_recurred ? ` · 재발로 제외 ${k.mttr_excluded_recurred}건` : ""}`),      // 복구 뒤 재발한 사건은 평균에서 뺀다(W13b)
    card("승인 대기", wait, wait ? "조치안 검토가 필요해요" : "대기 중인 조치안이 없어요", wait ? "#FFB26B" : "#7BE0C6",
      wait ? { role: "link", tabindex: "0", style: "cursor:pointer", title: "승인 대기 사건만 보기", onclick: () => nav({ status: "awaiting_approval" }),
        onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); nav({ status: "awaiting_approval" }); } } } : null),
    tok ? tokenTile(tok, days, card) : null);
}

/** 토큰 예외 타일 — 구간 안 사건 중 토큰이 한도의 90% 를 넘었거나 한도에 닿은 것(워크플로 예산 기록). 눌러서 토큰 예산 화면으로. */
function tokenTile(t, days, card) {
  const e = t.exceptions, go = () => { location.hash = e.incidents.length ? `#/budget?inc=${encodeURIComponent(e.incidents[0].id)}` : "#/budget"; };
  const sub = e.total ? `90% 넘음 ${e.warn}건 · 한도 도달 ${e.limit}건` : t.incident_count ? `최근 ${days}일 사건 ${t.incident_count}건 모두 예산 안이에요` : `최근 ${days}일 사건이 없어요`;
  return card("토큰 예외", e.total, sub, e.total ? "#FFB26B" : "#7BE0C6", { id: "tile-token", role: "link", tabindex: "0", style: "cursor:pointer", title: "토큰 예산 화면 열기", onclick: go,
    onkeydown: (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); go(); } } });
}

function sevCard(s, days) {
  const bySeverity = bucket(s.by_severity);
  const total = Object.values(bySeverity).reduce((a, b) => a + b, 0);
  const keys = [...SEV_SHOWN, ...(bySeverity.unknown ? ["unknown"] : [])];
  let acc = 0;
  const stops = keys.map((k) => { const from = (acc / (total || 1)) * 100; acc += bySeverity[k] || 0; return `${SEV[k].raw} ${from.toFixed(2)}% ${((acc / (total || 1)) * 100).toFixed(2)}%`; }).join(", ");
  const donut = h("div", { class: "donut", role: "img", "aria-label": "Severity 비율 도넛 차트", style: `background:${total ? `conic-gradient(${stops})` : "var(--line)"}` },
    h("div", { class: "hole" }, h("b", { text: total }), h("span", { text: "전체" })));
  const rows = keys.map((k) => {
    const n = bySeverity[k] || 0, p = total ? Math.round((n / total) * 100) : 0;
    return h("div", { "data-sev": k }, h("div", { class: "line" }, h("span", { style: `color:${SEV[k].c};font-weight:500`, text: SEV[k].n }), h("span", { class: "muted", text: `${n}건 · ${p}%` })),
      h("div", { class: "bar" }, h("i", { style: `width:${p}%;background:${SEV[k].raw}` })));
  });
  return h("section", { class: "card" }, h("h2", { style: "margin:0", text: "Severity 비율" }), h("div", { class: "ov-sub", text: `최근 ${days}일 · ${total}건` }),
    h("div", { class: "donut-wrap" }, donut, h("div", { class: "sev-rows" }, rows)));
}

const md = (iso) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

function trendCard(s, days) {
  const maxTotal = Math.max(1, ...s.by_day.map((d) => d.total));
  const unit = Math.min(16, 110 / maxTotal);               // 목업은 사건 1건 = 16px — 많으면 150px 안에 맞춘다
  const every_ = Math.max(1, Math.ceil(s.by_day.length / 10));
  const cols = s.by_day.map((d, i) => { const counts = bucket(d.counts); return h("div", { class: "d", title: `${d.date} · ${d.total}건` },
    h("div", { class: "stack-col" }, SEV_ORDER.filter((k) => counts[k]).map((k) => h("div", { style: `height:${counts[k] * unit}px;background:${SEV[k].raw}`, title: `${SEV[k].n} ${counts[k]}건` }))),
    h("span", { text: i % every_ === 0 || i === s.by_day.length - 1 ? md(d.date) : "" })); });
  return h("section", { class: "card" }, h("h2", { style: "margin:0", text: "일별 발생 추이" }), h("div", { class: "ov-sub", text: `Severity별 누적 · 최근 ${days}일` }),
    h("div", { class: "days", role: "img", "aria-label": "일별 사건 수" }, cols));
}

function heatCard(s, days) {
  const hm = s.heatmap;
  const head = h("section", { class: "card", style: "margin-bottom:20px" }, h("h2", { style: "margin:0", text: "서비스 × 일자 히트맵" }),
    h("div", { class: "ov-sub", text: `최근 ${days}일 인시던트 수. 진할수록 많이 발생한 서비스예요.` }));
  if (!hm.services.length) { head.append(h("div", { class: "empty", text: "구간 안 사건 없음" })); return head; }
  const every_ = Math.max(1, Math.ceil(hm.days.length / 10));
  const last = hm.days.length - 1;
  const now = new Date(), today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;      // 오늘 = 브라우저 현지 날짜(구간이 오늘을 포함할 때만 테두리)
  const body = h("div", null,
    h("div", { class: "r hd" }, h("span"), h("div", { class: "cells" }, hm.days.map((d, i) => h("span", { text: i % every_ === 0 || i === last ? md(d) : "" })))),
    hm.services.map((svc, i) => h("div", { class: "r", "data-service": svc }, h("span", { class: "name", title: svc, text: svc }),
      h("div", { class: "cells" }, hm.days.map((d, j) => {
        const n = hm.counts[i][j];
        const bg = n ? `rgba(255,107,107,${Math.min(0.9, 0.18 + 0.3 * n).toFixed(2)})` : "#0F1318";
        return h("span", { class: `c${d === today ? " today" : ""}`, title: `${svc} · ${md(d)} · ${n}건`, style: `background:${bg};color:${n ? "#FFE3E3" : "#5E6B7B"}`, text: n || "" });
      })))));
  head.append(h("div", { class: "hm" }, body));
  return head;
}

function startLabel(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d) ? iso : d.toLocaleString("ko-KR", { hour12: false, month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function listTable(items) {
  const rows = [...items].sort((a, b) => String(b.starts_at || "").localeCompare(String(a.starts_at || "")));      // 시작이 최근인 것부터
  if (!rows.length) return h("div", { class: "empty", text: "조건에 맞는 사건이 없습니다" });
  return h("div", { class: "inc-scroll" }, h("div", null,
    h("div", { class: "inc-grid th" }, ["ID", "제목", "Severity", "상태", "에이전트 단계", "경과"].map((x) => h("span", { text: x }))),
    rows.map((r) => {
      const pg = stageProgress(r);
      return h("a", { class: "inc-grid row", href: `#/incidents/${encodeURIComponent(r.id)}`, "data-id": r.id, style: "color:inherit" },
        h("span", { class: "id", text: r.id }),
        h("span", { class: "t" }, h("b", { title: `${r.raw_alert || r.alert || ""}${r.raw_alert && r.alert && r.raw_alert !== r.alert ? ` (정규 이름 ${r.alert})` : ""}`, text: clip(r.summary || r.title || r.raw_alert || r.alert || "—", 120) }), h("span", { text: `${r.service || "—"} · 시작 ${startLabel(r.starts_at)}` })),
        sevChip(r.severity), statusChip(r),
        h("span", { class: "prog" }, h("span", { class: "bar" }, h("i", { style: `width:${pg.pct}%;background:${pg.done ? "#6B7788" : "var(--accent)"}` })), h("span", { class: "st", text: pg.label })),
        h("span", { class: "muted", text: fmt.elapsed(r.starts_at, r.closed_at) }));
    })));
}
