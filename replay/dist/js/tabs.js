/* S.E.R.O 콘솔 — 상세 탭(모니터링·원인 추적·구간 분석·에이전트 추적). 타임라인·토큰·회고 초안 보기는 W8 서브탭이 쓴다. */
import { api } from "./api.js";
import { cursor } from "./cursor.js";
import { chartAxis, chartHead, chartLegend, lineChart, latestValue, UNIT_FMT, panelState } from "./chart.js";
import { pathView } from "./path.js";
import { every, gen } from "./runtime.js";
import { errorBox, fmt, h, table } from "./ui.js";

export const KIND_LABEL = { alert: "알럿", incident: "사건", investigate: "조사", diagnosis: "진단", proposal: "조치안", approval: "승인",
  execution: "실행", verify: "복구 확인", closure: "종결", deploy: "배포" };
export const HYP_TONE = { confirmed: "ok", supported: "ok", unknown: "warn", fallback: "", refuted: "bad" };

export function detailTabs(id, g) {
  // 목업 순서: 모니터링(기본)·원인 추적·구간 분석(상세 화면의 탭은 3개 — 호출한 도구는 오른쪽 스레드의 조사 단계). 타임라인은 본문 슬라이더(slider.js)로, 토큰·회고 초안은 서브탭(W8)으로 옮겼다.
  const tabs = [["metrics", "모니터링"], ["hypotheses", "원인 추적"], ["path", "구간 분석"]];
  let cur = "metrics", seq = 0, shown = null;
  const body = h("div", { class: "tab-body" });
  const bar = h("div", { class: "tabs pills", role: "tablist" });
  const line = h("span", { class: "agent-line", id: "agent-line" });
  // 같은 탭의 늦은 응답은 버리고(순번), 내용이 같으면 다시 그리지 않는다(선택·스크롤 유지). 지표는 탭을 열 때만(테스트베드 조회 부하).
  const load = async (poll) => {
    const key = cur;
    if (poll && (key === "metrics" || key === "path" || document.hidden)) return;   // 건너뛰는 갱신은 진행 중 응답을 무효화하지 않는다
    const mine = ++seq;
    try {
      const data = await TAB_LOAD[key](id);
      if (g !== gen || cur !== key || mine !== seq) return;
      const sig = key + fmt.json(data);
      if (sig === shown) return;
      shown = sig;
      body.replaceChildren(TAB_VIEW[key](data));
      if (key === "metrics" && sec.onMetrics) sec.onMetrics(data);
    } catch (e) { if (g === gen && cur === key && mine === seq) { shown = null; body.replaceChildren(errorBox(e)); } }
  };
  for (const [key, label] of tabs) {
    bar.append(h("button", { role: "tab", "data-tab": key, "aria-selected": key === cur ? "true" : "false",
      onclick: (e) => { cur = key; bar.querySelectorAll("button").forEach((b) => b.setAttribute("aria-selected", b === e.currentTarget ? "true" : "false")); shown = null; body.replaceChildren(h("div", { class: "empty", text: "불러오는 중…" })); load(false); } },
      label));
  }
  load(false);
  every(g, 5000, () => load(true));       // 열린 탭만 5초마다(창이 가려졌으면 건너뜀)
  const sec = h("section", { class: "card", "aria-label": "사건 분석" }, h("div", { class: "tab-bar" }, bar, line), body);
  sec.onMetrics = null;         // 상세가 '현재 상태' 타일을 채우려고 지표 응답을 받는다
  sec.refresh = () => {          // 카드 상태·버전이 바뀌었다 — 예측선·이벤트·슬라이더 범위가 달라지므로 열린 지표 탭을 한 번 다시 읽는다
    dropMetricCache();
    if (cur === "metrics" || cur === "path") { shown = null; load(false); }
  };
  sec.setLine = (text, color) => { line.textContent = text || ""; line.style.color = color || ""; };
  return sec;
}

