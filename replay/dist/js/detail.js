/* S.E.R.O 콘솔 — 사건 상세 — 머리·단계(+토큰 게이지)·승인 카드(card.js)·현재 상태·타임라인 슬라이더·탭(tabs.js). */
import { api, apiText } from "./api.js";
import { agentLine, approvalCard, executorNotice, investigatingCard, loadCard, supersededCard } from "./card.js";
import { cursor } from "./cursor.js";
import { app, every, gen } from "./runtime.js";
import { timelineSlider } from "./slider.js";
import { UNIT_FMT, detailTabs, latestValue } from "./tabs.js";
import { threadPanel } from "./thread.js";
import { GOOD_CLOSURES, errorBox, fmt, h, sevChip, statusChip } from "./ui.js";

export async function renderDetail(id, g) {
  cursor.reset();
  const head = h("div", { class: "detail-top" }), steps = h("div"), left = h("div", { class: "stack" }), right = h("div");
  app.replaceChildren(h("div", { class: "detail" }, left, right));
  const ctx = { id, last: null, drafting: false, live: false, flow: null, clock: null, tiles: [] };
  const cardHost = h("div"), diag = h("div");
  const tabs = detailTabs(id, g);
  let lastInc = null;
  tabs.onMetrics = (panels) => {         // '현재 상태' 타일 — 지표 패널의 가장 최근 값(없는 패널은 타일을 만들지 않는다)
    ctx.tiles = panels.filter((m) => !m.error).map((m) => ({ label: m.title, v: latestValue(m), m })).filter((t) => t.v != null);
    if (lastInc) diag.replaceChildren(diagCard(lastInc, ctx.tiles));
  };
  left.append(head, steps, cardHost, diag, timelineSlider(id, g), tabs);
  right.append(threadPanel(id, g));

  const draw = async () => {
    let inc;
    try { inc = await api(`/incidents/${encodeURIComponent(id)}`); } catch (e) { if (g === gen) head.replaceChildren(errorBox(e)); return; }
    if (g !== gen) return;
    const sig = fmt.json([inc.workflow, inc.proposal_version, inc.decisions, inc.recovery, inc.closed_at, inc.tokens, inc.escalation, inc.resolved_pending && inc.resolved_pending.until, inc.diagnosis_doc]);
    if (!ctx.flow || !ctx.flow.agent) {            // 흐름 칩의 시각은 사건 이벤트에서 — 에이전트 조사 시작이 기록되면 더 읽지 않는다
      try { ctx.flow = flowTimes(await api(`/incidents/${encodeURIComponent(id)}/timeline`)); } catch { /* 칩만 줄어든다 */ }
      if (g !== gen) return;
    }
    lastInc = inc;
    head.replaceChildren(...[detailHead(inc, ctx.flow, ctx.clock), followBtn(inc)].filter(Boolean));      // 없는 칸(null)은 'null' 글자가 된다
    steps.replaceChildren(stepRow(inc));
    if (sig === ctx.last && !ctx.live) return;      // 복구 확인 중에는 진행바·현재값이 계속 바뀐다 — 신호가 같아도 다시 읽는다
    if (ctx.drafting) return;                      // 수정안을 쓰는 동안은 카드를 두고, 끝나면 바뀐 상태로 다시 그린다(검수 L3)
    let data;
    try { data = await loadCard(id); } catch (e) { if (g === gen) cardHost.replaceChildren(errorBox(e)); return; }
    if (g !== gen || ctx.drafting) return;
    const { card, recovery } = data;
    ctx.clock = { skew: Date.parse(card.as_of) - Date.now(), ended: card.ended_at };      // 경과는 서버 시계 기준(가짜 테스트베드는 가상 시계)
    head.replaceChildren(...[detailHead(inc, ctx.flow, ctx.clock), followBtn(inc)].filter(Boolean));      // 없는 칸(null)은 'null' 글자가 된다
    const redraw = () => { ctx.last = null; draw(); };
    cardHost.replaceChildren(...(card.state === "investigating" ? [investigatingCard(card, redraw)] : card.proposal ? [supersededCard(card), approvalCard(card, recovery, ctx, redraw)].filter(Boolean) : [h("div")]));
    diag.replaceChildren(diagCard(inc, ctx.tiles));
    const [line, color] = agentLine(card, recovery);
    tabs.setLine(line, color);
    const ck = `${card.state}:${card.proposal ? card.proposal.version : ""}:${card.proposal ? card.proposal.approval_hash : ""}`;
    if (ctx.cardKey != null && ctx.cardKey !== ck) tabs.refresh();      // 승인·수정·반려 등으로 카드가 바뀌면 지표 탭(예측선)도 다시
    ctx.cardKey = ck;
    // 판정 전, 그리고 판정 뒤 알럿 해제 대기·재발 지켜보기 중(남은 시간이 줄어든다, W13b 7·8)에도 계속 다시 읽는다
    ctx.live = card.state === "approved" && !!recovery && !recovery.error && (recovery.outcome == null || !!recovery.watch);
    // 실행 뒤 대수·CPU 변화가 지표 탭에 보이게 — 실행~지켜보기 동안 30초마다, 종결되면 한 번 더 지표를 다시 읽는다(W13b 실측: 승인 순간 그래프에서 멈춰 있었다).
    // 5초 폴링은 하지 않는다(테스트베드 조회 부하) — 내용이 같으면 탭이 다시 그리지 않는다
    const first = ctx.metricsAt == null;                      // 처음 그릴 때는 탭이 이미 읽고 있다
    const closedNow = !first && !!inc.closed_at && ctx.closedSeen !== inc.closed_at;
    if (first || closedNow || (ctx.live && Date.now() - ctx.metricsAt >= METRICS_LIVE_MS())) {
      if (!first) tabs.refresh();
      ctx.metricsAt = Date.now();
    }
    ctx.closedSeen = inc.closed_at || null;
    ctx.last = sig;
  };
  await draw();
  every(g, 3000, () => (document.hidden ? null : draw()));       // 창이 가려졌으면 건너뛴다(복구 확인 중 조회 부하)
  // 실행기 연결 상태(W13b d·e) — 하트비트는 사건을 바꾸지 않아 위 신호로는 다시 그려지지 않는다. 승인 대기·실행 대기 카드의 그 칸만 10초마다 갈아 끼운다
  every(g, 10000, async () => {
    const slot = document.getElementById("executor-slot");
    if (!slot || document.hidden || ctx.drafting) return;
    let card;
    try { card = await api(`/incidents/${encodeURIComponent(id)}/card`); } catch { return; }      // 표시용 — 실패하면 다음 주기에
    if (g !== gen) return;
    const now = document.getElementById("executor-slot");
    if (now) now.replaceChildren(...executorNotice(card));
  });
}

