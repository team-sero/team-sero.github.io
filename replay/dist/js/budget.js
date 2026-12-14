/* S.E.R.O 콘솔 — 토큰 예산(W8a). 목업: 사건 칩 → 사건당 토큰 예산(프로필 칩·사용 게이지·단계별 막대·절감 줄) + 예산 통제 정책. 숫자는 모두 기록에서 센 값이다. */
import { api } from "./api.js";
import { app, every, gen } from "./runtime.js";
import { errorBox, fmt, h, sevChip } from "./ui.js";
import { incidentChips } from "./post.js";

const K = (n) => `${Math.round(n / 1000)}K`;
const N = (n) => Number(n).toLocaleString("en-US");
const state = (pct, none) => (none ? ["예산 기록 없음", "#8794A6"] : pct >= 100 ? ["한도 도달 · 에이전트 중단", "#FF8A8A"] : pct >= 90 ? ["90% 경고", "#FFB26B"] : ["정상", "#7BE0C6"]);

function usageCard(o, row, prof, go) {
  const cap = prof.incident_budget, used = row.tokens, pct = Math.min(100, Math.round((used / cap) * 100));
  const [st, color] = state((used / cap) * 100, !row.recorded);
  const chips = h("div", { class: "chips", role: "group", "aria-label": "예산 프로필" }, o.profiles.map((p) => h("button", { type: "button", "data-profile": p.key, "aria-pressed": String(p.key === prof.key),
    title: p.active ? "지금 서버 설정값" : "서버 설정의 배수 — 이 사건 사용량을 그 한도에 견줘 봐요", onclick: () => go({ profile: p.key === "std" ? "" : p.key }), text: `${p.label} · ${K(p.incident_budget)}` })));
  const stages = Object.entries(row.stages).sort((a, b) => b[1] - a[1]), sum = stages.reduce((a, [, v]) => a + v, 0);
  const label = (k) => (o.stages.find((s) => s.key === k) || { label: k }).label;
  const bars = stages.length ? stages.map(([k, v]) => h("div", { class: "bd-bar", "data-stage": k }, h("div", { class: "bd-line" }, h("span", { text: label(k) }),
    h("span", { class: "mono", text: `${N(v)} · ${sum ? Math.round((v / sum) * 100) : 0}%` })),
    h("div", { class: "bd-track" }, h("i", { style: `width:${Math.min(100, Math.round((v / cap) * 100))}%` })))) : [h("div", { class: "muted small", text: "단계별 사용 기록이 없어요" })];
  const cand = o.candidates.find((c) => (c.kind === "cause" && c.key === row.cause) || (c.kind === "alert" && c.key === row.title));
  const s = o.saving;
  const saved = row.route === "skill" ? (s.comparable ? `런북 스킬로 풀었어요 — 스킬 없이 푼 사건 평균 ${N(s.agent_mean)} 토큰 대비 ${s.saved_pct >= 0 ? `약 ${s.saved_pct}% 절감` : `${-s.saved_pct}% 더 썼어요`}` : "런북 스킬로 풀었어요 — 스킬 없이 푼 사건이 없어 절감률은 비교할 수 없어요")
    : row.route === "agent" ? `스킬 없이 에이전트가 풀었어요${cand ? ` — 같은 ${cand.kind === "cause" ? "원인" : "알럿"}으로 ${cand.count}건${cand.repeat ? "(반복)" : ""}, 스킬화 후보예요` : ""}` : "스킬 선택 기록이 없어요";
  return h("section", { class: "card bd-card", id: "bd-usage" }, h("h3", { class: "bd-h", text: "사건당 토큰 예산" }), chips,
    prof.active ? null : h("div", { class: "muted small", style: "margin-top:6px", text: `미리보기예요 — 실제 한도는 지금 설정값(표준 ${N(o.base_budget)})이에요.` }),
    h("div", { class: "bd-big" }, h("span", { class: "bd-used", id: "bd-used", text: N(used) }), h("span", { class: "muted", text: `/ ${N(cap)} · ${row.recorded ? Math.round((used / cap) * 100) : 0}%` }), h("span", { class: "bd-st", id: "bd-state", style: `color:${color}`, text: st })),
    h("div", { class: "bd-track tall" }, h("i", { style: `width:${pct}%;background:${color}` })),
    used === 0 && row.recorded ? h("div", { class: "muted small", text: "이 사건은 LLM 토큰을 쓰지 않았어요(스킬 캐시 경로)." }) : null,
    h("div", { style: "margin-top:12px" }, bars),
    h("div", { class: "bd-saved", id: "bd-saved", text: saved }));
}

function policyCard(o) {
  return h("section", { class: "card bd-card", id: "bd-policy" }, h("h3", { class: "bd-h", text: "예산 통제 정책" }),
    o.policy.map((p) => h("div", { class: "bd-pol" }, h("span", { class: "bd-k", text: p.k }), " · ", p.v)));
}

