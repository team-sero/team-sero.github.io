/* S.E.R.O 콘솔 — 지식 그래프 화면(W7b, 목업 '지식 그래프'): 통계 4칸 · 검토 큐(두 가지 선택) · 3계층 칩 + 전체 그래프 · 노드 상세 · 도메인 문서 · 학습 이력.
   데이터는 모두 서버(/kg/overview·/kg/detail·/ontology/*)가 지식 그래프에서 계산한다. 서버 문자열은 textContent 로만 넣는다. */
import { api } from "./api.js";
import { nameOrAsk } from "./card.js";
import { drawGraph, layout } from "./kggraph.js";
import { app, gen } from "./runtime.js";
import { errorBox, h } from "./ui.js";

const KIND_COLOR = { "값 충돌": "#FFB26B", "추정 관계": "#FF8A8A", "오래됨": "#8DBBFF" };
const DOC_STATUS = { ok: ["최신", "#7BE0C6"], mismatch: ["", "#FFB26B"], stale: ["", "#8DBBFF"] };
const LAYER_LABEL = { code: "코드", agent: "에이전트", domain: "도메인" };
const md = (v) => { const d = new Date(v); if (isNaN(d)) return String(v || "").slice(5, 16).replace("T", " "); const p = (n) => String(n).padStart(2, "0"); return `${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const day = (v) => (v ? `${String(v).slice(5, 7)}/${String(v).slice(8, 10)}` : "—");
const soft = (p) => p.catch((e) => ({ error: e }));

export async function renderKnowledge(params, g) {
  const center = params.get("center") || "";
  // 문서가 바뀌었으면 화면이 열릴 때 한 번 자동 학습한다(자동 온톨로지) — 실패해도 화면은 그대로
  const st = await soft(api("/ontology/status"));
  if (g !== gen) return;
  if (st && !st.error && (st.pending || []).length) await soft(api("/ontology/learn", { method: "POST", body: {} }));
  if (g !== gen) return;
  const S = { layer: "all", sel: center, ov: null, pos: null, detail: null, queue: null, docs: null, log: null, incs: null, doc: null, done: {}, note: "" };
  const box = h("div");
  app.replaceChildren(h("p", { class: "kg-intro", text: "에이전트가 코드, 에이전트·툴·스킬, 도메인 이해를 쌓아 가는 지식이에요. 항목마다 출처와 신뢰도, 마지막 검증일이 붙고, 충돌이나 오래된 지식은 검토 큐로 올라와요." }), box);

  async function load() {
    const q = S.sel ? `&center=${encodeURIComponent(S.sel)}` : "";
    const [ov, queue, docs, log, incs] = await Promise.all([soft(api(`/kg/overview?max_nodes=60${q}`)), soft(api("/ontology/review")), soft(api("/ontology/docs")), soft(api("/ontology/log?limit=12")),
      soft(api("/ontology/incidents?limit=8"))]);
    if (g !== gen) return false;
    Object.assign(S, { ov, queue, docs, log, incs });
    if (!ov.error) {
      if (!S.sel) S.sel = (ov.nodes[0] || {}).id || "";      // 처음엔 연결이 가장 많은 서비스
      S.pos = layout(ov.nodes, ov.edges);
      await loadDetail();
    }
    return true;
  }
  async function loadDetail() {
    S.detail = S.sel ? await soft(api(`/kg/detail?id=${encodeURIComponent(S.sel)}`)) : null;
  }
  async function pick(id) {
    S.sel = id;
    await loadDetail();
    if (g !== gen) return;
    if (S.ov && !S.ov.error && !S.ov.nodes.some((n) => n.id === id)) { await load(); if (g !== gen) return; }
    paint();
  }
  async function review(item, choice, btns) {
    const by = await nameOrAsk();
    if (!by) { S.note = "머리 오른쪽의 이름을 넣어 주세요"; paint(); return; }
    btns.forEach((b) => { b.disabled = true; });
    try {
      const r = await api(`/ontology/review/${encodeURIComponent(item.id)}`, { method: "POST", body: { choice, by } });
      S.done[item.id] = `${r.label} · 학습 이력에 기록했어요`;
      S.note = "";
    } catch (e) { S.note = e.message; }
    await load();
    if (g === gen) paint();
  }

  const stat = (k, v, n, c) => h("div", { class: "card kpi" }, h("div", { class: "label", text: k }), h("div", { class: "value", style: c ? `color:${c}` : null, text: v }), h("div", { class: "sub", text: n }));
  function stats() {
    const ov = S.ov, q = S.queue;
    if (ov.error) return errorBox(ov.error);
    const s = ov.stats, w = s.week, open = q && !q.error ? q.count : s.review_open;
    return h("div", { class: "kpis kg-kpis" },
      stat("지식 항목", String(s.items), `코드 ${s.by_layer.code} · 에이전트 ${s.by_layer.agent} · 도메인 ${s.by_layer.domain}`),
      stat("이번 주 학습", `+${w.total}`, `문서 ${w.documents} · 검토 ${w.reviews} · 사건 ${w.incidents} · 배포 ${w.deploys}`),
      stat("검토 대기", String(open), open ? "아래 큐에서 확인해 주세요" : "모두 처리했어요", open ? "#FFB26B" : null),
      stat("평균 신뢰도", s.avg_confidence == null ? "—" : `${Math.round(s.avg_confidence * 100)}%`, "출처와 검증일 기준 · 관계 신뢰도 평균"));
  }
  function queueCard() {
    const q = S.queue;
    const rows = [];
    for (const [id, text] of Object.entries(S.done)) rows.push(h("div", { class: "row", "data-done": id }, h("span", { class: "done", text })));
    if (!q || q.error) return h("section", { class: "card kg-queue" }, h("h3", { text: "검토 큐" }), q ? errorBox(q.error) : null);
    for (const it of q.items) {
      const kc = KIND_COLOR[it.kind_label] || "#93A0B2";
      const btns = [];
      if (it.reviewable) {
        btns.push(h("button", { type: "button", class: "a", "data-choice": "a", text: it.options.a }), h("button", { type: "button", class: "b", "data-choice": "b", text: it.options.b }));
        btns.forEach((b) => b.addEventListener("click", () => review(it, b.dataset.choice, btns)));
      }
      rows.push(h("div", { class: "row", "data-qid": it.id }, h("span", { class: "kind", style: `color:${kc}`, text: it.kind_label }), h("span", { class: "txt", text: it.title }),
        ...btns, it.reviewable ? null : h("span", { class: "small muted", text: "런북·스킬 화면에서 처리" })));
    }
    return h("section", { class: "card kg-queue" }, h("h3", { style: "margin:0 0 8px", text: `검토 큐 (${q.count})` }), S.note ? h("div", { class: "notice bad", text: S.note }) : null,
      rows.length ? rows : h("div", { class: "empty", text: "검토할 항목이 없어요" }));
  }
  function graphCard() {
    const ov = S.ov;
    if (ov.error) return h("section", { class: "card" }, errorBox(ov.error));
    const input = h("input", { id: "kg-center", placeholder: "노드 ID로 이동 (예: svc:baemin/order-api)", value: center });
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") { const v = input.value.trim(); if (v) location.hash = `#/knowledge?center=${encodeURIComponent(v)}`; } });
    const chips = [["all", `전체 ${ov.counts.all}`], ["code", `코드 ${ov.counts.code}`], ["agent", `에이전트 ${ov.counts.agent}`], ["domain", `도메인 ${ov.counts.domain}`]]
      .map(([k, label]) => h("button", { type: "button", class: S.layer === k ? "on" : "", "data-layer": k, text: label, onclick: () => { S.layer = k; paint(); } }));
    const canvas = h("div", { class: "kg-canvas", id: "kg-canvas" });
    if (!ov.nodes.length) canvas.append(h("div", { class: "empty", style: "padding:24px", text: "그래프가 비어 있어요 — 문서를 읽거나(지식 다시 읽기) 그래프를 다시 만들면 채워져요" }));
    else drawGraph(canvas, ov, S.pos, { sel: S.sel, layer: S.layer, pick });
    return h("section", { class: "card" }, h("div", { class: "kg-chips" }, chips, input), canvas,
      h("div", { class: "kg-legend" }, ov.legend.map((l) => h("span", null, h("i", { style: `border-color:${l.color}` }), l.label))),
      ov.truncated ? h("div", { class: "small muted", style: "margin-top:6px", text: `노드가 많아 연결이 많은 ${ov.nodes.length}개만 보여요 — 위 칸에 노드 ID 를 넣으면 그 노드와 이웃을 더해 보여요` }) : null);
  }
  function logCard() {
    const l = S.log;
    return h("section", { class: "card" }, h("div", { class: "card-head" }, h("h3", { text: "학습 이력" }),
      h("button", { type: "button", id: "kg-relearn", text: "지식 다시 읽기", onclick: async (e) => { e.target.disabled = true; await soft(api("/ontology/learn", { method: "POST", body: { force: true } })); await load(); if (g === gen) paint(); } })),
    !l || l.error ? (l ? errorBox(l.error) : null) : l.items.length ? l.items.map((x) => h("div", { class: "kg-log" }, h("span", { class: "t", text: md(x.at) }), h("span", { text: `[${LAYER_LABEL[x.kind] || x.kind}] ${x.text}` }))) : h("div", { class: "empty", text: "아직 학습 기록이 없어요" }));
  }
  function detailCard() {
    const d = S.detail;
    if (!d) return h("section", { class: "card" }, h("div", { class: "empty", text: "노드를 고르면 상세가 보여요" }));
    if (d.error) return h("section", { class: "card" }, errorBox(d.error));
    const cc = d.confidence == null ? "#93A0B2" : d.confidence >= 0.85 ? "#7BE0C6" : d.confidence >= 0.7 ? "#FFB26B" : "#FF8A8A";
    return h("section", { class: "card", id: "kg-detail" },
      h("span", { style: `font-size:12px;font-weight:700;color:${d.color}`, text: d.type_name }),
      h("div", { style: "font-size:16px;font-weight:700;word-break:break-all", id: "kg-detail-label", text: d.label }),
      h("div", { style: "font-size:13px;color:#cbd3de;margin-top:4px", text: d.desc }),
      h("div", { class: "kg-grid" }, h("span", { class: "k", text: "계층" }), h("span", { style: `color:${d.layer_color}`, text: `${d.layer_name} 계층` }),
        h("span", { class: "k", text: "출처" }), h("span", { text: `${d.provenance}${d.source ? ` · ${d.source}` : ""}` }),
        h("span", { class: "k", text: "신뢰도" }), h("span", { style: `color:${cc}`, text: d.confidence == null ? "—" : `${Math.round(d.confidence * 100)}%` }),
        h("span", { class: "k", text: "마지막 검증" }), h("span", { text: d.verified_day ? `${day(d.verified_day)}${d.version ? ` · v${d.version}` : ""}` : "—" })),
      d.note ? h("div", { style: "font-size:12px;color:#FFB26B;margin-top:4px", text: d.note }) : null,
      h("div", { style: "display:flex;flex-wrap:wrap;gap:6px;margin-top:8px" }, d.facts.map((f) => h("span", { class: "kg-fact", text: f }))),
      d.used ? h("div", { class: "kg-use" }, h("div", { class: "t", text: "에이전트가 쓴 곳" }), d.used) : null,
      h("div", { style: "margin-top:12px;font-size:12px;color:#93A0B2", text: `연결 ${d.relations.length}개` }),
      d.relations.slice(0, 40).map((r) => h("button", { type: "button", class: "kg-rel", "data-id": r.id, title: `${r.source || ""} · 신뢰도 ${Math.round(r.confidence * 100)}%`, onclick: () => pick(r.id) },
        h("span", { class: "d", text: r.dir }), h("span", { class: "r", text: r.label }), h("span", { class: "w", style: `color:${r.color}`, text: r.node_label }))),
      d.relations.length > 40 ? h("div", { class: "small muted", text: `… 외 ${d.relations.length - 40}개` }) : null);
  }
  function docsCard() {
    const dd = S.docs;
    return h("section", { class: "card", id: "kg-docs" }, h("h3", { style: "margin:0 0 8px", text: "도메인 문서" }),
      !dd || dd.error ? (dd ? errorBox(dd.error) : null) : dd.items.length ? dd.items.map((x) => {
        const [lab, color] = DOC_STATUS[x.status];
        const st = x.status === "mismatch" ? `코드와 불일치 ${x.mismatches.length}건` : x.status === "stale" ? `오래됨 ${x.age_days}일` : lab;
        return h("div", { class: "kg-doc", "data-doc": x.doc }, h("div", { class: "hd" }, h("button", { type: "button", class: "linklike n", title: "문서 열기", "aria-pressed": String(!!(S.doc && S.doc.doc === x.doc)), onclick: () => openDoc(x.doc), text: x.doc }), h("span", { style: `font-size:12px;color:${color}`, text: st })),
          h("div", { class: "e", text: `엔티티 ${x.entities} · 관계 ${x.relations} · 용어 ${x.terms} · 갱신 ${day(x.updated)} · v${x.version}` }),
          ...x.mismatches.map((m) => h("div", { class: "mm", text: m.text })));
      }) : h("div", { class: "empty", text: "읽은 문서가 없어요" }));
  }
  // W13c — 사건이 지식 그래프에 준 영향: 종결 때 선별 적재 판정(반영·반복·노이즈)과 이유, 반영된 사건 노드의 연결. 누르면 그래프에서 그 사건을 연다
  function incidentsCard() {
    const x = S.incs;
    const tone = { ingest: "#7BE0C6", repeat: "#8DBBFF", noise: "#93A0B2" };
    return h("section", { class: "card", id: "kg-incidents" }, h("h3", { style: "margin:0 0 8px", text: "사건 → 지식 반영" }),
      !x || x.error ? (x ? errorBox(x.error) : null) : x.items.length ? x.items.map((it) => h("div", { class: "kg-inc", "data-inc": it.incident_id, "data-action": it.action },
        h("div", { class: "hd" }, h("button", { type: "button", class: "linklike mono", disabled: !it.in_graph, title: it.in_graph ? "그래프에서 이 사건 보기" : "그래프에 노드가 없어요", onclick: () => pick(it.incident_id), text: it.incident_id }),
          h("span", { style: `color:${tone[it.action] || "inherit"};font-size:12px`, text: it.action_label }), h("span", { class: "muted small", text: `${md(it.at)}${it.closure ? ` · ${it.closure}` : ""}` })),
        it.reasons.length ? h("div", { class: "small muted", text: `이유: ${it.reasons.join(" · ")}` }) : null,
        it.relations.length ? h("div", { class: "small", text: `연결 ${it.relations.length}개: ${it.relations.map((r) => `${r.dir} ${r.label} ${r.node_label}`).join(" · ")}` })
          : h("div", { class: "small muted", text: it.action === "repeat" ? `새 노드 없이 기존 사례${it.matched_case ? ` ${it.matched_case}` : ""}의 재발 횟수만 갱신했어요` : it.action === "noise" ? "그래프에 남기지 않았어요" : "그래프에서 노드를 찾지 못했어요" })))
        : h("div", { class: "empty", text: "아직 종결된 사건이 없어요 — 사건이 닫히면 지식에 반영할지 판정해 여기에 남겨요" }));
  }
  // W13c — 도메인 문서 원문 열람(등록된 문서만). 추출한 개체·관계·용어를 함께 보여 준다
  async function openDoc(name) {
    S.doc = S.doc && S.doc.doc === name ? null : await soft(api(`/ontology/docs/content?doc=${encodeURIComponent(name)}`));
    if (g === gen) paint();
  }
  function docViewer() {
    const d = S.doc;
    if (!d) return null;
    if (d.error) return h("section", { class: "card", id: "kg-doc-view" }, errorBox(d.error));
    const chips = (label, xs) => (xs.length ? h("div", { class: "small", style: "margin-top:4px" }, h("span", { class: "muted", text: `${label} ${xs.length} · ` }), xs.slice(0, 40).join(", ")) : null);
    return h("section", { class: "card", id: "kg-doc-view", "data-doc": d.doc },
      h("div", { class: "card-head" }, h("h3", { class: "mono", text: d.doc }), h("button", { type: "button", class: "ghost", onclick: () => { S.doc = null; paint(); }, text: "닫기" })),
      chips("개체", d.entities), chips("관계", d.relations), chips("용어", d.terms),
      h("pre", { class: "ag-pre", id: "kg-doc-text", text: d.text + (d.truncated ? "\n…(앞부분만)" : "") }));
  }
  function paint() {
    if (g !== gen) return;
    box.replaceChildren(stats(), h("div", { style: "height:16px" }), queueCard(), incidentsCard(),
      h("div", { class: "kg-wrap" }, h("div", { class: "kg-main" }, graphCard(), docViewer(), logCard()), h("div", { class: "kg-side" }, detailCard(), docsCard())));
  }
  if (await load() && g === gen) paint();
}
