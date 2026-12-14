/* S.E.R.O 콘솔 — 에이전트 변경 관리(W8b). 목업: 설명 → 탭(변경 영향도 리뷰·품질 스코어보드·자율 수준). 개선 계보 탭은 변경 상세의 '근거 사건 → 효과'로 합쳤다. 카나리는 과거 사건 재시험으로 대신한다. */
import { api } from "./api.js";
import { nameOrAsk } from "./card.js";
import { app, every, gen } from "./runtime.js";
import { errorBox, fmt, h } from "./ui.js";

const TABS = [["changes", "변경 영향도 리뷰"], ["quality", "품질 스코어보드"], ["autonomy", "자율 수준"]];
const ST_TONE = { "검토 대기": ["#FFB26B", "rgba(255,169,77,.16)"], "승인됨": ["#8DBBFF", "rgba(110,168,254,.16)"], "반영됨": ["#7BE0C6", "rgba(91,200,175,.16)"], "반려됨": ["#FF8A8A", "rgba(255,107,107,.16)"] };
const CLS = { improved: "#7BE0C6", same: "#93A0B2", regressed: "#FF8A8A", unknown: "#FFB26B" };
const VERDICT = { pass: "통과", fail: "실패", unknown: "확인 불가" };
const LV_COLOR = { manual: "#93A0B2", propose: "#8DBBFF", conditional: "#7BE0C6", mixed: "#FFB26B" };
const KIND_MARK = { improved: "개선", same: "같음", regressed: "퇴보", unknown: "확인 불가" };
let note = { text: "", bad: false };

const pct = (v) => (v == null ? "—" : `${Math.round(v * 100)}%`);
const pp = (d) => (d == null ? "—" : `${d < 0 ? "−" : "+"}${Math.abs(Math.round(d * 100))}%p`);
const val = (m) => (m.value == null ? "—" : m.kind === "seconds" ? fmt.dur(m.value) : pct(m.value));
const chip = (text, [c, bg]) => h("span", { class: "pill2", style: `color:${c};background:${bg}`, text });
const msg = () => (note.text ? h("div", { class: `notice ${note.bad ? "bad" : "ok"}`, id: "ag-note", text: note.text }) : null);

function nav(change) {
  const p = new URLSearchParams(location.hash.split("?")[1] || "");
  for (const [k, v] of Object.entries(change)) v ? p.set(k, v) : p.delete(k);
  note = { text: "", bad: false };
  location.hash = `#/agent?${p}`;
}

// ---------------------------------------------------------------- 변경 영향도 리뷰
function metricCell(label, a, b, tone) {
  return h("div", { class: "ag-cell" }, h("div", { class: "muted small", text: label }), h("div", null, h("span", { class: "muted", text: a }), " → ", h("b", { style: `color:${tone || "inherit"}`, text: b })));
}

function retestBlock(rt, pid, act) {
  const box = h("section", { class: "card", id: "rt-box" });
  const r = rt.result, job = rt.job;
  box.append(h("h3", { class: "ag-h", text: `과거 사건 재시험 · 기존 vs 변경${r ? ` (${r.cases.length}건)` : ""}` }));
  if (!rt.supported) { box.append(h("div", { class: "muted small", id: "rt-unsupported", text: rt.reason })); return box; }
  const running = job && job.state === "running";
  const btn = h("button", { class: "primary", "data-act": "retest", disabled: running || rt.busy, title: rt.busy && !running ? "다른 재시험이 돌고 있어요" : "과거 사건 기록에 기존 스킬과 변경 스킬을 돌려 비교해요(실제 LLM·도구·클러스터는 쓰지 않아요)", onclick: () => act("retest"), text: running ? "재시험 중…" : r ? "다시 재시험" : "재시험 실행" });
  box.append(h("div", { class: "rt-row", style: "margin-top:0" }, btn, h("span", { class: "muted small", text: job && job.state === "error" ? `실패: ${job.error}` : running ? "백그라운드에서 돌고 있어요 — 한 번에 하나씩 돌려요" : r ? `${fmt.time(r.at)} · ${r.by} · ${r.base_version} → ${r.candidate_version}` : "아직 재시험하지 않았어요" })));
  if (!r) return box;
  const m = r.metrics;
  const c = r.counts;
  box.append(h("div", { class: "ag-grid", id: "rt-result" },
    metricCell("통과율", pct(m.pass_rate.base), pct(m.pass_rate.candidate), m.pass_rate.candidate != null && m.pass_rate.base != null ? (m.pass_rate.candidate > m.pass_rate.base ? CLS.improved : m.pass_rate.candidate < m.pass_rate.base ? CLS.regressed : CLS.same) : null),
    metricCell("도구 호출/사건", m.tool_calls.base ?? "—", m.tool_calls.candidate ?? "—"), metricCell("단계/사건", m.steps.base ?? "—", m.steps.candidate ?? "—"),
    metricCell("개선·같음·퇴보", "", `${c.improved}·${c.same}·${c.regressed}${c.unknown ? ` (확인 불가 ${c.unknown})` : ""}`, c.regressed ? CLS.regressed : null)));
  box.append(h("div", { class: "ag-table" }, r.cases.map((x) => h("div", { class: "ag-row", "data-class": x.classification },
    h("span", { class: "mono small", text: x.incident_id }), h("span", { class: "muted", text: VERDICT[x.base.verdict] }), h("span", { text: VERDICT[x.candidate.verdict] }),
    h("b", { style: `color:${CLS[x.classification]}`, text: KIND_MARK[x.classification] }), h("span", { class: "muted small", text: x.note || (x.expected.length ? `기대 조치 ${x.expected.join(", ")}` : "") })))));
  if (c.regressed) box.append(h("div", { class: "ag-warn", text: `퇴보 ${c.regressed}건 — 승인하기 전에 위 사건을 확인해 주세요.` }));
  box.append(h("div", { class: "muted small", text: r.note }));
  return box;
}