/** 해결된 사건(조치가 통했거나 조치가 필요 없어 닫힘)의 '회고·후속 조치 열기' — 목업은 해결됨 상태에서만 보인다. */
function followBtn(inc) {
  const done = inc.progress === "closed" || (inc.workflow && inc.workflow.status === "closed");
  if (!(done && GOOD_CLOSURES.has(inc.closure))) return null;
  return h("a", { class: "follow-btn", id: "open-follow", href: `#/post?inc=${encodeURIComponent(inc.id)}&tab=retro`, text: "회고·후속 조치 열기" });
}

const METRICS_LIVE_MS = () => globalThis.SERO_METRICS_LIVE_MS || 30000;      // 실행~지켜보기 동안 지표 탭을 다시 읽는 간격(시험은 줄여 쓴다)

const hhmm = (v) => (v ? new Date(v).toLocaleTimeString("ko-KR", { hour12: false, hour: "2-digit", minute: "2-digit" }) : "");

/** 흐름 칩에 쓰는 시각 — 알럿 시작·사건 생성·에이전트 조사 시작(실제 사건 이벤트만). */
export function flowTimes(tl) {
  const at = (type) => (tl.items.find((i) => i.type === type) || {}).at || null;
  return { alert: tl.starts_at || at("alert.started"), incident: at("incident.created"), agent: at("run.started") };
}

