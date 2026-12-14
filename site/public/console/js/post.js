/* S.E.R.O 콘솔 — 회고·후속 조치(W8a). 목업: 종료 사건 칩 → 제목·메타 → 탭(회고 문서·재발 방지 PR). 회고는 초안 → 검토 요청 → 게시, 작성자 본인은 게시하지 못한다(승인 규칙과 같다). */
import { api } from "./api.js";
import { nameOrAsk } from "./card.js";
import { app, every, gen } from "./runtime.js";
import { errorBox, fmt, h } from "./ui.js";

const TABS = [["retro", "회고 문서"], ["pr", "재발 방지 PR"]];
const STATE = { none: "회고 없음", draft: "초안", in_review: "검토 중", published: "게시됨" };
const SRC = { llm: "LLM 문장 — 검토 필요", human: "직접 작성" };
let note = { text: "", bad: false };
let editing = false;

export const mttr = (r) => (r.duration_s == null ? "—" : fmt.dur(r.duration_s));

/** 사건 칩 줄 — 많으면 앞 10개만 칩, 나머지는 선택 상자. */
export function incidentChips(items, cur, go, key = "id") {
  const head = items.slice(0, 10);
  const chips = h("div", { class: "chips", role: "group", "aria-label": "사건 선택" }, head.map((r) => h("button", { type: "button", "data-inc": r[key], "aria-pressed": String(r[key] === cur),
    onclick: () => go(r[key]), title: r.title || "", text: r[key] })));
  if (items.length > head.length) {
    const sel = h("select", { "aria-label": "다른 사건", onchange: (e) => e.target.value && go(e.target.value) }, h("option", { value: "", text: `다른 사건 ${items.length - head.length}건…` }),
      items.slice(head.length).map((r) => h("option", { value: r[key], text: `${r[key]} · ${r.title || ""}` })));
    chips.append(sel);
  }
  return chips;
}

const hhmm = (v) => (v ? new Date(v).toLocaleTimeString("ko-KR", { hour12: false, hour: "2-digit", minute: "2-digit" }) : "");
const evChip = (ids) => (ids && ids.length ? h("span", { class: "rt-ev mono", title: ids.join("\n"), text: `근거 ${ids.length}건` }) : null);

function listBlock(title, rows, key) {
  return h("div", { class: "rt-sec", "data-key": key }, h("div", { class: "rt-h", text: title }),
    rows.length ? h("ul", { class: "rt-list" }, rows.map((x) => h("li", null, x.text, " ", SRC[x.source] ? h("span", { class: "rt-tag", text: SRC[x.source] }) : null, " ", evChip(x.evidence))))
      : h("div", { class: "rt-body muted", text: key === "good" ? "기록에서 뽑을 수 있는 잘한 점이 없어요" : key === "bad" ? "기록에서 뽑을 수 있는 아쉬운 점이 없어요" : "후속 조치가 없어요" }));
}

function section(doc, key, title) {
  const s = doc.sections.find((x) => x.key === key);
  if (!s) return null;
  if (key === "timeline") {
    return h("div", { class: "rt-sec", "data-key": key }, h("div", { class: "rt-h", text: title }),
      h("div", { class: "rt-body" }, (s.items || []).slice(0, 40).map((it, i) => [i ? " · " : "", h("span", { text: `${hhmm(it.at)} ${it.label}`, title: it.at })]),
        (s.items || []).length > 40 ? h("span", { class: "muted", text: ` … 외 ${s.items.length - 40}건` }) : null));
  }
  const extra = [s.inferred && s.inferred.length ? `추정 원인: ${s.inferred.join(", ")}` : "", s.refuted && s.refuted.length ? `반증된 후보: ${s.refuted.join(", ")}` : ""].filter(Boolean);
  return h("div", { class: "rt-sec", "data-key": key }, h("div", { class: "rt-h", text: title }), h("div", { class: "rt-body", text: s.text || "" }),
    extra.map((t) => h("div", { class: "rt-body muted small", text: t })));
}

