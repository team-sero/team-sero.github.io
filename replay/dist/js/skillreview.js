/* S.E.R.O 콘솔 — 변환 결과 검토 탭: 원문 마크다운(줄 번호) ↔ 스킬 스키마 필드(태그 4종) + 검증 4종 + 승인/반려.
   필드를 누르면 원문 줄이 강조된다. 값·줄 범위는 서버(변환 기록·런북 파서)가 정한 그대로. */
import { APPROVER_KEY, api, store } from "./api.js";
import { nameOrAsk } from "./card.js";
import { errorBox, fmt, h } from "./ui.js";

export const ORIGIN = { source: ["원문 추출", "#7BE0C6", "rgba(91,200,175,.14)"], agent: ["에이전트 보완", "#FFB26B", "rgba(255,169,77,.16)"], review: ["검토 필요", "#FF8A8A", "rgba(255,107,107,.16)"], code: ["코드 연동", "#8DBBFF", "rgba(110,168,254,.16)"] };
const SYM = { ok: ["✓", "#7BE0C6"], warn: ["!", "#FFB26B"], fail: ["✕", "#FF8A8A"], pending: ["…", "#93A0B2"] };
const range = (f) => (f.line_start > 0 ? `원문 L${f.line_start}${f.line_end > f.line_start ? `–L${f.line_end}` : ""}` : "원문에 없음");

/** 승인/반려 줄 — 변환 검토와 '버전과 승인' 탭이 같이 쓴다. ``after`` 는 끝난 뒤(다시 불러오기). */
export function decisionBar(ctx, skillId, version, d, after, label = "검토 완료 · 승인") {
  const msg = h("div", { class: "notice", id: "sk-dec-msg", hidden: true, role: "status" });
  // 역할: role_map 에 있는 검토자는 서버가 역할을 정하므로 보내지 않는다. 목록에 없는 이름은 기본값 없이 직접 고른다(고르기 전에는 승인 버튼 비활성) — 최고 역할을 자기 신고로 기본 선택하지 않는다.
  const role = d.roles && d.roles.length ? h("select", { id: "sk-role", "aria-label": "검토자 역할", title: `이 변경 등급(${d.grade})을 승인할 수 있는 역할 — 목록에 없는 이름일 때만 직접 고르세요` }, [h("option", { value: "", text: "역할 선택…" }), ...d.roles.map((r) => h("option", { value: r, text: `역할 ${r}` }))]) : null;
  const known = () => (d.known_reviewers || []).includes(store.get(APPROVER_KEY, localStorage).trim());
  const approve = h("button", { class: "primary", id: "sk-approve", onclick: () => send("approve"), text: label });
  const sync = () => { if (role) { role.hidden = known(); approve.disabled = !known() && !role.value; } };
  if (role) role.addEventListener("change", sync);
  const send = async (decision) => {
    const by = await nameOrAsk();
    if (!by) { msg.hidden = false; msg.className = "notice bad"; msg.textContent = "이름을 입력해야 해요"; return; }
    const sendRole = role && !(d.known_reviewers || []).includes(by) ? role.value : "";
    if (decision === "approve" && role && !(d.known_reviewers || []).includes(by) && !sendRole) { sync(); msg.hidden = false; msg.className = "notice bad"; msg.textContent = "역할을 선택해 주세요"; return; }
    try {
      const r = await api(`/skills/${encodeURIComponent(skillId)}/${encodeURIComponent(version)}/decision`, { method: "POST", body: { by, decision, deploy: decision === "approve", ...(sendRole ? { role: sendRole } : {}) } });
      await after(decision === "approve" ? `승인했어요${r.deployed.length ? ` — ${r.deployed.join(", ")} 에 배포됐어요. 이제 에이전트가 이 스킬을 쓸 수 있어요.` : "."}` : "반려했어요.", false);
    } catch (e) { msg.hidden = false; msg.className = "notice bad"; msg.textContent = `${e.message}${e.detail && e.detail.code ? ` (${e.detail.code})` : ""}`; }
  };
  sync();
  return h("div", { class: "sk-dec" },
    d.forced_replay || d.replay_required ? h("div", { class: "muted small", text: `승인 전에 샌드박스 재시험 통과가 필요해요${d.forced_replay ? ` — ${d.forced_replay}` : ` (변경 등급 ${d.grade})`}. 작성자(${d.created_by || "—"}) 본인은 승인할 수 없어요.` }) : null,
    h("div", { class: "sk-btns" }, role, approve, h("button", { id: "sk-reject", onclick: () => send("reject"), text: "반려" })), msg);
}

