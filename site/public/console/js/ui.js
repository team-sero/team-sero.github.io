/* S.E.R.O 콘솔 — DOM 도우미(h)·서식(fmt)·칩·표 — 서버 문자열은 모두 textContent 로 넣는다. */
export const SEV_ORDER = ["critical", "high", "warning", "info", "unknown"];
export const STATUS_LABEL = {
  investigating: "조사 중", awaiting_approval: "승인 대기", executing: "실행 중", verifying: "복구 확인 중", watching: "해제 대기", escalated: "온콜 인계",
  closed: "종결", firing: "발화 중", resolved: "해제됨", open: "열림", stalled: "멈춤",
};

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style") el.setAttribute("style", v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) {      // 중첩 배열(표 행 안의 [dt, dd] 쌍 등)도 끝까지 펼친다
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export const fmt = {
  time(v) { if (!v) return "—"; const d = new Date(v); return isNaN(d) ? v : d.toLocaleString("ko-KR", { hour12: false }); },
  short(v) { if (!v) return "—"; const d = new Date(v); return isNaN(d) ? v : d.toLocaleTimeString("ko-KR", { hour12: false }); },
  dur(s) {
    if (s == null) return "—";
    s = Math.max(0, Math.round(s));
    if (s < 60) return `${s}초`;
    if (s < 3600) return `${Math.floor(s / 60)}분 ${s % 60}초`;
    const hrs = Math.floor(s / 3600); return hrs < 48 ? `${hrs}시간 ${Math.floor((s % 3600) / 60)}분` : `${Math.floor(hrs / 24)}일 ${hrs % 24}시간`;
  },
  elapsed(from, to) { if (!from) return "—"; const a = new Date(from), b = to ? new Date(to) : new Date(); return isNaN(a) ? "—" : fmt.dur((b - a) / 1000); },
  pct(x) { return x == null ? "—" : `${Math.round(x * 100)}%`; },
  json(v) { try { return JSON.stringify(v, null, 0); } catch { return String(v); } },
};

// 심각도 — 알럿 라벨(critical…)을 목업의 SEV1~4 로 보인다(라벨 → SEV 대응표는 팀 결정 대기, REVIEW_CHECKLIST W4a). 라벨이 없으면 '미분류'.
export const SEV = {
  critical: { n: "SEV1", c: "#FF8A8A", bg: "rgba(255,107,107,.16)", raw: "#FF6B6B" },
  high: { n: "SEV2", c: "#FFB26B", bg: "rgba(255,169,77,.16)", raw: "#FFA94D" },
  warning: { n: "SEV3", c: "#F5DC6B", bg: "rgba(245,213,71,.14)", raw: "#F5D547" },
  info: { n: "SEV4", c: "#8DBBFF", bg: "rgba(110,168,254,.16)", raw: "#6EA8FE" },
  unknown: { n: "미분류", c: "#C3CBD6", bg: "rgba(152,161,173,.16)", raw: "#98A1AD" },
};
export const sevKey = (s) => (SEV_ORDER.includes(s) ? s : "unknown");
export const sevInfo = (s) => SEV[sevKey(s)];
export const sevVar = (s) => `var(--sev-${SEV_ORDER.includes(s) ? s : "unknown"})`;
/** 심각도 근거(툴팁) — 적용된 규칙·평가 사유 + 근거 행(값을 못 읽은 것은 '근거 부족') + 이력. 목업엔 근거 표시가 없어 칩 모양은 그대로 두고 툴팁으로만 둔다. */
export function sevWhy(s, a) {
  if (!a) return s || "unknown";
  const hh = (v) => (v ? new Date(v).toLocaleTimeString("ko-KR", { hour12: false, hour: "2-digit", minute: "2-digit" }) : "");
  const lines = [a.reason || "", a.insufficient ? "근거 부족 — 알럿 라벨 값을 유지하고 있어요" : "", ...(a.evidence || []).map((x) => `${x.label} — ${x.note}`)];
  if ((a.history || []).length > 1) lines.push(`이력: ${a.history.map((x) => `${hh(x.at)} ${x.sev ? `SEV${x.sev}` : "미분류"}`).join(" → ")}`);
  return lines.filter(Boolean).join("\n") || s || "unknown";
}
export const sevChip = (s, a) => { const v = sevInfo(s); return h("span", { class: "pill2", id: a ? "sev-chip" : null, "data-source": a ? a.source || "" : null, style: `color:${v.c};background:${v.bg}`, title: sevWhy(s, a), text: v.n }); };