let policyCache = null;     // 예산 정책은 화면을 연 동안 한 번만
export const TAB_LOAD = {
  hypotheses: (id) => api(`/incidents/${encodeURIComponent(id)}/hypotheses`),
  timeline: (id) => api(`/incidents/${encodeURIComponent(id)}/timeline`),
  tokens: async (id) => [await api(`/incidents/${encodeURIComponent(id)}/tokens`), policyCache || (policyCache = await api("/budget/policy"))],
  postmortem: (id) => api(`/incidents/${encodeURIComponent(id)}/postmortem`),
  // 지표 4패널 — 탭을 열 때만(5초 갱신 안 함: 테스트베드 조회 부하). 패널 하나가 실패해도 나머지는 그린다
  // 구간 분석 — 트레이스(게이트웨이 경유 Tempo) + 이탈 지표(위 지표 패널의 지금 값). 트레이스 조회 실패는 화면에 오류로 보인다
  path: async (id) => {
    const [tr, panels] = await Promise.all([
      api(`/incidents/${encodeURIComponent(id)}/traces`).catch((e) => ({ available: false, reason: "request_failed", traces: [], error: e })),
      loadMetrics(id).catch(() => [])]);      // 한쪽이 실패해도 다른 쪽은 그린다
    return [tr, panels];
  },
  metrics: (id) => loadMetrics(id),
};
// 패널 4개 + 슬라이더 눈금(같은 출처의 이벤트 목록 — 장애 시작·배포·조치 실행). 슬라이더 조회가 실패하면 이벤트선만 빠진다
let mCache = null;       // 같은 화면 세대·사건 안에서 탭을 오갈 때 지표 응답 재사용(12초) — 카드 상태가 바뀌면 refresh() 가 비운다
const METRIC_REUSE_MS = 12000;
export function dropMetricCache() { mCache = null; }
function loadMetrics(id) {
  if (mCache && mCache.id === id && mCache.gen === gen && Date.now() - mCache.at < METRIC_REUSE_MS) return mCache.p;
  const p = fetchMetrics(id);
  mCache = { id, gen, at: Date.now(), p };
  p.catch(() => { if (mCache && mCache.p === p) mCache = null; });
  return p;
}
async function fetchMetrics(id) {
  const [panels, sl] = await Promise.all([
    Promise.all(["cpu", "memory", "restarts", "ready"].map((p) => api(`/incidents/${encodeURIComponent(id)}/metrics?panel=${p}`).catch((e) => ({ panel: p, error: e })))),
    api(`/incidents/${encodeURIComponent(id)}/slider`).catch(() => null)]);
  const events = sl ? sl.events : [], axis = sl ? { from: sl.from, to: sl.axis_to || sl.to } : null;
  return panels.map((m) => (m.error ? m : { ...m, events, axis }));
}
export const GRADE = { confirmed: ["ok", "확정"], inferred: ["unk", "추정"], unresolved: ["unk", "미확정"], refuted: ["bad", "반증"] };
export const signed = (s) => (s == null ? "—" : `${s < 0 ? "−" : "+"}${fmt.dur(Math.abs(s))}`);

// W13c — 원인 추적 과정 도식: 알럿 → 스킬 → 에이전트가 부른 도구(목적·성공) → 결론 → 스킬 원인 분기 중 고른 것. 기록에 있는 것만 그린다
function tracePath(p) {
  if (!p || (!p.alert && !p.steps.length && !p.causes.length)) return null;
  const node = (cls, title, sub, attrs = {}) => h("div", { class: `tp-node ${cls}`, ...attrs }, h("div", { class: "tp-t", text: title }), sub ? h("div", { class: "tp-s", text: sub }) : null);
  const arrow = () => h("div", { class: "tp-arrow", "aria-hidden": "true", text: "↓" });
  const parts = [];
  if (p.alert) parts.push(node("alert", `알럿 ${p.alert.name || "—"}`, `${p.alert.service || "—"} · ${fmt.time(p.alert.at)}`));
  if (p.skill) parts.push(arrow(), node("skill", `스킬 ${p.skill.id}@${p.skill.version}`, p.route === "agent" ? "에이전트가 스킬 판정 규칙을 참고해 조사" : "스킬 판정 규칙대로 조사"));
  if (p.steps.length) {
    parts.push(arrow(), h("div", { class: "tp-steps", id: "tp-steps" }, p.steps.map((x) => h("div", { class: `tp-step ${x.ok === false ? "bad" : ""}`, "data-step": x.step },
      h("span", { class: "tp-n", text: x.step ?? "·" }), h("div", null, h("div", { class: "mono small", text: `${x.tool}${x.ok === false ? ` · 실패${x.error ? `(${x.error})` : ""}` : ""}` }), h("div", { class: "small", text: x.purpose || "" }))))),
      p.steps_total > p.steps.length ? h("div", { class: "muted small", text: `… 도구 호출 ${p.steps_total}개 중 앞 ${p.steps.length}개` }) : null);
  }
  if (p.conclusion) parts.push(arrow(), node("end", `결론 ${p.conclusion.cause || "—"}`, p.conclusion.summary, { id: "tp-conclusion" }));
  const causes = p.causes.length ? h("div", { class: "tp-causes", id: "tp-causes" }, p.causes.map((c) => h("details", { class: `tp-cause ${c.chosen ? "chosen" : ""}`, "data-cause": c.cause, "data-chosen": String(!!c.chosen) },
    h("summary", null, h("b", { class: "mono", text: c.cause }), c.chosen ? h("span", { class: "tp-pick", text: c.outside_skill ? " ← 선택(스킬 분기 밖)" : " ← 선택" }) : null,
      c.actions.length ? h("span", { class: "muted small", text: ` · 조치 ${c.actions.join(", ")}` }) : null),
    c.conditions.length ? c.conditions.map((t) => h("div", { class: "mono small tp-cond", text: t })) : h("div", { class: "muted small", text: "조건 기록 없음" })))) : null;
  return h("section", { class: "tp", id: "trace-path" }, h("h3", { style: "margin-top:0", text: "원인 추적 과정" }), ...parts,
    causes ? h("h4", { style: "margin:12px 0 6px", text: `스킬이 가를 수 있었던 원인 (${p.causes.length}) — 눌러서 판정 조건 보기` }) : null, causes,
    h("p", { class: "muted small", text: p.note }));
}

