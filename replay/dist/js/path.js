/* S.E.R.O 콘솔 — 구간 분석 탭(목업): 느린 트레이스 span 워터폴 + 이탈 지표. 트레이스가 없으면 '트레이스 없음'(수치를 지어내지 않는다). */
import { h } from "./ui.js";

const REASON = {
  tool_not_enabled: "테스트베드 조회 도구에 트레이스(Tempo)가 없어요.",
  no_range: "조회할 시간대가 없어요.",
  request_failed: "트레이스를 불러오지 못했어요.",
  rule_violation: "조회 규칙에 맞지 않아 테스트베드가 거절했어요.",
  timeout: "테스트베드가 제때 답하지 않았어요.",
  transient: "테스트베드에 연결하지 못했어요.",
  upstream: "테스트베드 쪽 오류예요.",
  unavailable: "테스트베드에 트레이스 저장소(Tempo)가 연결돼 있지 않아요.",
  invalid: "요청 형식을 테스트베드가 받아들이지 않았어요.",
  role_forbidden: "이 화면에서 쓸 수 없는 조회예요.",
  error: "조회 중 오류가 났어요.",
};
const dur = (ms) => (ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(1)}s`);

function waterfall(t) {
  const total = Math.max(t.duration_ms, 1);
  return t.spans.map((s) => {
    const left = Math.min(100, (s.offset_ms / total) * 100), w = Math.max(1.5, (s.duration_ms / total) * 100);
    return h("div", { class: "wf-row", "data-error": String(s.error), "data-span": s.span_id, style: "display:grid;grid-template-columns:minmax(110px,170px) 1fr;gap:10px;align-items:center;padding:5px 0;border-top:1px solid #1B232D" },
      h("div", { style: `font-size:13px;padding-left:${s.depth * 12}px;min-width:0;overflow-wrap:anywhere`, text: `${s.service} · ${s.name}` }),
      h("div", null,
        h("div", { style: "position:relative;height:16px;background:#0F1318;border-radius:3px" },
          h("div", { class: "wf-bar", style: `position:absolute;left:${left.toFixed(2)}%;width:${Math.min(w, 100 - left).toFixed(2)}%;top:0;bottom:0;border-radius:3px;background:${s.error ? "#E0605A" : "#4C9F7C"}` })),
        h("div", { style: "display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:12px;margin-top:2px" },
          h("span", { style: "font-family:'JetBrains Mono',monospace", text: dur(s.duration_ms) }),
          h("span", { style: "color:#8794A6", text: `+${dur(s.offset_ms)}` }),
          s.error ? h("span", { style: "padding:0 8px;border-radius:999px;color:#FF8A8A;background:rgba(255,107,107,.16)", text: "오류" }) : null)));
  });
}

export function pathView(tr, panels, panelState) {
  const host = h("div", { style: "margin-top:14px" });
  const body = h("div", { id: "wf-body" });
  const show = (i) => {
    const t = tr.traces[i];
    body.replaceChildren(h("div", { style: "font-size:12px;color:#93A0B2;margin-bottom:8px", id: "wf-head", text: `느린 트레이스 ${tr.service} · 총 ${dur(t.duration_ms)} · span ${t.span_count ?? t.spans.length}개${t.hidden_spans ? ` (외 ${t.hidden_spans}개는 표시하지 않음)` : ""}` }), ...waterfall(t));
    picks.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
  };
  const picks = tr.traces.length > 1 ? tr.traces.map((t, i) => h("button", { class: "wf-pick", "data-trace": t.trace_id, text: `${dur(t.duration_ms)}${t.error ? " · 오류" : ""}`, onclick: () => show(i) })) : [];
  if (!tr.available || !tr.traces.length) {
    host.append(h("div", { class: "empty", id: "path-empty", text: "트레이스 없음" }),
      tr.reason || !tr.available ? h("div", { class: "muted small", id: "path-reason", text: REASON[tr.reason] || `조회하지 못했어요(${tr.reason || "알 수 없음"}).` }) : null);
  } else {
    if (picks.length) host.append(h("div", { style: "display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px" }, picks));
    host.append(body);
    show(0);
  }
  const dev = panels.filter((m) => !m.error && m.series && m.series.some((s) => s.points.length));
  if (dev.length) {
    host.append(h("div", { style: "margin-top:14px;font-size:12px;color:#93A0B2" }, "이탈 지표"),
      ...dev.map((m) => {
        let v = null;
        for (const s of m.series) { const p = s.points[s.points.length - 1]; if (p && (v == null || p[1] > v)) v = p[1]; }
        const st = panelState(m, v);
        return h("div", { class: "dev-row", style: "display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;padding:5px 0;border-top:1px solid #1B232D;font-size:13px" },
          h("span", { text: m.title }), h("span", { style: "font-family:'JetBrains Mono',monospace", text: st.cur }),
          h("span", { style: `color:${st.bad ? "#FF8A8A" : "#7BE0C6"}`, text: st.bad ? st.status : "정상" }), h("span", { style: "color:#8794A6", text: st.range }));
      }));
  }
  return host;
}
