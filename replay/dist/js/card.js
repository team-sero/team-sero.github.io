/* S.E.R.O 콘솔 — 사건 상세의 승인 카드(G7)·카드 아래 한 줄(G8)·'조사 중' 카드(G9)·복구 확인 진행바(G10). 목업의 한 카드가 상태 라벨만 바뀐다.
   서버 문자열은 모두 text 로 넣는다(HTML 로 해석하지 않는다). */
import { APPROVER_KEY, api, store } from "./api.js";
import { NAME_RE, askName } from "./shell.js";
import { reviseGet, revisePush, reviseSet } from "./revise.js";
import { errorBox, fmt, h } from "./ui.js";

const ST_COLOR = { pending: ["#FFB26B", "#1B1712"], approved: ["#5BC8AF", "#10201C"], rejected: ["#8794A6", "#161C24"], revise: ["#6EA8FE", "#121A26"],
  undecided: ["#8794A6", "#161C24"] };
const RISK = { low: ["#7BE0C6", "rgba(91,200,175,.16)"], mid: ["#FFB26B", "rgba(255,169,77,.16)"], high: ["#FF8A8A", "rgba(255,107,107,.16)"] };
const REC_LABEL = { success: ["복구 확인됨", "#A9B4C3", "rgba(147,160,178,.16)"], verifying: ["복구 확인 중", "#7BE0C6", "rgba(91,200,175,.16)"],
  failure: ["복구 확인 실패", "#FF8A8A", "rgba(255,107,107,.16)"], unknown: ["복구 판정 불가", "#FFB26B", "rgba(255,169,77,.16)"],
  none: ["판정 전", "#CBD3DE", "rgba(147,160,178,.14)"],
  awaiting: ["알럿 해제 대기", "#FFB26B", "rgba(255,169,77,.16)"], watching: ["재발 지켜보는 중", "#7BE0C6", "rgba(91,200,175,.16)"] };

// 판정은 받았지만 아직 닫히지 않은 단계(W13b 7·8) — 알럿 해제 대기 / 재발 지켜보기(남은 시간은 서버 시각 as_of 기준)
function watchPhase(rec) {
  const w = rec && rec.outcome === "success" ? rec.watch : null;
  if (!w) return null;
  if (w.phase === "await_resolution") return { key: "awaiting", left: null };
  if (w.phase !== "monitoring") return null;
  const left = w.until && rec.as_of ? Math.max(0, (Date.parse(w.until) - Date.parse(rec.as_of)) / 1000) : null;
  return { key: "watching", left };
}
function watchLeft(s) { return s == null ? "" : s < 60 ? "1분 미만 남음" : `${Math.ceil(s / 60)}분 남음`; }
const DOT = { OK: "var(--accent)", AT_RISK: "#FFB26B", VIOLATED: "#FF8A8A", UNKNOWN: "#4A5868" };
const RETEST_TONE = { pass: ["통과", "#7BE0C6"], fail: ["실패", "#FF8A8A"], hold: ["보류", "#FFB26B"] };
const DECISION_KO = { approve: "승인", reject: "반려", modify: "수정 요청" };

export const winText = (s) => (s <= 120 || s % 60 ? `${Math.round(s)}초` : `${s / 60}분`);
const hhmm = (v) => (v ? new Date(v).toLocaleTimeString("ko-KR", { hour12: false, hour: "2-digit", minute: "2-digit" }) : "");
const val = (v) => (v && typeof v === "object" ? fmt.json(v) : String(v));

/** 상세 화면 한 번 그리기에 필요한 카드 데이터를 한꺼번에 가져온다. 조치안이 없으면 recovery 는 null. */
export async function loadCard(id) {
  const card = await api(`/incidents/${encodeURIComponent(id)}/card`);
  let recovery = null;
  if (card.workflow && card.proposal && card.state !== "pending") {
    try { recovery = await api(`/incidents/${encodeURIComponent(id)}/recovery-progress`); } catch (e) { recovery = { error: e }; }
  }
  return { card, recovery };
}