/** 머리 — 목업 배치: ← 목록 · ID · 심각도 · 상태 / 큰 제목 / 서비스 · 시작 · 경과 / 흐름 칩. 목업에 없는 메타(워크플로 노드·발화 구성원)는 툴팁으로만. */
export function elapsedText(inc, clock) {
  if (!inc.starts_at) return "—";
  if (!clock) return inc.closed_at ? fmt.elapsed(inc.starts_at, inc.closed_at) : "—";
  const end = clock.ended || inc.closed_at ? Date.parse(clock.ended || inc.closed_at) : Date.now() + clock.skew;
  return fmt.dur((end - Date.parse(inc.starts_at)) / 1000);
}

export function detailHead(inc, flow, clock) {
  const wf = inc.workflow || {};
  const chips = flow ? [flow.alert && `알럿 발화 ${hhmm(flow.alert)}`, flow.incident && `사건 생성 ${hhmm(flow.incident)}`, flow.agent && `에이전트 조사 시작 ${hhmm(flow.agent)}`].filter(Boolean) : [];
  return h("div", null,
    h("div", { class: "dh-row" }, h("a", { class: "back", href: "#/", text: "← 목록" }), h("span", { class: "id", text: inc.id }), sevChip(inc.severity, inc.severity_assessment), statusChip(inc)),
    h("h2", { class: "dh-title", id: "dh-title", title: `${inc.raw_alert || inc.alert || ""}${inc.raw_alert && inc.alert && inc.raw_alert !== inc.alert ? ` (정규 이름 ${inc.alert})` : ""} · 발화 구성원 ${inc.firing ?? "—"} · ${wf.node ? `워크플로 노드 ${wf.node}` : "워크플로 없음(장부만)"}`, text: inc.summary || inc.title || inc.raw_alert || inc.alert || "—" }),
    h("div", { class: "dh-meta", id: "dh-meta", text: `${inc.service || "—"} · 시작 ${hhmm(inc.starts_at) || "—"} · 경과 ${elapsedText(inc, clock)}` }),
    chips.length ? h("div", { class: "dh-flow", id: "dh-flow" }, chips.flatMap((t, i) => [h("span", { class: "fc", text: t }), i < chips.length - 1 ? h("span", { text: "→" }) : null])) : null);
}

/** 진행 단계 한 줄 + 에이전트 토큰 게이지(목업: 단계 막대 옆 200px). */
export function stepRow(inc) {
  const t = inc.tokens;
  let gauge = null;
  if (t && t.budget) {
    const r = t.used / t.budget;
    gauge = h("div", { class: "gauge", title: `${t.used} / ${t.budget}` },
      h("div", { class: "g-line small muted" }, h("span", { text: "에이전트 토큰" }), h("span", { class: "mono", text: `${Math.round(t.used / 1000)}k / ${Math.round(t.budget / 1000)}k` })),
      h("div", { class: "track" }, h("div", { class: `fill ${r >= 1 ? "bad" : r >= 0.9 ? "warn" : ""}`, style: `width:${Math.min(100, r * 100)}%` })),
      h("div", { class: "g-note", text: r >= 0.9 ? "한도에 가까워요" : r >= 0.7 ? "절반을 넘었어요" : "예산 안에서 쓰는 중" }));
  }
  return h("div", { class: "step-row" }, stepper(inc.stages || []), gauge);
}

export function stepper(stages) {
  if (!stages.length) return h("div", { class: "stepper-empty" });
  return h("ol", { class: "stepper", "aria-label": "처리 단계" }, stages.map((s, i) =>
    h("li", { class: "step", "data-state": s.state, "data-key": s.key, style: "list-style:none" },
      h("div", { class: "bar" }), h("div", { class: "lbl", text: s.label, title: `${i + 1}단계` }))));
}