function editor(doc, save, cancel) {
  const ta = (k, label) => [h("label", { class: "rt-h", for: `rt-${k}`, text: label }),
    h("textarea", { id: `rt-${k}`, rows: 5, maxlength: 2400, spellcheck: "false", "data-key": k }, doc[k].map((x) => x.text).join("\n"))];
  const lines = (k) => document.getElementById(`rt-${k}`).value.split("\n").map((x) => x.trim()).filter(Boolean);
  return h("div", { class: "rt-edit", id: "rt-edit" }, ta("good", "잘한 점(한 줄에 하나)"), ta("bad", "아쉬운 점(한 줄에 하나)"), ta("actions", "액션 아이템(한 줄에 하나)"),
    h("div", { class: "rt-row" }, h("button", { class: "primary", "data-act": "save-edit", onclick: () => save({ good: lines("good"), bad: lines("bad"), actions: lines("actions") }), text: "저장" }),
      h("button", { "data-act": "cancel-edit", onclick: cancel, text: "취소" }),
      h("span", { class: "muted small", text: "고친 사람이 작성자가 돼요 — 작성자는 이 회고를 게시할 수 없어요." })));
}

function retroTab(r, act) {
  const doc = r.doc, st = r.saved ? doc.status : "none";
  const llm = r.llm_available;
  const buttons = [];
  if (!r.saved) {
    if (r.incident.closed) {
      buttons.push(h("button", { class: "primary", "data-act": "draft", onclick: () => act("draft", { llm: false }), text: "초안 저장" }));
      buttons.push(h("button", { "data-act": "draft-llm", disabled: !llm, title: llm ? "LLM 이 잘한 점·아쉬운 점·후속 조치를 다듬어요(기록에 있는 사실만, 근거 인용 필수)" : "LLM 공급자가 설정되지 않았어요(llm.provider)", onclick: () => act("draft", { llm: true }), text: "LLM 으로 다듬어 저장" }));
    }
  } else if (st === "draft") {
    buttons.push(h("button", { "data-act": "edit", onclick: () => { editing = true; act("redraw"); }, text: "고치기" }));
    buttons.push(h("button", { "data-act": "draft-llm", disabled: !llm, title: llm ? "저장된 초안을 LLM 이 다시 써요(직접 고친 내용은 사라져요)" : "LLM 공급자가 설정되지 않았어요(llm.provider)", onclick: () => act("draft", { llm: true, replace: true, rev: doc.rev }), text: "LLM 으로 다시 쓰기" }));
    buttons.push(h("button", { class: "primary", "data-act": "request-review", onclick: () => act("status", { to: "in_review" }), text: "검토 요청" }));
  } else if (st === "in_review") {
    buttons.push(h("button", { class: "primary", "data-act": "publish", onclick: () => act("status", { to: "published" }), text: "검토 후 게시" }));
    buttons.push(h("button", { "data-act": "revert", onclick: () => act("status", { to: "draft" }), text: "초안으로 되돌리기" }));
  }
  const stateLine = !r.saved ? h("div", { class: "muted small", text: r.incident.closed ? "아직 저장하지 않은 미리보기예요 — 사건 기록으로 바로 만들었어요. 저장하면 초안이 돼요." : "아직 종료되지 않은 사건이라 미리보기만 볼 수 있어요." })
    : st === "draft" ? h("div", { class: "muted small", text: "초안 상태예요. 검토 요청 뒤 다른 사람이 검토해 게시해요." })
    : st === "in_review" ? h("div", { class: "muted small", text: `검토를 기다려요. 작성자(${doc.authors.length ? doc.authors.join(", ") : "시스템 초안"})가 아닌 사람이 게시할 수 있어요.` })
    : h("div", { class: "rt-ok" }, `게시했어요(${doc.published_by}). 지식 저장소 postmortems/ 에 남았어요. 액션 아이템은 재발 방지 PR 탭과 이어져요. `, h("button", { class: "link", "data-act": "unpublish", onclick: () => act("status", { to: "draft" }), text: "되돌리기" }));
  return h("section", { class: "card rt", id: "retro-doc", "data-status": st }, h("div", { class: "muted small", text: "사건 기록(이벤트·진단·조치 승인 기록)에서 작성했어요." + (doc.generated_by === "llm" ? ` 문장은 LLM(${doc.llm.model})이 다듬었고, 근거 인용이 있는 줄만 남겼어요.` : "") }),
    section(doc, "summary", "요약"), section(doc, "timeline", "타임라인"), section(doc, "root_cause", "근본 원인"), section(doc, "impact", "영향"), section(doc, "response", "대응"),
    editing && st === "draft" ? editor(doc, (v) => act("edit", v), () => { editing = false; act("redraw"); }) : [listBlock("잘한 점", doc.good, "good"), listBlock("아쉬운 점", doc.bad, "bad"), listBlock("액션 아이템", doc.actions, "actions")],
    note.text ? h("div", { class: `notice ${note.bad ? "bad" : "ok"}`, id: "rt-note", text: note.text }) : null,
    h("div", { class: "rt-row" }, buttons, stateLine),
    r.saved ? h("details", { class: "rt-hist" }, h("summary", { class: "muted small", text: `이력 ${doc.history.length}건 · 리비전 ${doc.rev}` }),
      h("ul", { class: "rt-list" }, doc.history.slice().reverse().map((x) => h("li", { class: "small", text: `${fmt.time(x.at)} · ${x.by} · ${x.action}${x.note ? ` — ${x.note}` : ""}` })))) : null);
}

