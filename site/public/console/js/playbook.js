/* S.E.R.O 콘솔 — 팀 AI SRE 플레이북 화면(목업: 조사 워크플로우·검증 규율·가드레일 룰셋·승인 절차 4탭).
   원본은 catalog/playbook.yaml 하나 — 정책 엔진이 읽는 그 파일을 그대로 보여 준다. 규칙 토글은 파일을 바로 바꾸지 않고 변경 제안(PR)을 만든다. */
import { api } from "./api.js";
import { nameOrAsk } from "./card.js";
import { app, gen } from "./runtime.js";
import { errorBox, h } from "./ui.js";

const TABS = [["flow", "조사 워크플로우"], ["ver", "검증 규율"], ["guard", "가드레일 룰셋"], ["appr", "승인 절차"]];
const RISK_COLOR = { low: "#8DBBFF", mid: "#FFB26B", high: "#FF8A8A" };
const AUTO_TEXT = { conditional: "조건부 허용 (과거 사건 재시험 통과 시)", never: "불가" };
let tab = "flow";
let note = { text: "", bad: false };

const mins = (s) => `${Math.round((s / 60) * 10) / 10}분`;

function flow(p) {
  return h("div", { class: "pb-grid" }, p.workflow.stages.map((s, i) => h("section", { class: "card pb-card" },
    h("div", { class: "pb-head" }, h("b", { text: `${i + 1}. ${s.label}` }), h("span", { class: "pb-who", text: s.actor })),
    h("ul", { class: "pb-steps" }, s.steps.map((x) => h("li", { text: x }))),
    h("div", { class: "pb-exit", text: `종료 조건 · ${s.exit}` }))));
}

function verification(p) {
  const v = p.verification;
  return h("section", { class: "card" }, h("h3", { class: "pb-h", text: "검증 규율" }),
    v.rules.map((r) => h("div", { class: "pb-row", "data-rule": r.id },
      h("div", { class: "pb-main" }, h("div", { class: "pb-t", text: r.title }), h("div", { class: "pb-d", text: r.description })),
      h("div", { class: "pb-by", text: r.enforced_by }),
      h("div", { class: "pb-n", style: `color:${r.violations ? "#FFB26B" : r.violations === 0 ? "#7BE0C6" : "#8794A6"}`, title: r.counted ? "" : "이 규율은 위반이 막히는 순간에 기록을 남기지 않아 건수를 세지 않아요",
        text: r.violations == null ? "—" : `위반 ${r.violations}건` }))),
    h("div", { class: "pb-foot", text: `위반 건수는 최근 ${v.window_days}일 기준이에요.` }));
}

function guardrails(p, redraw) {
  const g = p.guardrails;
  const pend = g.rules.filter((r) => r.pending).length;
  const msg = [g.disabled ? `꺼진 규칙 ${g.disabled}개` : null, pend ? `변경 제안 ${pend}건 대기` : null].filter(Boolean).join(" · ");
  const propose = async (r, enabled) => {
    const by = await nameOrAsk();
    if (!by) { note = { text: "이름을 입력해야 변경 제안을 만들 수 있어요", bad: true }; redraw(false); return; }
    try {
      const res = await api("/playbook/changes", { method: "POST", body: { rule_id: r.id, enabled, by } });
      note = { text: `${r.id} ${enabled ? "켜기" : "끄기"} 변경 제안을 만들었어요(${res.pr_id}). 팀 리드가 승인해 반영하기 전에는 지금 규칙이 그대로예요.`, bad: false };
    } catch (e) { note = { text: e.message, bad: true }; }
    redraw(true);
  };
  const toggle = (r) => {
    if (!r.toggleable) return h("span", { class: "pb-tog fixed", text: "필수" });
    if (r.pending) return h("span", { class: "pb-tog", style: "color:#FFB26B", title: `${r.pending.by || "—"} 제안 · ${r.pending.id}`, text: `${r.pending.enabled ? "켜기" : "끄기"} 제안 중` });
    return h("button", { class: "pb-tog", "data-toggle": r.id, style: `color:${r.enabled ? "#7BE0C6" : "#FF8A8A"}`, title: "눌러서 변경 제안을 만들어요 — 바로 바뀌지 않아요",
      onclick: () => propose(r, !r.enabled), text: r.enabled ? "켜짐" : "꺼짐" });
  };
  return h("section", { class: "card" }, h("h3", { class: "pb-h", text: "가드레일 룰셋" }),
    msg ? h("div", { class: "pb-warn", text: `${msg} · 팀 리드 승인 없이 표준안에 반영되지 않아요` }) : null,
    note.text ? h("div", { class: `notice ${note.bad ? "bad" : "ok"}`, id: "pb-note", text: note.text }) : null,
    h("div", { class: "scroll-x" }, h("div", { class: "pb-rules" }, g.rules.map((r) => h("div", { class: "pb-rule", "data-rule": r.id },
      h("span", { class: "mono", text: r.id }), h("span", { class: "muted", text: r.scope }), h("span", { text: r.action }), toggle(r))))),
    h("div", { class: "pb-foot", text: "필수 규칙은 끌 수 없어요. 켜고 끄는 건 변경 제안으로만 해요." }));
}