function stageCard(o) {
  const total = o.stages.filter((s) => s.in_budget).reduce((a, s) => a + s.tokens, 0), max = Math.max(1, ...o.stages.map((s) => s.tokens));
  return h("section", { class: "card bd-card", id: "bd-stages" }, h("h3", { class: "bd-h", text: `단계별 사용량 — 최근 ${o.days}일, 사건 ${o.incident_count}건` }),
    o.stages.length ? o.stages.map((s) => h("div", { class: "bd-bar", "data-stage": s.key }, h("div", { class: "bd-line" }, h("span", { text: s.label }),
      h("span", { class: "mono", text: `${N(s.tokens)}${s.in_budget && total ? ` · ${Math.round((s.tokens / total) * 100)}%` : ""}` })), h("div", { class: "bd-track" }, h("i", { style: `width:${Math.round((s.tokens / max) * 100)}%` }))))
      : h("div", { class: "muted small", text: "이 구간에 단계별 사용 기록이 없어요" }),
    h("div", { class: "muted small", style: "margin-top:8px", text: `예산 안 합계 ${N(total)} 토큰. 대화·회고 작성은 사건 예산과 따로 세요.${o.unrecorded ? ` 예산 기록이 없는 사건 ${o.unrecorded}건은 뺐어요.` : ""}` }));
}

function savingCard(o) {
  const s = o.saving;
  const cell = (label, v, sub) => h("div", { class: "bd-cell" }, h("div", { class: "muted small", text: label }), h("div", { class: "bd-num", text: v }), h("div", { class: "muted small", text: sub }));
  return h("section", { class: "card bd-card", id: "bd-saving" }, h("h3", { class: "bd-h", text: "스킬 절감 — 스킬을 쓴 사건 vs 쓰지 않은 사건" }),
    h("div", { class: "bd-cells" }, cell("스킬 사용 사건", s.skill_incidents ? `${N(s.skill_mean)}` : "—", `${s.skill_incidents}건 · 사건당 평균 토큰`),
      cell("스킬 미사용 사건", s.agent_incidents ? `${N(s.agent_mean)}` : "—", `${s.agent_incidents}건 · 사건당 평균 토큰`),
      cell("절감", s.comparable ? `${s.saved_pct}%` : "—", s.comparable ? `약 ${N(s.saved_tokens)} 토큰 아낌` : "비교할 수 없어요")),
    s.note ? h("div", { class: "muted small", style: "margin-top:8px", text: s.note }) : null);
}

function candidateCard(o) {
  return h("section", { class: "card bd-card", id: "bd-cands" }, h("h3", { class: "bd-h", text: "스킬화 후보 — 스킬 없이 에이전트가 푼 사건" }),
    o.candidates.length ? o.candidates.map((c) => h("div", { class: "bd-cand", "data-key": c.key }, h("span", { class: "mono", text: c.key }),
      h("span", { class: "muted small", text: c.kind === "cause" ? "원인" : "알럿" }), c.repeat ? h("span", { class: "rt-tag", text: `반복 ${c.count}건` }) : h("span", { class: "muted small", text: "1건" }),
      h("span", { class: "muted small", text: c.tokens_mean != null ? `평균 ${N(c.tokens_mean)} 토큰` : "예산 기록 없음" }), h("span", { class: "bd-links" }, c.incidents.map((i) => h("a", { href: `#/incidents/${encodeURIComponent(i)}`, class: "mono", text: i })))))
      : h("div", { class: "empty", text: "스킬 없이 푼 사건이 없어요" }),
    h("div", { class: "muted small", style: "margin-top:8px" }, "후보는 런북으로 올려 스킬로 만들 수 있어요 — ", h("a", { href: "#/skills", text: "런북·스킬로 가기" })));
}

export async function renderBudget(params, g) {
  const days = Math.min(365, Math.max(1, Number(params.get("days")) || 30)), until = params.get("until") || "";
  const host = h("div", { class: "stack" });
  app.replaceChildren(host);
  const draw = async () => {
    let o;
    try { o = await api(`/budget/overview?days=${days}${until ? `&until=${encodeURIComponent(until)}` : ""}`); } catch (e) { if (g === gen) host.replaceChildren(errorBox(e)); return; }
    if (g !== gen) return;
    const go = (change) => { const p = new URLSearchParams(location.hash.split("?")[1] || ""); for (const [k, v] of Object.entries(change)) v ? p.set(k, v) : p.delete(k); location.hash = `#/budget?${p}`; };
    if (!o.incidents.length) { host.replaceChildren(h("section", { class: "card", id: "bd-empty" }, h("div", { class: "empty", text: `최근 ${days}일 안에 시작한 사건이 없어요` })), policyCard(o)); return; }
    const id = o.incidents.some((x) => x.id === params.get("inc")) ? params.get("inc") : o.incidents[0].id;
    const row = o.incidents.find((x) => x.id === id);
    const prof = o.profiles.find((p) => p.key === params.get("profile")) || o.profiles.find((p) => p.active) || o.profiles[0];
    host.replaceChildren(
      h("section", { class: "card", id: "bd-top" }, incidentChips(o.incidents, id, (x) => go({ inc: x })), h("div", { class: "rt-title" }, `${row.id} · ${row.title}`, " ", sevChip(row.severity)),
        h("div", { class: "muted small", text: `${row.service || "—"} · 시작 ${fmt.time(row.starts_at)} · ${row.closed_at ? `종료 ${fmt.time(row.closed_at)}` : row.closure ? `종결 ${row.closure}` : "진행 중"}` })),
      h("div", { class: "bd-row" }, usageCard(o, row, prof, go), policyCard(o)),
      stageCard(o), h("div", { class: "bd-row" }, savingCard(o), candidateCard(o)));
  };
  await draw();
  every(g, 10000, () => (document.hidden ? null : draw()));
}