const diffLine = (t, c) => h("div", { class: `rt-diff ${c}`, text: t });

function prTab(r, act) {
  const closed = r.incident.closed;
  const published = r.saved && r.doc.status === "published";
  const why = !closed ? "종료되지 않은 사건이에요" : !published ? "회고를 게시한 뒤에 만들 수 있어요 — PR 은 게시된 회고의 액션 아이템을 담아요" : "";
  const make = h("button", { class: "primary", "data-act": "make-pr", disabled: !closed || !published, title: why, onclick: () => act("pr"), text: r.prs.length ? "PR 초안 다시 확인" : "재발 방지 PR 초안 만들기" });
  const cards = r.prs.map((p) => {
    const ok = p.checks.filter((c) => c.status === "ok").length;
    return h("section", { class: "card rt-pr", "data-pr": p.id },
      h("div", { class: "rt-meta" }, h("span", { class: "mono muted", text: p.branch || p.id }), h("span", { class: ok === p.checks.length ? "rt-ok" : "rt-warn", text: `검사 ${ok}/${p.checks.length}` }),
        h("span", { class: "muted", text: `위험도 ${{ low: "낮음", medium: "중간", high: "높음" }[p.risk] || p.risk}` }), h("span", { class: "rt-num", text: `초안 · ${p.id}` })),
      h("div", { class: "rt-pr-t", text: p.title }),
      h("div", { class: "rt-diffbox" }, p.changes.length ? p.changes.flatMap((c) => [diffLine(`  ${c.location || c.kind}${c.op ? ` (${c.op})` : ""}`, ""), diffLine(`+ ${c.change}`, "add")])
        : [diffLine("  변경표 0건 — 이 사건 기록에서 코드·설정으로 제안할 변경이 나오지 않았어요", "")]),
      p.risks.length ? h("ul", { class: "rt-list small muted" }, p.risks.slice(0, 4).map((x) => h("li", { text: x }))) : null,
      h("div", { class: "muted small", text: "로컬 지식 저장소의 PR 초안이에요. 사람 리뷰어가 검토해 머지해요 — 에이전트가 직접 머지하지 않아요(실행기 자동 병합 없음)." }));
  });
  return h("div", { class: "stack", id: "pr-tab" }, ...(cards.length ? cards : [h("section", { class: "card" }, h("div", { class: "empty", text: closed ? "아직 만든 재발 방지 PR 초안이 없어요" : "종료되지 않은 사건이에요" }))]),
    h("div", { class: "rt-row" }, make, why ? h("span", { class: "muted small", id: "pr-why", text: why }) : null, note.text ? h("span", { class: note.bad ? "rt-warn" : "rt-ok", id: "rt-note", text: note.text }) : null));
}