function approval(p) {
  const a = p.approval;
  const head = ["위험도", "승인자", "첫 호출까지", "무응답 시", "자동 진행"];
  return h("section", { class: "card" }, h("h3", { class: "pb-h", text: "위험도별 승인 절차" }),
    h("div", { class: "scroll-x" }, h("div", { class: "pb-appr" },
      h("div", { class: "pb-arow th" }, head.map((t) => h("span", { text: t }))),
      a.by_risk.map((r) => h("div", { class: "pb-arow", "data-risk": r.risk },
        h("span", { style: `color:${RISK_COLOR[r.risk]};font-weight:700`, text: r.label }),
        h("span", { text: r.approver ? `${r.approver.role} · ${r.approver.name}` : "—" }),
        h("span", { text: mins(r.first_after_s) }),
        h("span", { text: r.escalate.length ? r.escalate.map((e) => `${e.role} ${e.name} ${mins(e.after_s)}`).join(" → ") : "—" }),
        h("span", { class: "pb-auto", text: AUTO_TEXT[r.auto_progress] || r.auto_progress }),
        r.actions.length ? h("span", { class: "pb-acts mono muted", text: `이 위험도의 조치: ${r.actions.join(", ")}` }) : null)))),
    a.unsupported_actions && a.unsupported_actions.actions.length ? h("div", { class: "pb-unsup", "data-unsupported": "1" },
      h("span", { class: "muted", text: `${a.unsupported_actions.label}: ` }),
      h("span", { class: "pb-acts mono muted", text: a.unsupported_actions.actions.join(", ") }),
      h("span", { class: "muted", text: ` — ${a.unsupported_actions.note}` })) : null,
    h("ul", { class: "pb-notes" }, a.notes.map((n) => h("li", { text: n }))),
    h("div", { class: "pb-foot", text: "호출 시간은 승인 요청 뒤 사람 응답이 없는 시간을 재요. 위험도는 조치 등록부의 영향 범위·되돌림 가능 여부로 정해져요." }));
}

export async function renderPlaybook(g) {
  const load = async () => {
    try { return await api("/playbook"); } catch (e) { if (g === gen) app.replaceChildren(errorBox(e)); return null; }
  };
  let p = await load();
  if (!p || g !== gen) return;
  const draw = async (reload) => {
    if (reload) { p = (await load()) || p; if (g !== gen) return; }
    const body = h("div", { class: "stack", id: "pb-body" }, { flow, ver: verification, guard: (x) => guardrails(x, draw), appr: approval }[tab](p));
    const bar = h("div", { class: "tabs pills", role: "tablist" }, TABS.map(([k, label]) => h("button", { role: "tab", "data-tab": k, "aria-selected": String(tab === k),
      onclick: () => { tab = k; draw(false); }, text: label })));
    app.replaceChildren(
      h("div", { class: "stack" },
        h("section", { class: "card" },
          h("div", { class: "pb-title" }, h("h3", { text: `${p.title} v${p.version}` }), h("span", { class: "muted small", text: "개정은 팀 리드 승인 후 정책 엔진과 에이전트 하네스에 반영돼요" })), bar),
        body));
  };
  await draw(false);
}