// W13c — 검토 결정(승인·수정 요청·반려). 결정은 기록만 하고 병합·적용은 하지 않는다. 반려·수정 요청은 이유가 있어야 한다
function decisionBlock(c, act) {
  const box = h("section", { class: "card", id: "ag-decide" }, h("h3", { class: "ag-h", text: "검토 결정" }));
  if (!c.decidable) { box.append(h("div", { class: "muted small", id: "ag-decided", text: `이미 '${c.status_label}' 상태예요 — 결정 기록은 아래 '검토 기록'에 있어요.` })); return box; }
  const reason = h("input", { id: "ag-reason", maxlength: 200, placeholder: "이유 (반려·수정 요청은 꼭 적어 주세요)", style: "flex:1;min-width:0" });
  const send = (decision) => act("decide", { decision, reason: reason.value.trim() });
  box.append(h("div", { class: "rt-row", style: "margin-top:0;gap:6px;flex-wrap:wrap" }, reason,
    h("button", { class: "primary", "data-decision": "approve", onclick: () => send("approve"), text: "승인" }),
    h("button", { class: "ghost", "data-decision": "request_changes", onclick: () => send("request_changes"), text: "수정 요청" }),
    h("button", { class: "ghost", "data-decision": "reject", onclick: () => send("reject"), text: "반려" })),
    h("div", { class: "muted small", text: "승인은 '이 변경을 받아들인다'는 기록이에요. 스킬·런북·플레이북의 실제 반영(병합)은 따로 해요." }));
  return box;
}

function bodyBlock(c) {
  if (!c.body && !(c.file_contents || []).length) return null;
  return h("section", { class: "card", id: "ag-body" }, h("h3", { class: "ag-h", text: "PR 본문·제안 파일" }),
    c.body ? h("details", { open: true }, h("summary", { class: "small muted", text: "PR 본문" }), h("pre", { class: "ag-pre", id: "ag-body-text", text: c.body })) : null,
    ...(c.file_contents || []).map((f) => h("details", { "data-file": f.path }, h("summary", { class: "small mono", text: `${f.path}${f.truncated ? " (앞부분만)" : ""}` }), h("pre", { class: "ag-pre", text: f.text }))));
}

function historyBlock(c) {
  const rows = c.history || [];
  return h("section", { class: "card", id: "ag-history" }, h("h3", { class: "ag-h", text: "검토 기록" }),
    rows.length ? rows.map((r) => h("div", { class: "small", "data-kind": r.kind }, h("span", { class: "muted", text: `${r.at ? fmt.time(r.at) : "—"} · ` }), h("b", { text: r.label }), r.by ? ` · ${r.by}` : "", r.reason ? h("span", { class: "muted", text: ` — ${r.reason}` }) : null))
      : h("div", { class: "muted small", text: "아직 기록이 없어요" }));
}