export async function renderReview(ctx, it, ver, body, alive) {
  let v;
  try { v = await api(`/skills/${encodeURIComponent(it.skill_id)}/${encodeURIComponent(ver)}/conversion`); } catch (e) { if (alive()) body.replaceChildren(errorBox(e)); return; }
  if (!alive()) return;
  let hl = null;
  const lines = h("div", { class: "sk-src", id: "sk-src" });
  const fields = h("div", { class: "sk-fields", id: "sk-fields" });
  const paint = () => {
    const f = v.fields.find((x) => x.id === hl);
    lines.replaceChildren(...[...v.source.lines.map((l) => {
      const on = !!f && f.line_start > 0 && l.n >= f.line_start && l.n <= f.line_end;
      return h("div", { class: `sk-line${on ? " hot" : ""}`, "data-n": l.n }, h("span", { class: "sk-n", text: l.n }), h("span", { class: `sk-t${l.t.startsWith("#") ? " h" : ""}`, text: l.t }));
    }), v.source.truncated ? h("div", { class: "muted small", text: "… 긴 문서라 앞부분만 보여요" }) : null].filter(Boolean));
    fields.replaceChildren(...v.fields.map((x) => {
      const [lab, c, bg] = ORIGIN[x.origin];
      return h("button", { class: `sk-field${hl === x.id ? " sel" : ""}`, "data-field": x.id, "data-origin": x.origin, onclick: () => { hl = hl === x.id ? null : x.id; paint(); if (hl && x.line_start) { const el = lines.querySelector(".sk-line.hot"); if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" }); } } },
        h("span", { class: "sk-fh" }, h("span", { class: "muted", text: x.section }), h("b", { text: x.label }), h("span", { class: "pill2 sk-tag", style: `color:${c};background:${bg}`, text: lab })),
        h("span", { class: "sk-val", text: x.value }), h("span", { class: "sk-src-ref", text: range(x) }), x.note ? h("span", { class: "sk-note", text: x.note }) : null);
    }));
  };
  paint();
  const s = v.source;
  const checks = h("section", { class: "card", id: "sk-checks" }, h("h3", { text: "검증 결과" }),
    v.checks.map((c) => h("div", { class: "sk-check", "data-check": c.key, "data-status": c.status },
      h("span", { class: "sk-sym", style: `color:${SYM[c.status][1]}`, text: SYM[c.status][0] }),
      h("span", { class: "sk-ct" }, h("b", { text: c.label }), ` — ${c.detail}`, (c.items || []).length ? h("ul", { class: "sk-ci" }, c.items.map((t) => h("li", { text: t }))) : null),
      c.key === "sandbox" && c.can_run ? h("button", { id: "sk-qualify", onclick: async (e) => {
        e.target.disabled = true; e.target.textContent = "재시험 중…";
        try { await api(`/qualify/${encodeURIComponent(it.skill_id)}/${encodeURIComponent(ver)}`, { method: "POST", body: { repeats: 1, actor: "console-qualify" } }); ctx.go({}); }
        catch (er) { e.target.disabled = false; e.target.textContent = "샌드박스 재시험 실행"; e.target.title = er.message; body.prepend(errorBox(er)); }
      }, text: c.status === "pending" ? "샌드박스 재시험 실행" : "다시 돌리기" }) : null)),
    decisionPart(ctx, it, ver, v));
  body.replaceChildren(
    h("div", { class: "sk-meta muted small", text: [s.filename ? `업로드 ${s.filename}` : `원천 런북 ${s.runbook_id || "—"}${s.revision ? `@${String(s.revision).slice(0, 8)}` : ""}`, s.uploaded_by ? `올린 사람 ${s.uploaded_by}` : null, s.uploaded_at ? fmt.time(s.uploaded_at) : null,
      s.normalized ? "원문을 런북 형식으로 정규화해 읽었어요(줄 번호는 올린 원문 기준)" : null, s.masked_lines ? `비밀값이 있는 ${s.masked_lines}줄은 가렸어요` : null].filter(Boolean).join(" · ") }),
    h("div", { class: "sk-split" },
      h("section", { class: "card sk-pane" }, h("h3", { text: "원문 마크다운" }), lines),
      h("section", { class: "card sk-pane" }, h("h3", { text: "스킬 스키마" }), h("div", { class: "muted small", id: "sk-summary", text: `${v.summary} · 항목을 누르면 원문 위치가 강조돼요` }), fields)),
    checks);
}

function decisionPart(ctx, it, ver, v) {
  const d = v.decision, last = d.last_review;
  const reload = async (text) => { ctx.st.note = { key: `${it.skill_id}@${ver}`, text }; await ctx.refresh(); };
  const note = ctx.st.note && ctx.st.note.key === `${it.skill_id}@${ver}` ? h("div", { class: "notice ok", id: "sk-dec-done", role: "status", text: ctx.st.note.text }) : null;
  if (d.mode === "approved") return h("div", null, note, h("div", { class: "sk-dec-info", id: "sk-dec-info", text: `v${ver} 은 ${last && last.reviewer ? last.reviewer : "—"} 님이 ${last ? fmt.time(last.at) : "—"} 에 승인${d.active_profiles.length ? `해 ${d.active_profiles.join(", ")} 에서 운영 중이에요` : "했어요"}. 이후 변경은 '버전과 승인'에서 다뤄요.` }));
  if (d.mode === "deprecated") return h("div", { class: "sk-dec-info", text: "폐기된 버전이에요." });
  return h("div", null, note, d.mode === "rejected" ? h("div", { class: "sk-dec-info bad", id: "sk-dec-info", text: `${last.reviewer} 님이 반려했어요${last.reason ? ` — ${last.reason}` : ""}. 고쳐서 다시 올리거나, 다시 검토할 수 있어요.` }) : null,
    decisionBar(ctx, it.skill_id, ver, d, reload));
}