export async function renderPost(params, g) {
  let list;
  const loadList = async () => api("/retros?limit=100");
  try { list = await loadList(); } catch (e) { if (g === gen) app.replaceChildren(errorBox(e)); return; }
  if (g !== gen) return;
  const nav = (change) => { const p = new URLSearchParams(location.hash.split("?")[1] || ""); for (const [k, v] of Object.entries(change)) v ? p.set(k, v) : p.delete(k); note = { text: "", bad: false }; editing = false; location.hash = `#/post?${p}`; };
  if (!list.items.length) { app.replaceChildren(h("section", { class: "card", id: "post-empty" }, h("div", { class: "empty", text: "종료된 사건이 아직 없어요 — 사건이 종료되면 여기서 회고를 시작해요" }))); return; }
  const id = list.items.some((x) => x.id === params.get("inc")) ? params.get("inc") : list.items[0].id;
  const tab = params.get("tab") === "pr" ? "pr" : "retro";
  const row = list.items.find((x) => x.id === id);
  const host = h("div", { class: "stack" });
  const top = h("section", { class: "card", id: "post-top" }, incidentChips(list.items, id, (x) => nav({ inc: x })), h("div", { class: "rt-title", text: `${row.id} · ${row.title}` }),
    h("div", { class: "muted small", id: "post-meta", text: `종료 ${fmt.time(row.closed_at)} · 복구 ${mttr(row)} · ${row.service || "—"} · 회고 ${STATE[row.retro]}` }),
    h("div", { class: "tabs pills", role: "tablist", style: "margin-top:12px" }, TABS.map(([k, label]) => h("button", { role: "tab", "data-tab": k, "aria-selected": String(tab === k), onclick: () => nav({ tab: k }), text: label }))));
  app.replaceChildren(h("div", { class: "stack" }, top, host));
  let r = null;
  const draw = () => host.replaceChildren(tab === "retro" ? retroTab(r, act) : prTab(r, act));
  const reload = async () => { try { r = await api(`/retros/${encodeURIComponent(id)}`); if (g === gen) draw(); } catch (e) { if (g === gen) host.replaceChildren(errorBox(e)); } };
  const act = async (what, extra = {}) => {
    if (what === "redraw") { draw(); return; }
    const by = await nameOrAsk();
    if (!by) { note = { text: "이름을 입력해야 해요(머리 오른쪽 이름 칸)", bad: true }; draw(); return; }
    const base = `/retros/${encodeURIComponent(id)}`;
    try {
      if (what === "draft") { await api(`${base}/draft`, { method: "POST", body: { by, ...extra } }); note = { text: extra.llm ? "LLM 이 다듬은 초안을 저장했어요" : "초안을 저장했어요", bad: false }; }
      else if (what === "edit") { await api(base, { method: "PUT", body: { by, rev: r.doc.rev, ...extra } }); editing = false; note = { text: "저장했어요 — 고친 사람이 작성자로 기록돼요", bad: false }; }
      else if (what === "status") { await api(`${base}/status`, { method: "POST", body: { by, rev: r.doc.rev, ...extra } }); note = { text: { in_review: "검토를 요청했어요", published: "게시했어요", draft: "초안으로 되돌렸어요" }[extra.to], bad: false }; }
      else if (what === "pr") { const x = await api(`${base}/prs`, { method: "POST", body: { by } }); note = { text: x.created ? "PR 초안을 만들었어요" : "이미 있는 PR 초안이에요(같은 내용)", bad: false }; }
    } catch (e) { note = { text: e.detail && e.detail.code === "SELF_APPROVAL" ? "작성자 본인은 게시할 수 없어요 — 다른 사람이 검토해 게시해 주세요" : e.detail && e.detail.code === "RETRO_NOT_PUBLISHED" ? "회고를 먼저 게시해 주세요" : e.message, bad: true }; }
    await reload();
    if (what !== "pr") { try { list = await loadList(); const nr = list.items.find((x) => x.id === id); if (nr && g === gen) document.getElementById("post-meta").textContent = `종료 ${fmt.time(nr.closed_at)} · 복구 ${mttr(nr)} · ${nr.service || "—"} · 회고 ${STATE[nr.retro]}`; } catch { /* 머리 줄만 늦게 바뀐다 */ } }
  };
  await reload();
  every(g, 15000, async () => { if (!document.hidden && !editing) await reload(); });      // 다른 사람이 게시·고친 것을 따라간다(고치는 중에는 입력을 지우지 않게 건너뜀)
}