function effectBlock(d) {
  const e = d.effect;
  const box = h("section", { class: "card", id: "ag-effect" }, h("h3", { class: "ag-h", text: "근거 사건 → 효과" }),
    h("div", { class: "small" }, "근거 사건 ", d.evidence_incidents.length ? d.evidence_incidents.map((i, k) => [k ? ", " : "", h("a", { href: `#/incidents/${encodeURIComponent(i)}`, class: "mono", text: i })]) : h("span", { class: "muted", text: "기록 없음" })));
  if (e.state !== "measured") { box.append(h("div", { class: "muted small", style: "margin-top:6px", "data-effect": e.state, text: e.note })); return box; }
  box.append(h("div", { class: "muted small", style: "margin-top:6px", text: `병합 ${fmt.time(e.merged_at)} 전후 ${e.window_days}일(병합 뒤 ${e.after_days}일 경과) · 사건 ${e.incidents.before}건 → ${e.incidents.after}건` }),
    h("div", { class: "ag-grid", "data-effect": "measured" }, e.metrics.map((m) => metricCell(`${m.label} (표본 ${m.before.n}→${m.after.n})`, val({ ...m.before, kind: m.kind }), val({ ...m.after, kind: m.kind }), m.delta == null ? null : CLS[(m.key === "recovery" ? m.delta > 0 : m.delta < 0) ? "improved" : m.delta === 0 ? "same" : "regressed"]))),
    h("div", { class: "muted small", text: e.note }));
  return box;
}

function detailView(d, act) {
  const c = d.change;
  const tone = ST_TONE[c.status_label] || ["#A9B4C3", "rgba(147,160,178,.16)"];
  return h("div", { class: "stack", id: "ag-detail" },
    h("section", { class: "card" }, h("div", { class: "rt-meta", style: "display:flex;flex-wrap:wrap;gap:8px;align-items:center" }, h("span", { class: "ag-title", text: `${c.id} · ${c.title}` }), chip(c.status_label, tone)),
      h("div", { class: "muted small", text: `${c.category_label} · ${c.created_by || "—"} · ${fmt.time(c.created_at)}${c.incident_id ? ` · 출처 사건 ${c.incident_id}` : ""}` }),
      h("div", { class: "small", style: "margin-top:6px", text: c.summary || "" }),
      h("div", { class: "rt-diffbox" }, c.change_table.length ? c.change_table.flatMap((t) => [h("div", { class: "rt-diff", text: `  ${t.location || t.kind}${t.op ? ` (${t.op})` : ""}` }), h("div", { class: "rt-diff add", text: `+ ${t.change}` })]) : h("div", { class: "rt-diff", text: "  변경표 0건" })),
      c.risks.length ? h("ul", { class: "rt-list small muted" }, c.risks.map((x) => h("li", { text: x }))) : null,
      h("div", { class: "muted small", id: "ag-where", text: "S.E.R.O 가 로컬 저장소에 만든 PR 초안이에요 — GitHub 에 올린 PR 이 아니에요. 승인해도 병합·적용은 하지 않고 검토 결정만 기록해요." })),
    decisionBlock(c, act), bodyBlock(c), historyBlock(c),
    h("section", { class: "card" }, h("h3", { class: "ag-h", text: "영향 범위" }),
      h("div", { class: "ag-chips small" }, h("span", { class: "muted", text: "스킬" }), d.impact.skills.length ? d.impact.skills.map((s) => h("span", { class: "ag-chip mono", text: s })) : h("span", { class: "muted", text: "특정 스킬 없음" }),
        h("span", { class: "muted", style: "margin-left:8px", text: "종류" }), h("span", { class: "ag-chip", text: d.impact.kind_label })),
      c.files.length ? h("div", { class: "ag-chips small", style: "margin-top:6px" }, h("span", { class: "muted", text: "파일" }), c.files.map((f) => h("span", { class: "ag-chip mono", text: f }))) : null,
      h("div", { class: "muted small", style: "margin-top:6px", text: d.impact.runs_30d == null ? "적용 빈도 — 스킬이 없는 변경이라 세지 않아요" : `적용 빈도 최근 30일 ${d.impact.runs_30d}건` })),
    effectBlock(d), retestBlock(d.retest, c.id, act), msg());
}

