/* S.E.R.O 콘솔 — 에이전트 대화 패널(스레드). */
import { TOKEN_KEY, api, store } from "./api.js";
import { nameOrAsk } from "./card.js";
import { KIND_LABEL, openEvidence, openStep } from "./drawer.js";
import { reviseGet, reviseOn, revisePush, reviseSet } from "./revise.js";
import { every, gen, openStream, streams } from "./runtime.js";
import { fmt, h, sevChip } from "./ui.js";

// 메시지 머리 = 목업 '누가 · 시각'. 이벤트 종류 → 말하는 쪽(관찰기: 알럿·티켓·심각도 / 담당자: 사람의 결정·호출 / 그 밖은 에이전트)
const WHO = { "incident.created": "관찰기", "incident.grouped": "관찰기", "incident.severity_assessed": "관찰기", "action.approved": "담당자", "action.rejected": "담당자",
  "workflow.proposal_modified": "담당자", "incident.escalated": "담당자", "policy.auto_progress": "담당자", "workflow.approval_notified": "관찰기",
  "workflow.reinvestigation_requested": "담당자", "incident.post_finding": "담당자" };
const whoOf = (i) => WHO[i.event] || "에이전트";

/** 사건 스레드 패널. ``opts.overlay`` = 다른 화면에서 뜨는 떠 있는 대화(목업 launcher): {chips: 사건 칩 줄, onClose, openDetail(id)}. 없으면 상세 화면의 오른쪽 레일. */
export function threadPanel(id, g, opts = {}) {
  const ov = opts.overlay || null;
  let alive = true, myStream = null;      // 패널별 세대 토큰 — dispose() 뒤에는 이 패널의 응답·타이머·스트림이 아무것도 하지 않는다(화면 세대 gen 은 패널을 여닫아도 안 변하므로 따로 둔다)
  const live_ = () => alive;
  const poller = (ms) => every(g, ms, poll, live_);
  const dispose = () => {
    alive = false;
    if (myStream) { myStream.close(); streams.delete(myStream); myStream = null; }
    off();
    window.removeEventListener("hashchange", off);
  };
  let pstate = null, rinfo = null, sev = null, owner = "";      // 조치안 카드 상태·재조사 가능 여부(스레드 응답)·심각도(티켓)·온콜 이름(머리 부제)
  const msgs = h("div", { class: "msgs", id: "thread-msgs" });
  const items = new Map();
  let kind = "all", lastSeq = 0;
  const live = h("span", { class: "muted small", id: "thread-live", text: "" });
  const stepTab = h("button", { type: "button", "aria-pressed": "false", "data-kind": "steps", text: "조사 단계" });
  const tabs = h("div", { class: "thread-tabs", role: "group" }, [["all", "전체"], ["chat", "대화"], ["steps", "조사 단계"]].map(([k, label]) => k === "steps" ? stepTab :
    h("button", { type: "button", "aria-pressed": String(k === kind), "data-kind": k, onclick: (e) => setKind(k, e.currentTarget), text: label })));
  stepTab.addEventListener("click", (e) => setKind("steps", e.currentTarget));
  function setKind(k, btn) { kind = k; tabs.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === btn))); paint(); }
  const pending = [];      // 답을 기다리는 내 질문(서버 기록이 오면 지운다)

  function paint() {
    const atBottom = msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 40;
    const list = [...items.values()].filter((i) => kind === "all" || i.kind === kind).sort((a, b) => a.seq - b.seq);
    let n = 0;
    let prevTitle = null;      // 재조사가 같은 조치안을 다시 올리면(실행기도 요청 이벤트를 남긴다 — 해시는 호출 id 때문에 다르다) 바로 앞과 내용이 같은 카드는 하나만
    const reqs = [...items.values()].filter((x) => x.type === "action_requested").sort((a, b) => a.seq - b.seq).filter((x) => { const k = (x.proposal && x.proposal.title) || x.text; const dup = k === prevTitle; prevTitle = k; return !dup; });
    const asked = new Set();
    for (const x of [...items.values()].sort((a, b) => (a.seq || 0) - (b.seq || 0))) {
      if (x.chat_event_id) asked.add(`${x.chat_event_id}`);
      if (x.releases) asked.delete(`${x.releases}`);
    }      // 이미 재조사·사후 발견을 요청한 대화 답
    msgs.replaceChildren(...list.flatMap((i) => {
      if (i.kind === "steps") n += 1;
      if (i.ticket) return [ticketMsg(i)];
      if (i.type === "action_requested") return reqs.includes(i) ? [proposalMsg(i, reqs)] : [];
      if (i.type === "workflow_proposal_modified") {      // 수정 요청 대화(새로고침 뒤에도 남는다): 사용자 말풍선 + 에이전트 답
        return [h("div", { class: "msg local mine", "data-seq": i.seq, "data-who": "user", "data-type": i.type }, h("div", { class: "t" }, h("span", { text: i.who || "담당자" }), h("span", { text: fmt.short(i.ts) })), h("div", { text: i.text })),
          h("div", { class: "msg local", "data-seq": i.seq, "data-who": "agent", "data-type": i.type }, h("div", { class: "t" }, h("span", { text: "에이전트" }), h("span", { text: fmt.short(i.ts) })), h("div", { text: i.reply || "" }))];
      }
      if (i.type === "thread_chat") {      // 대화(W6a): 내 질문 + 에이전트 답(근거 칩) — 새로고침 뒤에도 서버 기록에서 복원
        const refused = !!i.refused;
        return [h("div", { class: "msg local mine chat-user", "data-seq": i.seq, "data-who": "user", "data-type": i.type }, h("div", { class: "t" }, h("span", { text: i.who || "담당자" }), h("span", { text: fmt.short(i.ts) })), h("div", { text: i.text })),
          h("div", { class: `msg local chat-answer${refused ? " refused" : ""}`, "data-seq": i.seq, "data-who": "agent", "data-type": i.type },
            h("div", { class: "t" }, h("span", { text: "에이전트" }), h("span", { text: `${fmt.short(i.ts)}${i.tokens ? ` · 토큰 ${i.tokens.toLocaleString("en-US")}` : ""}` })),
            h("div", { text: i.reply || "" }),
            (i.divergent || []).length ? divergentBox(i, asked) : null,
            i.probes && i.probes.length ? h("div", { class: "muted small", text: `읽기 전용 조회: ${i.probes.join(", ")}` }) : null,
            (i.citations || []).length ? h("div", { class: "evis", "aria-label": "근거" }, i.citations.map((c) => h("button", { type: "button", class: "evi", "data-id": c.id, title: `${KIND_LABEL[c.kind] || c.kind} · ${c.title}`,
              onclick: () => openEvidence(id, c), text: `${KIND_LABEL[c.kind] || c.kind} · ${c.title.length > 22 ? `${c.title.slice(0, 22)}…` : c.title}` }))) : null)];
      }
      return i.kind === "steps"
        ? h("div", { class: `msg step ${i.ok ? "" : "fail"}`, "data-seq": i.seq },
          h("div", { class: "t" }, h("span", { text: `조사 ${n} · ${i.tool}${i.role ? ` · ${i.role}` : ""}` }), h("span", { text: `${fmt.short(i.ts)}${i.elapsed_s != null ? ` · ${i.elapsed_s.toFixed(2)}s` : ""}` })),
          h("div", { text: i.text }), i.query ? h("div", { class: "q", text: i.query }) : null,
          i.call_id ? h("button", { type: "button", class: "ghost more", "data-call": i.call_id, text: "자세히 보기", onclick: () => openStep(id, i.call_id, i.n || n) }) : null)
        : h("div", { class: "msg", "data-seq": i.seq, "data-type": i.type },
          h("div", { class: "t" }, h("span", { text: whoOf(i) }), h("span", { text: fmt.short(i.ts) })), h("div", { text: i.text }));
    }));
    const local = kind === "steps" ? [] : reviseGet(id).msgs.map((m) => h("div", { class: `msg local${m.mine ? " mine" : ""}`, "data-who": m.mine ? "user" : "agent" },
      h("div", { class: "t" }, h("span", { text: m.who }), h("span", { text: "방금" })), h("div", { text: m.text })));
    msgs.append(...local);
    const wait = kind === "steps" ? [] : pending.flatMap((p) => [h("div", { class: "msg local mine chat-user", "data-who": "user" }, h("div", { class: "t" }, h("span", { text: p.who }), h("span", { text: "방금" })), h("div", { text: p.text })),
      h("div", { class: "msg local chat-wait", "data-who": "agent" }, h("div", { class: "t" }, h("span", { text: "에이전트" })), h("div", { class: "muted", text: "근거를 모아 답을 만드는 중이에요…" }))]);
    msgs.append(...wait);
    stepTab.textContent = `조사 단계 ${[...items.values()].filter((i) => i.kind === "steps").length}`;
    if (!list.length && !local.length && !wait.length) msgs.replaceChildren(h("div", { class: "empty", text: "아직 메시지가 없습니다" }));
    if (atBottom) msgs.scrollTop = msgs.scrollHeight;
  }

  // 티켓 메시지(목업 '관찰기 · Grafana Alerting' 카드) — 알럿 이름·서비스·요약. 심각도 칩은 사건 머리와 같은 값
  function ticketMsg(i) {
    const t = i.ticket || {};
    return h("div", { class: "msg ticket", "data-seq": i.seq, "data-type": "incident_created" },
      h("div", { class: "t" }, h("span", { text: "관찰기 · Grafana Alerting" }), h("span", { text: fmt.short(i.ts) })),
      h("div", { class: "tk-row" }, h("span", { class: "mono", text: t.id || id }), sev ? sevChip(sev) : null, h("b", { text: t.alert || "" }), t.canonical_alert && t.canonical_alert !== t.alert ? h("span", { class: "small muted", text: `정규 이름 ${t.canonical_alert}` }) : null),
      h("div", { class: "small", text: `${t.service || "—"} · ${t.summary || t.namespace || ""}` }));
  }
  // 조치안 요약 카드 메시지(목업) — 제목·위험도·지금 상태. 마지막 조치안만 지금 상태를 보이고 앞의 것은 새 버전으로 대체됨
  function proposalMsg(i, reqs) {
    const idx = reqs.findIndex((x) => x.seq === i.seq), last = idx === reqs.length - 1, ps = pstate || {};
    const ver = last && ps.version ? ps.version : idx + 1;
    const state = last ? (ps.label || "") : "새 조치안으로 대체됨";
    const meta = [last && ps.risk_label ? `위험도 ${ps.risk_label}` : null, state].filter(Boolean).join(" · ");
    return h("div", { class: "msg prop", "data-seq": i.seq, "data-type": "action_requested", "data-state": last ? ps.state || "" : "superseded" },
      h("div", { class: "t" }, h("span", { text: `에이전트 · ${fmt.short(i.ts)} · 조치안 v${ver}` })),
      h("div", { class: "pt", text: (i.proposal && i.proposal.title) || i.text }),
      h("div", { class: "small muted", text: meta }),
      !last ? null : ov ? h("button", { type: "button", class: "primary small go-detail", text: "상세에서 검토", onclick: () => ov.openDetail(id) })
        : h("div", { class: "small muted", text: "왼쪽 에이전트 카드에서 승인, 수정 요청, 반려를 할 수 있어요." }));
  }
  // 대화 답이 '현재 진단과 다르다'고 짚은 근거 + 재조사 요청(사람이 누른다 — 근거는 단서로만 넘어간다)
  function divergentBox(i, asked) {
    const done = asked.has(`${i.event_id}`);
    let act;
    if (done) act = h("span", { class: "small muted", id: `reinv-done-${i.event_id}`, text: rinfo && rinfo.mode === "post_finding" ? "사후 발견으로 기록했어요" : "재조사를 요청했어요" });
    else if (!rinfo) act = null;
    else if (rinfo.running) act = h("button", { type: "button", class: "ghost reinv", disabled: true, text: "재조사 중…" });
    else if (rinfo.mode === "post_finding") act = h("button", { type: "button", class: "ghost reinv", title: "조치가 이미 실행돼 재조사하지 않고 회고에 '사후 발견'으로 남겨요", text: "사후 발견으로 기록", onclick: (e) => reinvest(i, e.currentTarget) });
    else if (rinfo.mode === "reinvestigate" && rinfo.used >= rinfo.limit) act = h("span", { class: "small muted", text: `재조사 한도(${rinfo.used}/${rinfo.limit}회)를 다 썼어요` });
    else if (rinfo.mode === "reinvestigate") act = h("button", { type: "button", class: "ghost reinv", title: "이 근거를 단서로 에이전트가 다시 조사해요 — 결론은 에이전트가 직접 확인해서 내요", text: "재조사 요청", onclick: (e) => reinvest(i, e.currentTarget) });
    else act = h("span", { class: "small muted", text: rinfo.why || "" });
    return h("div", { class: "divg", "data-chat": i.event_id },
      h("div", { class: "small divg-t", text: "현재 진단과 다른 근거" }),
      h("ul", { class: "divg-l" }, i.divergent.map((d) => h("li", null,
        h("button", { type: "button", class: "evi", "data-id": d.id, title: `${KIND_LABEL[d.kind] || d.kind} · ${d.title}`, onclick: () => openEvidence(id, d), text: `${KIND_LABEL[d.kind] || d.kind} · ${d.title.length > 22 ? `${d.title.slice(0, 22)}…` : d.title}` }),
        h("span", { class: "small muted", text: ` — ${d.reason}` })))),
      act ? h("div", { class: "divg-a" }, act) : null);
  }
  async function reinvest(i, btn) {
    const name = await nameOrAsk();
    if (!name) { revisePush(id, "에이전트", "머리 오른쪽의 이름을 넣어 주세요"); return; }
    btn.disabled = true;
    try {
      await api(`/incidents/${encodeURIComponent(id)}/reinvestigate`, { method: "POST", body: { requested_by: name, chat_event_id: i.event_id, evidence_ids: i.divergent.map((d) => d.id) } });
    } catch (e) { revisePush(id, "에이전트", e.message); }
    try { await poll(); } catch { /* 다음 주기 */ }
    paint();
  }

  // 하단 입력(목업) — 수정 요청 중이면 수정 문장(/revise), 아니면 일반 대화(/thread). 두 흐름이 겹치지 않게 입력 하나를 모드로 가른다.
  let busy = false, wasActive = false;
  const input = h("input", { id: "thread-input", "aria-label": "에이전트에게 메시지", placeholder: "피드백이나 질문을 입력하세요", maxlength: 500, "data-mode": "chat", style: "flex:1;min-width:0" });
  const sendBtn = h("button", { id: "thread-send", class: "primary", text: "보내기" });
  const chips = h("div", { class: "qchips", id: "thread-chips" });
  const budget = h("div", { class: "muted small", id: "chat-budget", title: "질문당 20,000 · 사건당 100,000 토큰까지 — 넘으면 이유와 함께 거절해요" });
  const composer = h("div", { class: "composer", id: "thread-composer" }, chips, h("div", { class: "row" }, input, sendBtn), budget);
  const chatChips = () => [...items.values()].some((i) => i.event === "action.requested")
    ? ["시뮬레이션 결과를 설명해줘", "근거를 더 보여줘", "롤백 계획이 궁금해"] : ["1순위 가설의 근거를 보여줘", "로그에서 이상한 점이 있는지 확인해줘"];
  function drawChips() {
    const rv = reviseGet(id);
    const labels = rv.active ? ((rv.info && rv.info.examples) || []) : chatChips();
    input.dataset.mode = rv.active ? "revise" : "chat";
    input.maxLength = rv.active ? 300 : 500;
    chips.replaceChildren(...labels.map((label) => h("button", { type: "button", class: "qchip", text: label, onclick: () => send(label) })));
  }
  function showBudget(b) { if (b) budget.textContent = `대화 토큰 ${b.used.toLocaleString("en-US")} / ${b.limit.toLocaleString("en-US")}`; }
  async function send(raw) {
    const text = String(raw || "").trim();
    if (busy || !text) return;
    return reviseGet(id).active ? sendRevise(text) : sendChat(text);
  }
  async function sendChat(text) {
    if (text.length > 500) { revisePush(id, "에이전트", "문장이 너무 길어요 — 500자 이내로 적어 주세요"); return; }
    busy = true; sendBtn.disabled = true;
    const name = await nameOrAsk();
    if (!name) { revisePush(id, "에이전트", "머리 오른쪽의 이름을 넣어 주세요"); busy = false; sendBtn.disabled = false; return; }
    input.value = "";
    const mine = { who: name, text };
    pending.push(mine); paint(); msgs.scrollTop = msgs.scrollHeight;
    try {
      const r = await api(`/incidents/${encodeURIComponent(id)}/thread`, { method: "POST", body: { text, asker: name } });
      add([r.item]); showBudget(r.budget);
    } catch (e) {
      if (e.status === 429) { await poll().catch(() => {}); }          // 한도 거절은 서버가 기록한다 — 스레드에 이유가 나타난다
      else revisePush(id, "에이전트", e.message);
    } finally {
      pending.splice(pending.indexOf(mine), 1);
      busy = false; sendBtn.disabled = false; paint(); msgs.scrollTop = msgs.scrollHeight;
    }
  }
  async function sendRevise(text) {
    const rv = reviseGet(id);
    if (text.length > 300) { revisePush(id, "에이전트", "문장이 너무 길어요 — 300자 이내로 적어 주세요"); return; }
    busy = true; sendBtn.disabled = true;
    const name = await nameOrAsk();
    if (!name) { revisePush(id, "에이전트", "머리 오른쪽의 이름을 넣어 주세요"); busy = false; sendBtn.disabled = false; return; }
    input.value = "";
    revisePush(id, name, text, true);
    try {
      const r = await api(`/incidents/${encodeURIComponent(id)}/revise`, { method: "POST", body: { approval_hash: rv.hash, text, approver: name } });
      reviseSet(id, { msgs: reviseGet(id).msgs.filter((m) => !(m.mine && m.text === text && m.who === name)) });      // 서버가 대화(문장 + 답)를 기록하므로 임시 말풍선은 지운다 — 곧 스레드에 같은 내용이 서버 기록으로 나타난다
      if (poll) poll().catch(() => {});
      reviseSet(id, { active: false });          // 성공 뒤에는 수정 모드가 닫힌다 — 같은 문장이 두 번 가지 않게(입력창은 일반 대화로 돌아온다)
      if (rv.redraw) rv.redraw();
      busy = false; sendBtn.disabled = false;
    } catch (e) {
      const stale = e.status === 409;
      revisePush(id, "에이전트", stale ? `이미 결정됐거나 제안이 바뀌었어요 — ${e.message}` : e.message);
      if (stale) { reviseSet(id, { active: false }); if (rv.redraw) rv.redraw(); }
      busy = false; sendBtn.disabled = false;
    }
  }
  sendBtn.addEventListener("click", () => send(input.value));
  input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); send(input.value); } });      // 한글 조합 중 Enter 는 보내지 않는다
  const off = reviseOn((rid) => {
    if (rid !== id) return;
    const rv = reviseGet(id);
    if (rv.active && !wasActive) { busy = false; sendBtn.disabled = false; }
    wasActive = rv.active;
    drawChips(); paint(); msgs.scrollTop = msgs.scrollHeight;
  });
  window.addEventListener("hashchange", off, { once: true });
  drawChips();      // 첫 폴링 전에도 빠른 칩이 보이게

  function add(list) {
    let changed = false;
    for (const i of list) { if (!items.has(i.seq)) { items.set(i.seq, i); changed = true; } lastSeq = Math.max(lastSeq, i.seq); }
    if (changed) { paint(); drawChips(); }
  }

  async function poll() {
    const r = await api(`/incidents/${encodeURIComponent(id)}/thread?since_seq=${lastSeq}`);
    if (g !== gen || !alive) return;
    const changed = fmt.json([pstate, rinfo]) !== fmt.json([r.proposal_state, r.reinvestigation]);
    pstate = r.proposal_state || null; rinfo = r.reinvestigation || null;
    add(r.items); showBudget(r.chat_budget);
    if (changed) paint();
  }

  (async () => {
    try { await poll(); } catch { /* 아래 주기 폴링이 다시 시도 */ }
    if (g !== gen || !alive) return;
    paint(); drawChips();
    // 토큰이 있으면 EventSource 가 헤더를 못 실으므로 2초 폴링(WEB-API: SSE 실패 시 2초 폴링)
    if (!store.get(TOKEN_KEY) && "EventSource" in window) {
      if (!alive) return;
      const es = openStream(g, `/incidents/${encodeURIComponent(id)}/stream?since_seq=${lastSeq}`);
      if (!es) return;
      myStream = es;
      live.textContent = "실시간";
      es.onmessage = (e) => { if (alive) { try { add([JSON.parse(e.data)]); } catch { /* 형식 오류 무시 */ } } };
      const drop = () => { es.close(); streams.delete(es); if (myStream === es) myStream = null; };
      es.addEventListener("end", () => { drop(); if (!alive) return; live.textContent = "종결 — 실시간 끝"; poller(10000); });
      es.onerror = () => { drop(); if (!alive) return; live.textContent = "폴링(2초)"; poller(2000); };
    } else {
      live.textContent = "폴링(2초)";
      poller(2000);
    }
  })();

  const sub = h("div", { class: "muted small", id: "thread-sub", text: `${id} · 조사와 대화가 한곳에 쌓여요` });
  api(`/incidents/${encodeURIComponent(id)}`).then((inc) => { if (g === gen) { sev = inc.severity; paint(); } }).catch(() => {});      // 티켓 메시지의 심각도 칩
  api(`/incidents/${encodeURIComponent(id)}/card`).then((c) => {      // 머리 부제의 온콜 이름 — 목업 '온콜 {담당} · INC · 조사와 대화가 한곳에 쌓여요'
    const first = ((c.escalation || {}).oncall || [])[0];
    if (g === gen && first && first.name) { owner = first.name; sub.textContent = `온콜 ${owner} · ${id} · 조사와 대화가 한곳에 쌓여요`; }
  }).catch(() => {});
  const close = ov ? h("button", { type: "button", class: "ghost", id: "overlay-close", "aria-label": "대화 접기", title: "대화 접기", text: "▾", onclick: ov.onClose }) : null;
  const panelEl = h("aside", { class: `card thread${ov ? " overlay" : ""}`, "aria-label": "에이전트 대화 패널", id: ov ? "chat-overlay" : null },
    h("div", { class: "card-head" }, h("div", null, h("h2", { text: "에이전트 스레드" }), sub), h("span", { class: "head-r" }, live, close)), ov ? ov.chips : null, tabs, msgs, composer);
  panelEl.dispose = dispose;      // 호출자(떠 있는 대화)가 패널을 닫거나 바꿀 때 부른다 — 자기 EventSource·폴러만 멈춘다
  return panelEl;
}