// 상태 칩 색 — 목업 ST 표
const ST_COLOR = { amber: ["#FFB26B", "rgba(255,169,77,.16)"], blue: ["#8DBBFF", "rgba(110,168,254,.16)"], teal: ["#7BE0C6", "rgba(91,200,175,.16)"],
  grey: ["#A9B4C3", "rgba(147,160,178,.16)"], red: ["#FF8A8A", "rgba(255,107,107,.16)"] };
const ST_TONE = { awaiting_approval: "amber", investigating: "blue", executing: "teal", verifying: "teal", watching: "teal", escalated: "amber", closed: "grey", stalled: "red",
  firing: "red", resolved: "grey", open: "blue" };
export function statusChip(row) {
  const s = row.workflow_status || row.progress || row.status;
  // 닫힌 사건: 조치가 통했거나 조치가 필요 없어 닫힌 것(remediated·no_action)만 '해결됨'. 사람 인계·예산 초과·중단·복구 미확인은 '종결'(빨강) — 해결된 것처럼 보이지 않게
  const closed = s === "closed";
  const good = closed && GOOD_CLOSURES.has(row.closure);
  const [c, bg] = ST_COLOR[closed ? (good || !row.closure ? "grey" : "red") : (ST_TONE[s] || "grey")];
  const rp = !closed && row.resolved_pending;      // 알럿 해제됨 · 원인 잔존 · 남은 유예(W12b)
  return h("span", { class: "pill2", style: `color:${c};background:${bg}`, "data-status": s || "", "data-resolved-pending": rp ? "1" : null, title: closed && row.closure ? `종결 사유: ${row.closure}` : null,
    text: good ? "해결됨" : rp ? `${STATUS_LABEL[s] || s} · 해제됨(원인 잔존) · 남은 ${fmt.dur(rp.remaining_s)}` : (STATUS_LABEL[s] || s || "—") });
}

// 에이전트 6단계(목업 STAGES) — 서버 stage 키(detect…verify, 끝나면 done)와 같은 순서
export const GOOD_CLOSURES = new Set(["remediated", "no_action"]);
export const STAGE_KEYS = ["detect", "investigate", "propose", "approve", "execute", "verify"];
export const STAGE_LABELS = ["탐지", "조사", "조치안 제안", "사용자 승인", "실행", "복구 확인"];
export function stageProgress(row) {
  const done = row.progress === "closed" || row.stage === "done" || row.workflow_status === "closed";
  const k = STAGE_KEYS.indexOf(row.stage);
  if (done) return { pct: 100, label: row.closure && !GOOD_CLOSURES.has(row.closure) ? "종료" : "완료", done: true };
  if (k < 0) return { pct: 0, label: row.stage || "—", done: false };          // 워크플로 없이 장부만 있는 사건
  return { pct: Math.round(((k + 0.5) / 6) * 100), label: `${k + 1}/6 ${STAGE_LABELS[k]}`, done: false };
}

export function errorBox(e) {
  return h("div", { class: "notice bad", role: "alert" },
    e.status === 401 ? "API 토큰이 필요합니다 — 오른쪽 위 '토큰' 에서 넣으세요." :
      e.status === 403 && e.detail.code === "LOCAL_ONLY" ? "이 서버는 토큰 없이 이 기계(127.0.0.1)에서만 받습니다." :
        `${e.message}${e.detail.code ? ` (${e.detail.code})` : ""}`);
}

export const pct = fmt.pct;
export const pre = (text) => h("pre", { class: "cmd", style: "max-height:420px;overflow:auto;white-space:pre-wrap", text });
export function table(cols, rows, opts = {}) {
  if (!rows.length) return h("div", { class: "empty", text: opts.empty || "항목 없음" });
  return h("div", { class: "scroll-x" }, h("table", { class: `list ${opts.cls || ""}` },
    h("thead", null, h("tr", null, cols.map((c) => h("th", { text: c })))),
    h("tbody", null, rows)));
}
export const link = (href, text, cls) => h("a", { href, class: cls || "", text });
export const pageHead = (title, sub, ...right) => h("div", { class: "detail-head" }, h("div", null, title ? h("h1", { text: title }) : null, sub ? h("div", { class: "meta", text: sub }) : null), ...right);