async function renderChanges(params, g, host) {
  const cat = ["skill", "prompt", "policy", "tool"].includes(params.get("cat")) ? params.get("cat") : "";
  const list = await api(`/agent/changes?limit=100${cat ? `&category=${cat}` : ""}`);
  if (g !== gen) return;
  const waiting = list.items.filter((x) => x.status_label === "검토 대기").length;
  const tabBadge = document.querySelector('[data-tab="changes"]');
  if (tabBadge) tabBadge.textContent = `${TABS[0][1]}${waiting ? ` · ${waiting}` : ""}`;
  const sel = list.items.some((x) => x.id === params.get("pr")) ? params.get("pr") : (list.items[0] || {}).id;
  const left = h("div", { class: "ag-list" },
    h("div", { class: "chips", role: "group", "aria-label": "변경 종류" }, [["", `전체 ${Object.values(list.counts).reduce((a, b) => a + b, 0)}`], ...list.categories.map((k) => [k.key, `${k.label} ${list.counts[k.key]}`])].map(([k, label]) =>
      h("button", { type: "button", "data-cat": k, "aria-pressed": String(k === cat), onclick: () => nav({ cat: k, pr: "" }), text: label }))),
    list.items.length ? list.items.map((x) => h("button", { class: "ag-item", "data-pr": x.id, "aria-pressed": String(x.id === sel), onclick: () => nav({ pr: x.id }) },
      h("span", { class: "ag-item-h" }, h("span", { class: "mono muted small", text: x.id }), h("span", { class: "ag-kind", text: x.category_label }), chip(x.status_label, ST_TONE[x.status_label] || ["#A9B4C3", "rgba(147,160,178,.16)"])), h("span", { class: "ag-item-t", text: x.title })))
      : h("div", { class: "empty", id: "ag-empty", text: "변경 제안이 아직 없어요 — 스킬 개선·플레이북 변경·구성 복구가 PR 초안으로 올라오면 여기에 모여요" }));
  const right = h("div", { class: "ag-main" });
  host.replaceChildren(h("div", { class: "ag-split", id: "ag-changes" }, left, right));
  if (!sel) return;
  let d = null, seq = 0;
  const draw = () => { right.replaceChildren(detailView(d, act)); };
  const load = async () => { const mine = ++seq; try { const x = await api(`/agent/changes/${encodeURIComponent(sel)}`); if (g === gen && mine === seq) { d = x; draw(); } } catch (e) { if (g === gen) right.replaceChildren(errorBox(e)); } };
  const act = async (what, arg) => {
    if (what !== "retest" && what !== "decide") return;
    const by = await nameOrAsk();
    if (!by) { note = { text: "이름을 입력해야 해요(머리 오른쪽 이름 칸)", bad: true }; draw(); return; }
    if (what === "decide") {
      try { const r = await api(`/agent/changes/${encodeURIComponent(sel)}/decision`, { method: "POST", body: { ...arg, by } }); note = { text: `${r.status_label}으로 기록했어요`, bad: false }; }
      catch (e) { note = { text: (e.detail && e.detail.message) || e.message, bad: true }; }
      await renderChanges(new URLSearchParams(location.hash.split("?")[1] || ""), g, host);      // 목록의 상태 칩·개수도 바뀐다
      return;
    }
    try { await api(`/agent/changes/${encodeURIComponent(sel)}/retest`, { method: "POST", body: { by } }); note = { text: "재시험을 시작했어요", bad: false }; }
    catch (e) { note = { text: e.detail && e.detail.code === "RETEST_BUSY" ? "다른 재시험이 돌고 있어요 — 끝난 뒤 다시 눌러 주세요" : e.message, bad: true }; }
    await load();
  };
  await load();
  every(g, 2000, async () => { if (d && d.retest.job && d.retest.job.state === "running" && !document.hidden) { await load(); if (d.retest.job && d.retest.job.state !== "running") note = { text: d.retest.job.state === "done" ? "재시험이 끝났어요" : `재시험 실패: ${d.retest.job.error}`, bad: d.retest.job.state !== "done" }; draw(); } });
}