/** 카드 상태에 맞는 한 줄 요약(탭 줄 오른쪽) — 목업 agentLine. */
export function agentLine(card, recovery) {
  if (!card || !card.workflow) return ["", "#93A0B2"];
  const rec = recovery && !recovery.error ? recovery : null;
  if (card.state === "investigating") return ["원인 가설 검증 중", "#93A0B2"];
  if (card.state === "pending") return ["조치안 제안 완료 · 승인 대기 중", "#93A0B2"];
  if (card.state === "rejected") return ["반려됨", "#93A0B2"];
  if (card.state === "revise") return ["수정 요청 반영 대기", "#93A0B2"];
  if (card.state === "approved") {
    if (!rec) return ["승인됨", "#7BE0C6"];
    if (rec.execution && rec.execution.ok === false) return ["실행 실패", "#FF8A8A"];
    const wp = watchPhase(rec);
    if (wp && wp.key === "awaiting") return ["복구 판정 · 알럿 해제 대기", "#FFB26B"];
    if (wp) return [`복구 판정 · 재발 지켜보는 중${wp.left == null ? "" : ` (${watchLeft(wp.left)})`}`, "#7BE0C6"];
    if (rec.outcome === "success") return ["복구됨", "#7BE0C6"];
    if (rec.outcome === "failure") return ["복구 확인 실패", "#FF8A8A"];
    if (rec.outcome === "unknown") return ["복구 판정 불가", "#FFB26B"];
    if (!rec.execution) return ["승인됨 · 실행 대기", "#93A0B2"];
    return ["조치 실행 완료 · 복구 검증 중", "#7BE0C6"];
  }
  return ["", "#93A0B2"];
}

const mins = (sec) => `${Math.round((sec / 60) * 10) / 10}`;

/** 카드 아래 에스컬레이션 줄 — 목업 그대로: 호출한 뒤엔 '에스컬레이션됨 · X님 호출', 아니면 '2차 온콜 X님 · 5분 무응답 시 자동 호출'(실제 역할·다음 순번·시간). 요청자·사유는 툴팁(escTitle). */
function escLine(esc) {
  const last = (esc.history || []).at(-1);
  if (last) return `에스컬레이션됨 · ${last.to ? `${last.to}님 호출` : `${last.by || "—"} 요청`}`;
  if (esc.agent_handoff || esc.state === "escalated") return `에이전트가 사람에게 넘김${esc.agent_handoff && esc.agent_handoff.reason ? ` — ${esc.agent_handoff.reason}` : ""}`;
  if (esc.next && esc.next.in_s == null) return `다음 순번 ${esc.next.role} ${esc.next.name}님`;      // 조사 중 — 승인 요청 전이라 시계가 없다
  if (esc.next) return `${esc.next.role} ${esc.next.name}님 · ${mins(esc.next.after_s)}분 무응답 시 자동 호출`;
  return "에스컬레이션 기록 없음";
}

function escTitle(esc) {
  const last = (esc.history || []).at(-1);
  if (last) return last.auto ? "승인 요청 뒤 사람 응답이 없어 자동으로 불렀어요" : last.sev1 ? "SEV1 · 팀 리드 즉시 병행 알림" : `${last.by || "—"} 요청${last.at ? ` · ${hhmm(last.at)}` : ""}${last.reason ? ` — ${last.reason}` : ""}`;
  return esc.next ? leftText(esc.next.in_s) : "";
}

/** 승인 안내 줄 — 목업: '…님께 Slack DM으로 승인을 요청했어요 · 5분 내 ACK가 없으면 …님께 자동 에스컬레이션해요.'(Slack → Discord, 런북 ID 는 데이터가 없어 생략). ACK = 사람의 첫 응답. */
function notifyText(card) {
  const esc = card.escalation || {};
  const first = (esc.oncall || [])[0];
  const parts = [];
  if (card.notified && card.notified.status === "sent") parts.push(`${first ? `${first.name}님께 ` : ""}Discord 로 승인을 요청했어요`);
  if (esc.next && card.state === "pending" && esc.next.in_s != null) {      // 남은 시간 기준 — 지난 뒤엔 문구를 바꾼다
    parts.push(esc.next.in_s > 0 ? `${Math.max(1, Math.ceil(esc.next.in_s / 60))}분 내 ACK가 없으면 ${esc.next.name}님께 자동 에스컬레이션해요`
      : `ACK가 없어 곧 ${esc.next.name}님께 자동 에스컬레이션해요`);
  }
  return `승인 전에는 아무것도 실행되지 않아요.${parts.length ? ` ${parts.join(" · ")}.` : ""}`;
}

const leftText = (sec) => (sec == null ? "" : sec < 60 ? `${Math.round(sec)}초 뒤 호출` : `${Math.floor(sec / 60)}분 ${Math.round(sec % 60)}초 뒤 호출`);

/** 이름 — 머리에 저장된 이름이 없거나 형식이 틀리면 보내기 전에 입력 대화상자를 연다. 끝내 못 얻으면 빈 문자열. */
export async function nameOrAsk() {
  let name = store.get(APPROVER_KEY, localStorage).trim();
  if (!name || !NAME_RE.test(name)) name = (await askName()).trim();
  return NAME_RE.test(name) ? name : "";
}
const apiMessage = (e) => (e.status === 422 && /pattern|string_pattern/i.test(`${e.message} ${JSON.stringify(e.detail || {})}`)
  ? "이름 형식이 맞지 않아요. 머리 오른쪽 이름을 영문·숫자·._@ - 로(64자 이내) 고쳐 주세요." : e.message);

