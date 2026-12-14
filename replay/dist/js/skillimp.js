/* S.E.R.O 콘솔 — 실행 이력 기반 개선 탭: 자동 개선 루프 7단계 · KPI · 버전별 성공률 차트 · 개선 제안(변경 제안=PR 초안) · 실행 이력 표.
   수치는 모두 이벤트 저장소·사건 장부에서 센 것이다(목업의 예시 숫자 없음). 개선 제안은 즉시 반영되지 않고 변경 제안으로만 올라간다. */
import { api } from "./api.js";
import { nameOrAsk } from "./card.js";
import { diffBox } from "./skillver.js";
import { errorBox, fmt, h, link, pct } from "./ui.js";

const KC = { missing_check: "#8DBBFF", wrong_branch: "#B9A6FF", failed_action: "#FF8A8A", unnecessary_query: "#7BE0C6", premature_closure: "#FFB26B", insufficient_action: "#FFB26B" };
const RES = { success: ["성공", "#7BE0C6"], failed: ["실패", "#FF8A8A"], running: ["진행 중", "#8DBBFF"] };
const PST = { open: ["#8DBBFF", "rgba(110,168,254,.16)", "변경 제안 가능"], requested: ["#FFB26B", "rgba(255,169,77,.16)", "변경 제안 대기"], applied: ["#7BE0C6", "rgba(91,200,175,.16)", "반영됨"], dismissed: ["#A9B4C3", "rgba(147,160,178,.16)", "반려됨"] };
const mins = (s) => (s == null ? "—" : s < 90 ? `${Math.round(s)}초` : `${(s / 60).toFixed(1)}분`);
const sign = (d, f) => (d == null ? null : `${d > 0 ? "+" : d < 0 ? "−" : ""}${f(Math.abs(d))}`);