export const TAB_VIEW = {
  hypotheses(r) {
    const final = r.final.length ? h("ul", { class: "checks" }, r.final.map((c) => h("li", { class: (GRADE[c.grade] || GRADE.unresolved)[0] },
      h("b", { text: c.cause }), ` — ${(GRADE[c.grade] || GRADE.unresolved)[1]}(${c.status}) · 근거 ${c.evidence} · 반증 ${c.counter_evidence}`, c.branch ? h("div", { class: "muted small mono", text: c.branch }) : null)))
      : h("div", { class: "empty", text: "확정된 원인 없음" });
    return h("div", null,
      tracePath(r.path),
      r.summary ? h("p", { class: "muted", text: r.summary }) : null,
      h("h3", { text: "최종 원인" }), final,
      ...(r.reinvestigations || []).map((x) => h("div", { class: "muted small", "data-reinv": x.result, text: `재조사 결과: ${x.label}${x.by ? ` (요청 ${x.by})` : ""} — 기존 진단을 그대로 뒀어요` })),
      // 에이전트 경로는 후보를 하나씩 기록하지 않는다 — 빈 표 대신 위 '원인 추적 과정' 도식이 그 자리를 맡는다(W13c)
      ...(r.route === "agent" && !r.candidates.length ? [] : [h("h3", { style: "margin-top:12px", text: `후보 원인 (${r.candidates.length})` }),
      table(["원인", "상태", "근거", "모름", "상태 변화"], r.candidates.map((c) => h("tr", { style: "cursor:default", "data-cause": c.cause },
        h("td", { class: "mono", text: c.cause }), h("td", null, h("span", { class: `chip ${HYP_TONE[c.status] || ""}`, text: c.status })),
        h("td", { text: c.evidence }), h("td", { text: c.unknown }),
        h("td", { class: "muted small", text: c.history.map((x) => x.status).join(" → ") }))), { empty: "결정 노드 기록 없음" })]),
      r.multi ? h("p", { class: "muted small", text: `다중 판정: 원인 ${(r.multi.causes || []).join(", ") || "—"} · 반증 ${(r.multi.refuted || []).join(", ") || "—"}` }) : null,
      h("p", { class: "muted small", text: r.note }));
  },
  timeline(r) {
    // 사건 이정표는 서버가 준 순서(저장 순서) 그대로, 배포는 시작 기준 시각(offset)으로 그 사이에 끼운다
    const rows = [...r.items];
    for (const d of r.deploys) {
      const row = { at: d.at, offset_s: d.offset_s, kind: "deploy", label: `배포 ${d.revision || ""}`.trim() };
      const k = rows.findIndex((x) => x.offset_s != null && d.offset_s != null && x.offset_s > d.offset_s);
      rows.splice(k < 0 ? rows.length : k, 0, row);
    }
    return h("div", null,
      r.deployed_before.length ? h("div", { class: "notice", text: `사건 직전 60분 안 배포 ${r.deployed_before.length}건 — ${r.deployed_before.map((d) => `${d.revision} (${fmt.time(d.at)})`).join(", ")}` }) : null,
      h("ol", { class: "timeline" }, rows.map((x) => h("li", { "data-kind": x.kind },
        h("span", { class: "nowrap muted", text: signed(x.offset_s), title: fmt.time(x.at) }),
        h("span", { class: `chip k-${x.kind}`, text: KIND_LABEL[x.kind] || x.kind }), h("span", { text: x.label })))));
  },
  tokens([t, p]) {
    const label = { ok: "정상", warn: "90% 넘음", limit: "한도 도달", unknown: "예산 기록 없음" }[t.status];
    return h("div", null,
      h("div", { class: "gauge", id: "token-gauge", "data-status": t.status },
        h("div", { class: "label", text: `${t.used.toLocaleString()} / ${t.limit ? t.limit.toLocaleString() : "—"} 토큰 · ${label}${t.budget_exceeded ? " · 예산 초과로 종결" : ""}` }),
        h("div", { class: "track" }, h("div", { class: `fill ${t.status === "warn" ? "warn" : t.status === "limit" ? "bad" : ""}`, style: `width:${Math.min(100, (t.ratio || 0) * 100)}%` }))),
      h("h3", { style: "margin-top:12px", text: "역할별" }),
      table(["역할", "사용(예산 기준)", "원래 토큰"], Object.entries(t.by_role).map(([role, n]) => h("tr", { style: "cursor:default" },
        h("td", { text: role }), h("td", { text: n.toLocaleString() }), h("td", { class: "muted", text: (t.raw_by_role[role] ?? "—").toLocaleString() }))), { empty: "사용 기록 없음" }),
      h("h3", { style: "margin-top:12px", text: `조사 단계별 (${t.steps.length})` }),
      table(["단계", "역할", "행동", "입력", "출력", "캐시 쓰기", "캐시 읽기"], t.steps.map((s) => h("tr", { style: "cursor:default" },
        h("td", { text: s.step ?? "—" }), h("td", { text: s.role || "—" }), h("td", { class: "muted", text: s.action || "—" }),
        h("td", { text: s.input }), h("td", { text: s.output }), h("td", { text: s.cache_write }), h("td", { text: s.cache_read }))), { empty: t.role_steps_without_usage ? `다중 경로 역할 단계 ${t.role_steps_without_usage}개는 단계별 사용량을 남기지 않는다 — 위 역할별 합계를 본다` : t.used ? "단계별 사용량 기록 없음" : "LLM 단계 없음(캐시 경로는 토큰을 쓰지 않음)" }),
      h("p", { class: "muted small", text: t.note }),
      h("p", { class: "muted small", text: `정책: 사건당 ${p.incident_token_budget.toLocaleString()} 토큰, ${Math.round(p.warn_ratio * 100)}% 경고 · ${p.counting} · 초과 시 ${p.on_exceed}` }));
  },
  postmortem(r) {
    const copy = h("button", { text: "마크다운 복사", onclick: async () => {
      try { await navigator.clipboard.writeText(r.markdown); copy.textContent = "복사됨"; } catch { copy.textContent = "복사 실패 — 직접 선택"; }
    } });
    return h("div", { id: "postmortem" },
      h("div", { class: "card-head" }, h("div", { class: "muted small", text: `사건 기록만 근거로 만든 초안(템플릿) · 근거 이벤트 ${r.sources.length}건${r.closed ? "" : " · 아직 종결 전"}` }), copy),
      r.sections.map((s) => h("div", { class: "pm-section", "data-key": s.key }, h("h3", { text: s.title }),
        s.text ? h("p", { text: s.text }) : null,
        s.items ? h("ul", { class: "checks" }, s.items.map((it) => h("li", { class: typeof it === "string" ? "unk" : "ok", text: typeof it === "string" ? it : `${fmt.short(it.at)} ${it.label}` }))) : null,
        s.inferred && s.inferred.length ? h("p", { class: "small", text: `추정 원인: ${s.inferred.join(", ")}` }) : null,
        s.refuted && s.refuted.length ? h("p", { class: "muted small", text: `반증된 후보: ${s.refuted.join(", ")}` }) : null)),);
  },
  path: ([tr, panels]) => pathView(tr, panels, panelState),
  metrics(panels) {
    const axis = chartAxis(panels);
    return h("div", null,
      h("div", { class: "charts" }, panels.map((m) => h("div", { class: "chart", "data-panel": m.panel },
        m.error ? [h("h3", { text: m.panel }), errorBox(m.error)] : [chartHead(m), lineChart(m, m.events || [], axis),
          m.errors ? h("div", { class: "muted small", text: `일부 조회 실패: ${m.errors.map((x) => x.error_kind).join(", ")}${m.errors.some((x) => x.error_kind === "rule_violation") ? " — 테스트베드 실행 시작 이전·3시간 초과 구간은 규격상 조회할 수 없음" : ""}` }) : null,
        ])), chartLegend(panels)));
  },
};

export { UNIT_FMT, latestValue, chartHead, lineChart };