let escNote = { id: null, text: "" };      // 에스컬레이션 결과·오류 메시지 — 카드를 다시 그려도 남긴다

/** 카드 아래 한 줄(G8): 적용 스킬 · 에스컬레이션 상태 · 수동 에스컬레이션 버튼 · 자동 진행 표시. */
export function footLine(card, redraw) {
  const sk = card.skill || {};
  const msg = h("span", { class: "small", id: "esc-msg", text: escNote.id === card.incident_id ? escNote.text : "" });
  const esc = h("span", { id: "esc-line", title: escTitle(card.escalation), text: escLine(card.escalation) });
  const row = h("div", { class: "foot-line" },
    h("span", null, "스킬 ", h("span", { class: "mono", id: "skill-chip", title: card.skill && card.skill.route ? `경로 ${card.skill.route}` : "", text: sk.id ? `${sk.id}@${sk.version || "—"}` : "—" })),
    esc);
  if (card.escalation.can_escalate) {
    const b = h("button", { id: "btn-escalate", class: "mini", text: "지금 에스컬레이션", onclick: async () => {
      b.disabled = true;
      try {
        const by = await nameOrAsk();
        if (!by) { b.disabled = false; escNote = { id: card.incident_id, text: "머리 오른쪽의 이름을 넣어 주세요" }; msg.textContent = escNote.text; return; }
        const r = await api(`/incidents/${encodeURIComponent(card.incident_id)}/escalate`, { method: "POST", body: { by } });
        escNote = { id: card.incident_id, text: r.notification === "sent" ? "알렸어요" : r.notification === "skipped" ? "기록했어요(알림 주소 없음)" : "기록했어요(알림 실패)" };
        msg.textContent = escNote.text;
        redraw();
      } catch (e) {
        b.disabled = false;
        escNote = { id: card.incident_id, text: apiMessage(e) };      // 실패하면 다시 그리지 않아 메시지가 그대로 보인다
        msg.textContent = escNote.text;
      }
    } });
    row.append(b);
  }
  if (card.auto_progress && card.auto_progress.enabled && !card.auto_progress.applies) {
    row.append(h("span", { id: "auto-scope", class: "muted", text: card.auto_progress.scope_note || "이 사건은 자동 진행 범위 밖이에요" }));
  } else if (card.auto_progress && card.auto_progress.enabled) {
    const bOff = h("button", { id: "btn-auto-off", class: "mini", text: "해제", title: `켠 사람 ${(card.auto_progress.policy || {}).by || "—"}`, onclick: async () => {
      bOff.disabled = true;
      try {
        const by = await nameOrAsk();
        if (!by) { bOff.disabled = false; escNote = { id: card.incident_id, text: "머리 오른쪽의 이름을 넣어 주세요" }; msg.textContent = escNote.text; return; }
        await api(`/incidents/${encodeURIComponent(card.incident_id)}/auto-progress/revoke`, { method: "POST", body: { by } });
        redraw();
      } catch (e) {
        bOff.disabled = false;
        escNote = { id: card.incident_id, text: apiMessage(e) };
        msg.textContent = escNote.text;
      }
    } });
    row.append(h("span", { id: "auto-on", style: "color:var(--ok)", text: "자동 진행 켜짐" }), bOff);
  }
  row.append(msg);
  return row;
}

/** G9 — 조치안이 없는 동안의 '조사 중' 카드. */
export function investigatingCard(card, redraw) {
  const inv = card.investigating || { top: null, steps: 0 };
  return h("section", { class: "card icard", "aria-label": "조사 중 카드", id: "investigating-card" },
    h("div", { class: "ic-tag", text: card.reinvestigating ? "에이전트 · 재조사 중" : "에이전트 · 조사 중" }),
    h("div", { class: "ic-title", id: "ic-title", text: inv.top ? `1순위 가설 · ${inv.top.cause} (${inv.top.status})` : "1순위 가설 · 아직 없음" }),
    h("div", { class: "ic-text", text: card.reinvestigating ? `대화에서 찾은 다른 근거를 단서로 다시 조사하고 있어요. 지금까지 ${inv.steps}단계를 확인했어요.`
      : `지금까지 ${inv.steps}단계를 확인했어요. 조치안은 원인이 더 좁혀지면 올릴게요.` }),
    h("div", { class: "ic-hint", text: card.reinvestigating ? "조치안이 바뀌면 새 버전으로 다시 승인을 기다려요. 그 전까지 이전 조치안은 승인할 수 없어요." : "조치안이 올라오면 이 자리에 승인 카드가 나타나요." }),
    footLine(card, redraw));
}