export async function renderImprovement(ctx, it, ver, body, alive) {
  let imp, runs;
  try { [imp, runs] = await Promise.all([api(`/skills/${encodeURIComponent(it.skill_id)}/improvement`), api(`/skills/${encodeURIComponent(it.skill_id)}/runs?limit=50`)]); } catch (e) { if (alive()) body.replaceChildren(errorBox(e)); return; }
  if (!alive()) return;
  const note = h("div", { class: "notice", id: "sk-imp-note", hidden: true, role: "status" });
  const say = (text, bad) => { note.hidden = false; note.className = `notice ${bad ? "bad" : "ok"}`; note.textContent = text; };
  const act = async (kind, payload, ok) => {
    const by = await nameOrAsk();
    if (!by) { say("이름을 입력해야 해요", true); return; }
    const opts = { method: "POST", body: { ...payload, by } };
    try { const r = await (kind === "requests" ? api(`/skills/${encodeURIComponent(it.skill_id)}/improvement/requests`, opts) : api(`/skills/${encodeURIComponent(it.skill_id)}/improvement/dismiss`, opts)); ctx.st.impNote = ok(r); await ctx.refresh(); }
    catch (e) { say(`${e.message}${e.detail && e.detail.code ? ` (${e.detail.code})` : ""}`, true); }
  };

  const steps = h("section", { class: "card", id: "sk-steps" }, h("h3", { text: "자동 개선 루프" }),
    h("div", { class: "muted small", text: "실행 이력이 쌓이면 에이전트가 환경·코드 변화에 맞춰 수정안을 만들고, 퇴행 시험으로 검증한 뒤 사람이 승인해요." }),
    h("div", { class: "sk-steps" }, imp.steps.map((s, i) => h("div", { class: `sk-step ${s.state}`, "data-step": i, "data-state": s.state }, h("div", { class: "sk-bar" }), h("div", { class: "sk-sl", text: s.label }), h("div", { class: "muted small", text: s.sub })))));

  const tot = runs.total, dl = runs.delta || {};
  const kpi = (label, value, d, fmtD) => h("div", { class: "sk-kpi" }, h("div", { class: "muted small", text: label }), h("div", { class: "sk-kv", text: value }),
    d != null && dl.from_version ? h("div", { class: "small", style: `color:${d === 0 ? "#93A0B2" : "#7BE0C6"}`, text: `v${dl.from_version} 대비 ${sign(d, fmtD)}` }) : null);
  const kpis = runs.count ? h("div", { class: "sk-two" },
    h("section", { class: "card sk-kpis", id: "sk-kpis" },
      kpi("성공률", pct(tot.success_rate), dl.success_rate, (x) => `${Math.round(x * 100)}%p`), kpi("평균 복구 시간", mins(tot.mttr_s), dl.mttr_s, mins),
      kpi("사람 수정률", pct(tot.modified_rate), dl.modified_rate, (x) => `${Math.round(x * 100)}%p`), kpi("반려율", pct(tot.rejected_rate), dl.rejected_rate, (x) => `${Math.round(x * 100)}%p`)),
    h("section", { class: "card", id: "sk-trend" }, h("h3", { text: "버전별 성공률" }),
      h("div", { class: "sk-bars" }, runs.versions.map((v) => h("div", { class: "sk-barcol", "data-ver": v.version },
        h("span", { class: "mono small", text: v.success_rate == null ? "—" : pct(v.success_rate) }),
        h("div", { class: "sk-barfill", style: `height:${Math.round((v.success_rate || 0) * 100)}px${v.success_rate == null ? ";background:#2A3441" : ""}` }),
        h("div", { class: "small" }, h("div", { text: `v${v.version}` }), h("div", { class: "muted", style: "font-size:11px", text: `n=${v.n} · ${mins(v.mttr_s)}` }))))))) : null;

  const cards = imp.proposals.map((p) => {
    const [c, bg, label] = PST[p.status] || PST.open;
    const plan = p.plan;
    return h("section", { class: "card sk-prop", "data-bundle": p.id, "data-status": p.status },
      h("div", { class: "sk-ph" }, h("b", { style: `color:${KC[p.kind] || "#93A0B2"}`, text: p.kind_label }), h("span", { class: "pill2 sk-tag", style: `color:${c};background:${bg}`, text: label })),
      h("div", { class: "sk-pt", text: p.title }), p.why ? h("div", { class: "sk-pw", text: p.why }) : null, p.summary && p.summary !== p.why ? h("div", { class: "muted small mono", text: p.summary }) : null,
      h("div", { class: "sk-evs" }, p.evidence.map((e) => (/^[A-Za-z0-9._:-]+$/.test(e) ? h("a", { class: "sk-ev", href: `#/incidents/${encodeURIComponent(e)}`, text: e }) : h("span", { class: "sk-ev", text: e }))),
        h("span", { class: "sk-ev", text: `사건 ${p.frequency}건 · 근거 ${p.evidence_level === "sufficient" ? "충분" : "부족"}` })),
      plan && plan.diff.length ? diffBox(plan.diff) : null,
      h("div", { class: "sk-plan small" },
        plan ? h("span", { class: "muted", text: plan.status === "draft" ? `수정안 ${plan.new_version ? `v${plan.new_version}` : ""} · 변경 등급 ${plan.grade || "—"}${plan.regression ? ` · ${plan.regression.label} ${plan.regression.targets}건` : ""}` : `수정안 없음 — ${plan.reason || plan.status}` })
          : h("span", { class: "muted", text: p.evidence_level === "sufficient" ? "수정안을 만들지 못했어요" : "근거가 더 쌓이면 수정안을 만들어요" }),
        p.status === "open" ? h("span", { class: "sk-btns" },
          h("button", { class: "primary", "data-act": "request", disabled: plan && plan.status === "draft" ? null : true, onclick: () => act("requests", { bundle_id: p.id }, (r) => `변경 제안(PR 초안 ${r.pr_id})을 만들었어요. 팀 리드가 승인하기 전에는 지금 스킬이 그대로예요.`), text: "변경 제안으로 올리기" }),
          h("button", { "data-act": "dismiss", onclick: () => act("dismiss", { bundle_id: p.id }, () => "반려했어요."), text: "반려" }))
          : p.status === "requested" ? h("span", { class: "muted", text: `PR 초안 ${p.pr ? p.pr.id : ""} · 팀 리드 승인 대기` })
            : p.status === "dismissed" ? h("button", { "data-act": "undo", onclick: () => act("dismiss", { bundle_id: p.id, undo: true }, () => "되돌렸어요."), text: "되돌리기" }) : null));
  });

  const table = runs.count ? h("section", { class: "card", id: "sk-runs" }, h("h3", { text: "실행 이력" }),
    h("div", { class: "scroll-x" }, h("div", { class: "sk-rtab" },
      h("div", { class: "sk-rrow th" }, ["날짜", "사건", "버전", "결과", "복구 시간", "사람 개입"].map((t) => h("span", { text: t }))),
      runs.items.map((r) => h("div", { class: "sk-rrow", "data-incident": r.incident_id },
        h("span", { class: "muted", text: r.at ? fmt.time(r.at) : "—" }), link(`#/incidents/${encodeURIComponent(r.incident_id)}`, r.incident_id, "mono"), h("span", { text: `v${r.version}` }),
        h("span", { style: `color:${RES[r.result][1]}`, title: r.closure ? `종결: ${r.closure}` : "", text: RES[r.result][0] }), h("span", { text: mins(r.mttr_s) }), h("span", { class: "muted", text: r.human }))))),
    runs.truncated ? h("div", { class: "muted small", text: `최근 ${runs.items.length}건만 보여요(전체 ${runs.count}건)` }) : null)
    : h("section", { class: "card muted", id: "sk-runs-empty", text: "아직 이 스킬로 처리한 사건이 없어요. 첫 실행부터 이력을 모으고 개선을 시작해요." });

  const carried = ctx.st.impNote;
  ctx.st.impNote = null;
  if (carried) say(carried, false);
  body.replaceChildren(...[steps, note, kpis, ...(cards.length ? cards : []), !cards.length && runs.count ? h("section", { class: "card muted small", id: "sk-noprop",
    text: `지금 올릴 개선 제안이 없어요${imp.other_routes ? ` (지식·노이즈 항목 ${imp.other_routes}건은 다른 경로로 보냈어요)` : ""}. 패턴이 쌓이면 에이전트가 제안해요.` }) : null,
  ...(imp.warnings || []).map((w) => h("div", { class: "muted small", text: w })), table, h("div", { class: "muted small", text: imp.note })].filter(Boolean));
}