// ---------------------------------------------------------------- 품질 스코어보드
async function renderQuality(params, g, host) {
  const days = [7, 14, 30].includes(Number(params.get("days"))) ? Number(params.get("days")) : 7;
  const q = await api(`/quality?days=${days}`);
  if (g !== gen) return;
  const tone = (m) => (m.delta == null ? "#93A0B2" : (m.key === "recovery" || m.key === "cause" ? m.delta > 0 : m.delta < 0) ? "#7BE0C6" : m.delta === 0 ? "#93A0B2" : "#FF8A8A");
  const dtext = (m) => (m.delta == null ? "—" : m.kind === "seconds" ? `${m.delta < 0 ? "−" : "+"}${fmt.dur(Math.abs(m.delta))}` : pp(m.delta));
  host.replaceChildren(h("div", { class: "ag-split q", id: "ag-quality" },
    h("section", { class: "card", style: "flex:1 1 300px" },
      h("div", { class: "chips", role: "group", "aria-label": "기간" }, [7, 14, 30].map((d) => h("button", { type: "button", "data-days": d, "aria-pressed": String(d === days), onclick: () => nav({ days: d }), text: `최근 ${d}일` })), h("span", { class: "muted small", style: "margin-left:8px", text: `사건 ${q.incidents}건 · ${fmt.time(q.from)} ~ ${fmt.time(q.until)}` })),
      h("div", { class: "ag-grid k" }, q.metrics.map((m) => h("div", { "data-metric": m.key, "data-sufficient": String(m.sufficient) }, h("div", { class: "muted small", text: m.label }), h("div", { class: "ag-num", text: val(m) }),
        h("div", { class: "small", style: `color:${tone(m)}` }, `직전 기간 대비 ${dtext(m)}`), h("div", { class: "muted small", text: m.sufficient ? `표본 ${m.n}건` : `표본 ${m.n}건 — ${q.min_samples}건 미만이라 값을 보이지 않아요` })))),
      h("div", { class: "muted small", text: q.notes.cause })),
    h("section", { class: "card", style: "flex:1 1 300px" }, h("h3", { class: "ag-h", text: "기간별 복구 성공률" }),
      h("div", { class: "ag-bars", id: "ag-trend" }, q.trend.map((t) => h("div", { class: "ag-bar", title: `표본 ${t.n}건` }, h("span", { class: "mono small", text: t.value == null ? "—" : pct(t.value) }),
        h("i", { style: `height:${t.value == null ? 2 : Math.max(2, Math.round(t.value * 100))}px;opacity:${t.value == null ? ".3" : "1"}` }), h("span", { class: "muted small", text: `${new Date(t.from).toLocaleDateString("ko-KR", { month: "numeric", day: "numeric" })}` }), h("span", { class: "muted small", text: `n=${t.n}` })))),
      h("div", { class: "muted small", text: `구간을 같은 길이로 4등분했어요. ${q.notes.sample}` }))));
}