// 실행기 연결 상태(W13b d·e) — 하트비트로 아는 '실행기 연결 없음'·'직접 실행 필요'. 승인은 막지 않는다(표시만). 연결됨·모름이면 그리지 않는다
export function executorNotice(card) {
  const ex = card.executor;
  if (!ex || ex.state === "connected") return [];
  const sub = ex.state === "disconnected" ? (ex.last_seen ? `마지막 연결 ${fmt.time(ex.last_seen)}${ex.last_name ? ` · ${ex.last_name}` : ""}` : "")
    : `연결된 실행기: ${(ex.executors || []).join(", ") || "—"} · 지원 조치: ${(ex.supported || []).join(", ") || "—"}`;
  return [h("div", { class: "notice warn", id: "executor-status", role: "status", "data-state": ex.state },
    h("div", { text: ex.note }), sub ? h("div", { class: "small muted", text: sub }) : null)];
}

// 기준 값을 재지 않은 성공 판정(직접 수정 실행기 = 반영·준비 확인) — 실제로 확인한 것만 말한다(W13b 실측: '10분 안정 유지'로 보였다)
function successByExecutor(rec) {
  const b = (rec.executor_basis || []).map((x) => `${x.label} ${x.value}`).join(" · ");
  const watched = rec.monitored_s ? `알럿이 꺼진 뒤 ${winText(rec.monitored_s)} 동안 재발이 없어` : "알럿 해제를 확인해";
  return `실행기가 반영을 확인했고${b ? `(${b})` : ""}, ${watched} 복구로 판정했어요. 아래 기준 값은 실행기가 재지 않았어요.`;
}