/** 긴 요약은 3줄로 접고 '더 보기' 로 펼친다 — 글자는 textContent 로만 넣는다. */
function summaryText(text) {
  const p = h("span", { class: "diag-summary clamp", text });
  if (String(text).length <= 160) return p;
  const btn = h("button", { type: "button", class: "linkish", "aria-expanded": "false", text: "더 보기" });
  btn.addEventListener("click", () => {
    const open = p.classList.toggle("clamp");
    btn.textContent = open ? "더 보기" : "접기";
    btn.setAttribute("aria-expanded", open ? "false" : "true");
  });
  return h("span", null, p, " ", btn);
}

/** 진단 요약 — 서버가 만든 고정 5줄(원인(확신)/근거/배제/조치/모르는 것)이면 줄마다 라벨과 내용을 나눠 글자로만 그린다. 5줄 형식이 아니면 예전 요약 그대로. */
function summaryLines(text) {
  const rows = String(text || "").split("\n");
  const labels = ["원인(확신)", "근거", "배제", "조치", "모르는 것"];
  if (rows.length !== 5 || !rows.every((r, i) => r.startsWith(`${labels[i]}: `))) return summaryText(text || "—");
  return h("div", { class: "diag-lines", id: "diag-lines" }, rows.map((r, i) =>
    h("div", { class: "diag-line", "data-label": labels[i] }, h("b", { text: `${labels[i]}  ` }), h("span", { text: r.slice(labels[i].length + 2) }))));
}

/** '상세 진단' — 서버가 준 문서 링크(diagnosis_doc.href)를 눌렀을 때 글자(textContent)로만 보여 준다. */
function docLink(inc) {
  const doc = inc.diagnosis_doc;
  if (!doc || !doc.href) return null;
  const box = h("pre", { class: "diag-doc", id: "diag-doc", hidden: true });
  const btn = h("button", { type: "button", class: "linkish", id: "diag-doc-btn", "aria-expanded": "false", text: "상세 진단" });
  btn.addEventListener("click", async () => {
    if (!box.hidden) { box.hidden = true; btn.setAttribute("aria-expanded", "false"); return; }
    try { box.textContent = await apiText(doc.href); } catch (e) { box.textContent = `상세 진단을 불러오지 못했어요: ${e.message}`; }
    box.hidden = false; btn.setAttribute("aria-expanded", "true");
  });
  return h("div", null, btn, box);
}

export function diagCard(inc, tiles = []) {
  const d = inc.diagnosis;
  const f = (t) => (UNIT_FMT[t.m.unit] || String)(t.v);
  const rp = inc.resolved_pending;
  return h("section", { class: "card", "aria-label": "현재 상태" }, h("h3", { text: "현재 상태" }),
    rp ? h("div", { class: "notice info", id: "resolved-pending", text: `알럿은 해제됐지만 원인(${rp.cause || "확정 원인"})이 남아 있어 승인 대기를 유지해요 · 유예 종료 ${hhmm(rp.until)} (조회 시점 남은 ${fmt.dur(rp.remaining_s)})` }) : null,
    h("dl", { class: "kv" },
      h("dt", { text: "진단" }), h("dd", { text: d ? d.cause || "원인 미정" : "아직 없음" }),          // 상태(confirmed 등)는 아래 요약에 이미 있다 — 한 곳에만
      h("dt", { text: "요약" }), h("dd", null, summaryLines((d && d.summary) || inc.summary || "—"), docLink(inc))),
    tiles.length ? h("div", { class: "tiles", id: "state-tiles" }, tiles.map((t) => {
      const over = t.m.limit && t.v > t.m.limit;
      return h("div", { class: "tile", "data-panel": t.m.panel }, h("div", { class: "small muted", text: t.label }), h("div", { class: "tv", style: over ? "color:#FF8A8A" : "", text: f(t) }));
    })) : null);
}