// ---------------------------------------------------------------- 자율 수준
async function renderAutonomy(params, g, host) {
  const o = await api("/agent/autonomy");
  if (g !== gen) return;
  const act = async (a, what, extra = {}) => {
    const by = await nameOrAsk();
    if (!by) { note = { text: "이름을 입력해야 해요(머리 오른쪽 이름 칸)", bad: true }; await renderAutonomy(params, g, host); return; }
    const text = { promote: "승급을 요청했어요 — 다른 사람이 승인해야 반영돼요", approve: "승급을 승인했어요", reject: "승급 요청을 반려했어요", demote: "강등했어요 — 바로 반영돼요" }[what];
    const post = { promote: (b) => api(`/agent/autonomy/${encodeURIComponent(a)}/promote`, b), approve: (b) => api(`/agent/autonomy/${encodeURIComponent(a)}/approve`, b),
      reject: (b) => api(`/agent/autonomy/${encodeURIComponent(a)}/reject`, b), demote: (b) => api(`/agent/autonomy/${encodeURIComponent(a)}/demote`, b) };
    try { await post[what]({ method: "POST", body: { by, ...extra } }); note = { text, bad: false }; }
    catch (e) { note = { text: e.detail && e.detail.code === "SELF_APPROVAL" ? "요청한 사람은 승인할 수 없어요 — 다른 사람이 승인해 주세요" : e.message, bad: true }; }
    if (g === gen) await renderAutonomy(params, g, host);
  };
  const row = (r) => {
    const ev = r.evidence;
    const days = o.criteria.window_days;
    const btns = [];
    if (r.pending) {
      btns.push(h("span", { class: "small", style: "color:#FFB26B", text: `승급 요청 중(${r.pending.by}, ${fmt.time(r.pending.at)}) · ` }),
        h("button", { class: "primary mini", "data-act": "approve", onclick: () => act(r.action, "approve"), text: "승급 승인" }), h("button", { class: "mini", "data-act": "reject", onclick: () => act(r.action, "reject"), text: "반려" }));
    } else if (r.can_request) {
      btns.push(h("span", { class: "small", style: "color:#7BE0C6", text: `승급 기준 충족 · ${r.next_label} ` }), h("button", { class: "primary mini", "data-act": "promote", onclick: () => act(r.action, "promote"), text: "승급 요청" }));
    }
    if (r.can_demote) btns.push(h("button", { class: "mini", "data-act": "demote", onclick: () => act(r.action, "demote"), text: "강등" }));
    return h("div", { class: "ag-act", "data-action": r.action, "data-level": r.level },
      h("div", { class: "ag-act-h" }, h("span", { class: "mono", text: r.action }), h("span", { class: "muted small", text: r.description }), h("span", { class: "ag-lv", style: `color:${LV_COLOR[r.level]}`, text: r.level_label })),
      h("div", { class: "muted small", text: `최근 ${days}일 · 제안 ${ev.proposed}건 · 실행 ${ev.executed}건 · 복구 성공 ${ev.succeeded}/${ev.executed} · 사람 수정 ${ev.modified}건 · 반려 ${ev.rejected}건` }),
      r.unsupported ? h("div", { class: "small", style: "color:#8794A6", text: `승급 불가 · ${r.unsupported_note}` }) : r.blockers.length && !r.pending ? r.blockers.map((b) => h("div", { class: "small", style: "color:#8794A6", "data-blocker": b.code, text: `승급 보류 · ${b.note}` })) : null,
      btns.length ? h("div", { class: "ag-btns" }, btns) : null,
      r.history.length ? h("details", { class: "rt-hist" }, h("summary", { class: "muted small", text: `기록 ${r.history.length}건` }),
        h("ul", { class: "rt-list" }, r.history.map((x) => h("li", { class: "small", "data-kind": x.kind, text: `${fmt.time(x.at)} · ${x.by} · ${{ request: "승급 요청", approve: "승급 승인", reject: "요청 반려", demote: "강등" }[x.kind] || x.kind} ${x.from}→${x.to}${x.evidence && x.evidence.executed != null ? ` · 근거 실행 ${x.evidence.executed}건·성공 ${x.evidence.succeeded}건·수정 ${x.evidence.modified}건` : ""}${x.reason ? ` — ${x.reason}` : ""}` })))) : null);
  };
  host.replaceChildren(h("section", { class: "card", id: "ag-autonomy" }, h("h3", { class: "ag-h", text: "영역별 자율 수준" }),
    h("div", { class: "muted small", style: "margin:2px 0 8px", text: `${o.note} 승급은 요청한 사람이 아닌 다른 사람이 승인하고, 강등은 바로 돼요. 기준: 최근 ${o.criteria.window_days}일 실행 ${o.criteria.min_samples}건 이상 · 복구 성공 ${pct(o.criteria.min_success)} 이상 · 사람 수정률 ${pct(o.criteria.max_modify_rate)} 이하.` }),
    o.areas.map((a) => h("div", { class: "ag-area", "data-area": a.id }, h("div", { class: "ag-area-h" }, h("b", { text: a.label }), h("span", { class: "ag-lv", style: `color:${LV_COLOR[a.level]}`, text: a.level_label })), a.actions.map(row))),
    h("div", { class: "ag-guard", id: "ag-guard" }, h("b", { class: "small", text: "필수 가드레일 " }), o.guardrails.required.map((x) => h("span", { class: "ag-chip mono", text: x })), h("div", { class: "muted small", text: o.guardrails.note })),
    msg()));
}

export async function renderAgent(params, g) {
  const tab = TABS.some((t) => t[0] === params.get("tab")) ? params.get("tab") : "changes";
  const host = h("div", { class: "stack" });
  app.replaceChildren(h("div", { class: "stack" },
    h("section", { class: "card" }, h("div", { class: "muted small", style: "margin-bottom:8px", text: "에이전트의 프롬프트·스킬·정책·도구 연결 변경을 사람이 검토하고 통제하는 곳이에요." }),
      h("div", { class: "tabs pills", role: "tablist" }, TABS.map(([k, label]) => h("button", { role: "tab", "data-tab": k, "aria-selected": String(tab === k), onclick: () => nav({ tab: k === "changes" ? "" : k }), text: label })))), host));
  const body = { changes: renderChanges, quality: renderQuality, autonomy: renderAutonomy }[tab];
  try { await body(params, g, host); } catch (e) { if (g === gen) host.replaceChildren(errorBox(e)); }
}