function recoveryBox(rec) {
  if (!rec) return null;
  if (rec.error) return h("div", { class: "rbox" }, errorBox(rec.error));
  const wp = watchPhase(rec);
  const out = wp ? wp.key : rec.outcome === "success" ? "success" : rec.outcome === "failure" ? "failure" : rec.outcome === "unknown" ? "unknown" : rec.status === "verifying" ? "verifying" : "none";
  const [label0, fg, bg] = REC_LABEL[out];
  const label = wp && wp.key === "watching" && wp.left != null ? `${label0} (${watchLeft(wp.left)})` : label0;
  const failedExec = !!(rec.execution && rec.execution.ok === false);
  const w = winText(rec.window_s);
  const note = out === "awaiting" ? "실행기는 복구로 판정했어요. 알럿이 꺼지면 재발이 없는지 지켜본 뒤 닫아요."
    : out === "watching" ? `알럿이 꺼졌어요. ${winText(rec.watch.window_s)} 동안 같은 알럿이 다시 울리지 않으면 복구로 닫고, 다시 울리면 사람에게 넘겨요.`
    : out === "success" && rec.basis === "executor" ? successByExecutor(rec)
    : out === "success" ? `${w} 동안 모든 기준을 안정적으로 유지해서 복구로 판정했어요.`
    : out === "verifying" ? `기준을 ${w} 안정 유지하는지 확인 중이에요. 복구 판정은 실행기가 보고해요.`
    : out === "failure" || out === "unknown" ? (rec.reason || "복구로 판정하지 못했어요.")
    : failedExec ? "실행이 실패해 복구 확인을 하지 않아요."
    : "조치가 실행되기 전이라 복구 판정을 시작하지 않았어요.";
  const waiting = out === "none";
  const missing = rec.ratio == null ? 0 : rec.criteria.filter((c) => c.value == null).length;
  return h("div", { class: "rbox", id: "recovery-box", "aria-label": "복구 확인" },
    h("div", { class: "rb-head" }, h("b", { text: "복구 확인" }), h("span", { class: "pill2", id: "recovery-status", "data-outcome": out, style: `color:${fg};background:${bg}`, text: label })),
    h("div", { class: "rb-note", text: note }),
    ...(rec.ratio == null ? [] : [      // 실행 전(승인만)·실패·판정 불가 보고 뒤에는 바를 그리지 않는다
      h("div", { class: "rb-track", role: "progressbar", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": Math.round((rec.ratio || 0) * 100) },
        h("div", { id: "recovery-fill", style: `width:${Math.round((rec.ratio || 0) * 100)}%` })),
      h("div", { class: "small muted", id: "recovery-stable", text: `안정 유지 ${winText(rec.stable_s == null ? 0 : rec.stable_s)} / ${winText(rec.window_s)}` }),
      missing ? h("div", { class: "small muted", id: "recovery-missing", text: `${missing}개 기준 값 없음` }) : null]),
    (rec.executor_basis || []).length ? h("div", { class: "rb-exec", id: "recovery-executor" },
      h("div", { class: "small muted", text: "실행기가 복구 판정에 쓴 기준·측정값" }),
      ...rec.executor_basis.map((b) => h("div", { class: "crit", "data-id": b.id, "data-ok": b.ok == null ? "" : String(b.ok) },
        h("span", { class: "ct" }, b.label, h("span", { class: "muted small", text: ` ${b.rule}` })), h("span", { class: "mono now", text: b.value })))) : null,
    h("div", { class: "rb-crit" }, rec.criteria.length ? rec.criteria.map((c) => {
      const now = c.kind === "postcondition" ? (c.value === true ? "충족" : c.value === false ? "미충족" : "—")
        : c.value != null ? `${Number(c.value).toLocaleString("ko-KR", { maximumFractionDigits: 4 })}${c.unit ? ` ${c.unit}` : ""}`
        : (!waiting && c.error === "no_data") ? "데이터 없음" : (!waiting && c.error && c.error !== "no_query") ? "조회 실패" : waiting ? "—" : "측정 안 함";      // 값이 없는 이유를 말한다 — 가짜 수치 없음
      return h("div", { class: "crit", "data-id": c.id, "data-status": c.status || "" },
        h("span", { class: "ct" }, h("i", { style: `background:${waiting || !c.status ? DOT.UNKNOWN : DOT[c.status] || DOT.UNKNOWN}` }), c.label, c.rule ? h("span", { class: "muted small", text: ` ${c.rule}` }) : null),
        h("span", { class: "mono now", text: now }));
    }) : h("div", { class: "small muted", text: "이 스킬에는 복구 기준이 없어요" })));
}

function retestBox(rt) {
  if (rt && rt.error) return h("div", { class: "tbox", id: "retest-box" }, h("div", { class: "small muted" }, h("span", { text: "과거 사건 재시험 결과" })), h("div", { class: "small", id: "retest-error", style: "color:var(--bad)", text: "조회 실패" }));
  if (!rt || !rt.found) return h("div", { class: "tbox", id: "retest-box" }, h("div", { class: "small muted" }, h("span", { text: "과거 사건 재시험 결과" })), h("div", { class: "small", id: "retest-none", text: "재시험 기록 없음" }));
  const [word, color] = RETEST_TONE[rt.verdict] || [rt.verdict, "var(--muted)"];
  return h("div", { class: "tbox", id: "retest-box", "data-verdict": rt.verdict },
    h("div", { class: "tb-head small muted" }, h("span", { text: "과거 사건 재시험 결과" }), h("span", { text: `사건 ${rt.cases}건 · ${rt.repeats}회 반복` })),
    h("div", { class: "tb-main" }, h("span", { class: "tb-verdict", style: `color:${color}`, text: word }),
      h("span", { class: "small", text: `퇴보 ${rt.regressions}건 · 미확인 ${rt.unknowns}건` })),
    h("div", { class: "small muted", text: `${rt.skill_id} ${rt.base_version} → ${rt.candidate_version}${rt.created_at ? ` · ${fmt.time(rt.created_at)}` : ""}` }));
}

function diffBox(card) {
  if (!card.diff.length) return null;
  return h("div", { class: "dbox", id: "diff-box" }, h("div", { class: "small muted", text: `v${card.diff_base_version} 대비 변경` }),
    card.diff.map((d) => h("div", { class: "drow", "data-key": d.key }, h("span", { class: "k", text: d.label || d.key }), h("span", { class: "a", text: val(d.from ?? "—") }), h("span", { class: "b", text: val(d.to ?? "—") }))));
}

function guards(p) {
  const g = p.guardrails || {}, pre = p.precheck || {};
  const items = [[g.registry === "ok", `액션 등록부 ${g.registry || "—"}`],
    ...(g.policies || []).map((x) => [x.ok, `${x.policy} — ${x.detail || (x.ok ? "ok" : "위반")}`]),
    ...(pre.checked || []).map((c) => [c.result, c.expr]),
    ...(pre.unchecked || []).map((c) => [null, `${c.expr} — 값 없음: ${(c.missing || []).join(", ")}`]),
    ...((pre.reread && pre.reread.stale || []).length ? [[null, `이전 값으로 계산: ${pre.reread.stale.join(", ")} (수정 때 새로 읽지 못함)`]] : [])];
  return h("div", { class: "guards" }, items.map(([ok, t]) => h("div", { class: "gd", "data-ok": String(ok) },
    h("i", { style: `background:${ok === true ? "var(--accent)" : ok === false ? "var(--bad)" : "var(--warn)"}` }), t)));
}

function byText(card, rec) {
  const d = card.decision || {};
  const auto = d.via === "auto_by_owner";
  const who = d.via && d.via !== "human" ? `${d.approver || "—"}(${d.via})` : d.approver || "—";
  const ex = rec && !rec.error ? rec.execution : null;
  // 실행 상태별 꼬리 — 사람 승인과 자동 승인이 같다(목업: 자동은 '자동 진행 정책에 따라 에이전트가 바로 실행했어요.')
  const tail = !ex ? "실행기가 가져가기를 기다리는 중이에요." : ex.ok ? "실행이 끝났어요." : `실행이 실패했어요${ex.error ? ` — ${ex.error}` : ""}.`;
  const head = auto ? (ex && ex.ok ? "자동 진행 정책에 따라 에이전트가 바로 실행했어요." : `자동 진행 정책에 따라 승인했고 ${tail}`) : `${who}님이 승인했고 ${tail}`;
  const confirm = rec && !rec.error && ex && ex.ok && rec.outcome == null ? ` 이제 복구 여부를 ${winText(rec.stable_for_s || rec.window_s)}간 확인해요.` : "";
  return head + confirm;
}

/** 직접 수정(W10) 실행 줄 — '직접 수정 2→4 · 이력'. 직접 수정이 아니면 null(PR 방식은 이 줄이 없다). 서버 값은 모두 textContent 로 넣는다. */
export function directLine(rec) {
  const c = rec && !rec.error && rec.execution ? rec.execution.change : null;
  if (!c || c.mode !== "direct") return null;
  const what = c.changed ? `직접 수정 ${c.before}→${c.after}` : `직접 수정 없음(이미 ${c.after}대)`;
  const d = rec.drift;      // git 매니페스트와의 어긋남(기록상, W13b f) — 직접 수정은 매니페스트를 바꾸지 않는다
  const drift = !c.changed || !d ? null : d.active
    ? h("div", { class: "small", id: "direct-drift", "data-active": "true", style: "color:var(--warn)",
      text: `git 매니페스트와 다름(기록상) — 매니페스트 ${d.manifest_replicas}대 · 지금 ${d.live_replicas}대. 매니페스트를 다시 적용하면 ${d.manifest_replicas}대로 돌아가요` })
    : h("div", { class: "small muted", id: "direct-drift", "data-active": "false", text: "git 매니페스트 대수로 돌아왔어요(기록상)" });
  return h("div", { class: "by-text info", id: "direct-change", "data-before": c.before, "data-after": c.after },
    what, " · ", h("span", { class: "muted", id: "direct-history", title: "변경 이력: 실행 이벤트(사건 타임라인)·Deployment 주석 sero.io/last-change·실행기 history.jsonl — PR·재배포 없음", text: "이력" }), drift);
}

/** 승인 카드 — 대기·승인됨·반려됨·수정 요청 중이 같은 카드. ctx.drafting 은 수정안 입력 중 다시 그리지 않게 한다. */
export function approvalCard(card, recovery, ctx, redraw) {
  const p = card.proposal;
  const rv = reviseGet(card.incident_id);
  if (rv.active && (card.state !== "pending" || rv.hash !== p.approval_hash)) reviseSet(card.incident_id, { active: false });      // 카드가 수정 요청 단계를 벗어났으면(결정·새 버전) 스레드 입력창도 닫는다
  const revising = card.state === "pending" && rv.active && rv.hash === p.approval_hash;      // 화면 상태 — 서버에는 문장을 보낸 뒤에만 기록된다
  const state = revising ? "revise" : card.state;
  const [bd, bg] = ST_COLOR[state] || ST_COLOR.pending;
  const el = h("section", { class: "card acard", "aria-label": "승인 카드", id: "approval-card", "data-state": state, "data-version": p.version, "data-hash": p.approval_hash,
    style: `border-color:${bd};background:${bg}` });
  const msg = h("div", { id: "decide-msg" });
  const lvl = p.risk_level ? RISK[p.risk_level] : null;
  el.append(...[
    h("div", { class: "ac-head" }, h("b", { style: `color:${bd}`, text: `에이전트 조치안 v${p.version}` }), h("span", { class: "muted", text: hhmm(card.at) }),
      h("span", { class: "ac-state", id: "card-state", style: `color:${bd}`, text: revising ? "수정 요청 중" : card.label })),
    h("div", { class: "ac-row" }, h("b", { class: "ac-name", text: p.description || p.action }),
      h("span", { class: "pill2", id: "card-risk", style: lvl ? `color:${lvl[0]};background:${lvl[1]}` : "color:var(--muted)", text: `위험도 ${p.risk_label || "—"}` })),
        p.version > 1 ? null : h("div", { class: "ac-text", id: "ac-text", title: `근거 ${p.evidence_count ?? "—"}건 · 도구 ${p.tool_steps}단계${p.requires_human ? ` · 사람 판단 필요(${p.reason_code || "정책"})` : ""}`,
      text: p.reason || (p.cause ? `${p.cause} 때문에 이 조치를 제안해요.${p.requires_human ? " 사람 판단이 필요한 조치안이에요." : ""}` : "원인이 아직 정해지지 않았어요.") }),
    p.version > 1 ? h("div", { class: "ac-text", id: "v2-note", title: (card.revision && card.revision.text) || "",
      text: card.reinvestigation ? `재조사 결과 조치안이 바뀌어 v${p.version}${eul(p.version)} 올려요. 이전 승인은 무효예요. v${p.version - 1}${gwa(p.version - 1)} 달라진 부분을 아래에 표시했어요.`
        : `${card.revision && card.revision.by ? `@${card.revision.by}님, ` : ""}말씀하신 대로 고쳐서 v${p.version}${eul(p.version)} 올려요. v${p.version - 1}${gwa(p.version - 1)} 달라진 부분을 아래에 표시했어요.` }) : null,
    diffBox(card),
    h("div", { class: "cmd", text: `${p.action}  ${p.target || ""}\n${JSON.stringify(p.args || {}, null, 2)}` }),
    h("div", { class: "ac-kv" }, h("span", { class: "muted", text: "예상 영향 " }), ((p.impact || {}).preconditions || []).join(" · ") || "—"),
    h("div", { class: "ac-kv" }, h("span", { class: "muted", text: "롤백 " }), p.rollback || "—"),
    retestBox(card.retest),
    guards(p)].filter(Boolean));       // append(null) 은 'null' 글자가 된다 — 없는 칸은 거른다

  if (state === "pending") {
    const reason = h("input", { id: "reason", placeholder: "사유(선택)", style: "flex:1 1 200px" });
    const reasonRow = h("div", { class: "reason-row", hidden: true }, reason);
    const send = async (decision) => {
      const name = await nameOrAsk();            // 머리의 이름 칸 — 없거나 형식이 틀리면 보내기 전에 묻는다
      if (!name) { msg.replaceChildren(h("div", { class: "notice bad", text: "머리 오른쪽의 이름을 넣어 주세요" })); return; }
      const body = { decision, approval_hash: p.approval_hash, approver: name, reason: reason.value.trim(), via: "human" };
      buttons.forEach((b) => { b.disabled = true; });
      try {
        const r = await api(`/incidents/${encodeURIComponent(card.incident_id)}/approval`, { method: "POST", body });
        msg.replaceChildren(h("div", { class: "notice ok", role: "status", text: `${DECISION_KO[decision]} 반영됨 — ${r.stage || r.status || ""}` }));
      } catch (e) {
        const already = e.status === 409;
        msg.replaceChildren(h("div", { class: "notice bad", role: "alert",
          text: already ? `이미 결정됐거나 제안이 바뀌었습니다(${e.detail.code || 409}) — ${e.message}` : `${apiMessage(e)} (${e.detail.code || e.status})` }));
      } finally {
        ctx.drafting = false;
        setTimeout(redraw, 800);
      }
    };
    const blocked = card.approve_blocked;      // 사전 확인에서 값이 있는데 맞지 않은 항목이 있으면 승인·자동 진행을 막는다(서버가 다시 검사한다)
    const bApprove = h("button", { class: "primary", id: "btn-approve", onclick: () => send("approve"), text: "승인하고 실행", disabled: !!blocked, title: blocked ? blocked.note : null });
    let openedAt = 0;      // 첫 클릭으로 펼친 직후의 더블클릭이 바로 전송되지 않게
    const bModify = h("button", { id: "btn-modify", text: "수정 요청", onclick: () => {       // 목업: 누르면 카드가 '수정 요청 중'이 되고 스레드에 에이전트가 되묻는다
      reviseSet(card.incident_id, { active: true, hash: p.approval_hash, info: card.revise || null, redraw, msgs: reviseGet(card.incident_id).hash === p.approval_hash ? reviseGet(card.incident_id).msgs : [] });
      if (!reviseGet(card.incident_id).msgs.length) revisePush(card.incident_id, "에이전트", (card.revise && card.revise.prompt) || "어느 부분을 바꿀까요?");
      redraw();
    } });
    const bReject = h("button", { class: "danger", id: "btn-reject", onclick: () => {       // 사유 칸은 반려·수정 때만 펼쳐진다
      if (!reasonRow.hidden && Date.now() - openedAt < 300) return;
      if (reasonRow.hidden) { openedAt = Date.now(); reasonRow.hidden = false; bCancel.hidden = false; ctx.drafting = true; bReject.textContent = "반려 보내기"; reason.focus(); } else send("reject");
    }, text: "반려" });
    const bCancel = h("button", { id: "btn-cancel", class: "ghost", hidden: true, text: "취소", onclick: () => { ctx.drafting = false; redraw(); } });
    const ap = card.auto_progress || {};
    const bAuto = h("button", { id: "btn-auto", class: "auto", disabled: !ap.available || !!blocked, text: "묻지 않고 자동 진행", onclick: async () => {
      bAuto.disabled = true;      // 누르자마자 잠근다 — 이름 대화상자가 열려 있는 동안의 중복 클릭을 막는다
      const name = await nameOrAsk();
      if (!name) { bAuto.disabled = !ap.available; msg.replaceChildren(h("div", { class: "notice bad", text: "머리 오른쪽의 이름을 넣어 주세요" })); return; }
      buttons.forEach((b) => { b.disabled = true; });
      try {
        await api(`/incidents/${encodeURIComponent(card.incident_id)}/auto-progress`, { method: "POST", body: { approval_hash: p.approval_hash, approver: name } });
        msg.replaceChildren(h("div", { class: "notice ok", role: "status", text: "자동 진행으로 승인했어요" }));
      } catch (e) {
        buttons.forEach((b) => { b.disabled = false; });
        bApprove.disabled = !!blocked;
        bAuto.disabled = !ap.available || !!blocked;
        const code = (e.detail && e.detail.code) || e.status;
        msg.replaceChildren(h("div", { class: "notice bad", role: "alert", text: e.status === 403 && code === "AUTO_NOT_ELIGIBLE" ? e.message : `${apiMessage(e)} (${code})` }));
      } finally {
        setTimeout(redraw, 800);
      }
    } });
    const buttons = [bApprove, bModify, bReject, bCancel];
    el.append(h("div", { class: "decide" }, h("div", { class: "row" }, buttons), reasonRow),
      h("div", { class: "small muted", id: "notify-line", style: "margin-top:8px", text: notifyText(card) }),
      h("div", { class: "auto-row" }, bAuto, h("span", { class: "small muted", id: "auto-note", text: blocked ? "" : (ap.note || "") })),
      ...(blocked ? [h("div", { class: "notice bad", id: "approve-blocked", role: "status", text: blocked.note })] : []),      // append(null) 은 'null' 글자가 된다
      h("div", { id: "executor-slot" }, ...executorNotice(card)),      // 카드를 다시 그리지 않고 이 칸만 갈아 끼운다(입력 중인 사유를 지우지 않게)
      msg);
  } else if (card.state === "approved") {
    const failedExec = !!(recovery && !recovery.error && recovery.execution && recovery.execution.ok === false);
    el.append(h("div", { id: "executor-slot" }, ...executorNotice(card)));
    el.append(...[h("div", { class: failedExec ? "by-text warn" : "by-text", id: "by-text", title: (card.decision || {}).via === "auto_by_owner" ? `켠 사람 ${(card.decision || {}).approver || "—"}` : "", text: byText(card, recovery) }), directLine(recovery), recoveryBox(recovery)].filter(Boolean));
  } else if (card.state === "rejected") {
    const d = card.decision || {};
    el.append(h("div", { class: "by-text bad", id: "by-text", text: `반려됐어요${d.approver ? ` · ${d.approver}` : ""}${d.reason ? ` — ${d.reason}` : ""}` }));
  } else if (state === "revise") {
    el.append(h("div", { class: "by-text info", id: "by-text", text: "수정 요청을 보냈어요" }),
      revising ? h("button", { id: "btn-review", class: "mini", text: "다시 보기", onclick: () => { reviseSet(card.incident_id, { active: false, msgs: [] }); redraw(); } }) : null);
  } else {
    el.append(h("div", { class: "by-text muted", id: "by-text", text: "결정 없이 사건이 종결됐어요" }));
  }
  el.append(footLine(card, redraw));
  return el;
}

/** 수정으로 대체된 v1 — 목업: 'v2로 대체됐어요. 아래 v2를 확인해 주세요.'(v1 카드는 남고 v2 가 아래에 붙는다). v1 인자는 첫 조치안 요청 기록에서 온다. */
const gwa = (n) => ("013678".includes(String(n).slice(-1)) ? "과" : "와");
const eul = (n) => ("013678".includes(String(n).slice(-1)) ? "을" : "를");      // 'v3을'·'v2를' — 숫자를 읽는 소리의 받침
export function supersededCard(card) {
  const p = card.proposal;
  if (!p || p.version <= 1 || !(card.prev || card.base_args)) return null;
  const pv = card.prev ? card.prev.version : 1, args = card.prev ? card.prev.args : card.base_args;      // 바로 앞 버전(없으면 첫 조치안)
  return h("section", { class: "card acard", "aria-label": "대체된 조치안", id: "superseded-card", "data-version": pv, style: "border-color:#34414F;background:#0B0F13" },
    h("div", { class: "ac-head" }, h("b", { style: "color:#93A0B2", text: `에이전트 조치안 v${pv}` })),
    h("div", { class: "cmd", text: `${p.action}  ${p.target || ""}\n${JSON.stringify(args, null, 2)}` }),
    h("div", { class: "by-text info", text: `v${p.version}로 대체됐어요. 아래 v${p.version}${eul(p.version)} 확인해 주세요.` }));
}
