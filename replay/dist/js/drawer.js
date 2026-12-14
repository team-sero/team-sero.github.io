/* S.E.R.O 콘솔 — 스레드 서랍(목업 '실행 상세'): 조사 단계 자세히 보기(/steps/{call_id})와 대화 답의 근거 보기. 서버 문자열은 모두 textContent 로 넣는다. */
import { api } from "./api.js";
import { fmt, h, pre } from "./ui.js";

export const KIND_LABEL = { record: "기록", event: "이벤트", kg: "지식 그래프", query: "읽기 전용 조회" };
const ID = "step-drawer";

export function closeDrawer() { const el = document.getElementById(ID); if (el) el.remove(); }

function shell(title, sub) {
  closeDrawer();
  const rail = document.querySelector(".thread");
  const r = rail ? rail.getBoundingClientRect() : null;
  const right = r ? Math.max(8, window.innerWidth - r.left + 8) : 16;      // 목업처럼 스레드 레일 왼쪽에 붙는다
  const width = r ? Math.min(480, Math.max(300, r.left - 24)) : 480;
  const body = h("div", { class: "drawer-body" });
  const el = h("aside", { id: ID, class: "drawer", "aria-label": "실행 상세", style: `right:${right}px;width:${width}px` },
    h("div", { class: "drawer-head" }, h("div", { style: "flex:1;min-width:0" }, h("div", { class: "drawer-title", text: title }), sub ? h("div", { class: "muted small", text: sub }) : null),
      h("button", { type: "button", id: "drawer-close", class: "ghost", "aria-label": "닫기", text: "닫기", onclick: closeDrawer })), body);
  document.body.append(el);
  window.addEventListener("hashchange", closeDrawer, { once: true });
  return body;
}

const row = (k, v) => [h("span", { class: "k", text: k }), h("span", { class: "v", text: v == null || v === "" ? "—" : String(v) })];
const section = (label, node) => [h("div", { class: "drawer-sec", text: label }), node];

/** 대화 답의 근거 하나 — 이번 답에 준 근거의 본문(기록 때 마스킹됨). 조사 호출 id 면 단계 자세히로 이어진다. */
export function openEvidence(incidentId, ev) {
  const body = shell(`근거 · ${KIND_LABEL[ev.kind] || ev.kind}`, ev.title);
  body.append(h("div", { class: "drawer-note", text: "이 답이 인용한 근거예요. 본문은 마스킹해서 보여 줘요." }),
    h("div", { class: "drawer-grid" }, row("종류", KIND_LABEL[ev.kind] || ev.kind), row("id", ev.id)), ...section("본문", pre(ev.text || "")));
  if (String(ev.id).startsWith("mcp-")) body.append(h("div", { style: "margin-top:10px" }, h("button", { type: "button", class: "ghost", id: "evi-open-step", text: "조사 단계 자세히 보기", onclick: () => openStep(incidentId, ev.id) })));
}

/** 조사 단계 하나 — LLM 호출(기록된 것)·도구 입출력·trace·LangSmith 에서 찾는 키. */
export async function openStep(incidentId, callId, n) {
  const body = shell(`단계 ${n || ""}`.trim(), "불러오는 중…");
  let s;
  try { s = await api(`/incidents/${encodeURIComponent(incidentId)}/steps/${encodeURIComponent(callId)}`); } catch (e) {
    body.replaceChildren(h("div", { class: "notice bad", role: "alert", text: e.message }));
    return;
  }
  if (!document.getElementById(ID)) return;           // 기다리는 사이 닫혔다
  const d = document.getElementById(ID);
  d.querySelector(".drawer-title").textContent = `단계 ${s.n || n || ""} · ${s.tool || ""}`.replace("단계  ", "단계 ");
  d.querySelector(".drawer-head .muted").textContent = `${s.role ? `${s.role} 에이전트` : s.route === "cache" ? "스킬 실행" : "도구 호출"} · ${fmt.short(s.at)}${s.elapsed_s != null ? ` · 소요 ${s.elapsed_s.toFixed(2)}초` : ""}`;
  const u = s.llm && s.llm.usage;
  const ls = s.langsmith || {};
  body.replaceChildren(
    h("div", { class: "drawer-note", text: "이벤트 저장소에 남은 기록을 마스킹해서 보여 줘요." }),
    h("div", { class: "drawer-grid" },
      row("call", s.call_id), row("run", s.trace.run_id), row("trace", s.trace.trace_id || "기록 없음(스팬 꺼짐)"), row("span", s.trace.span_id || "기록 없음"),
      row("결과", s.ok == null ? "—" : s.ok ? (s.empty ? "성공(빈 결과)" : "성공") : `실패 ${s.error_kind || ""}`),
      row("모델", s.llm ? `${s.llm.model} (지금 설정값)` : "LLM 호출 없음"),
      row("토큰", u ? `입력 ${u.input.toLocaleString("en-US")} · 출력 ${u.output.toLocaleString("en-US")} · 캐시 읽기 ${u.cache_read.toLocaleString("en-US")}` : s.llm ? "기록 없음" : "—"),
      row("태그", `incident_id=${s.incident_id}`), s.node_id ? row("노드", `${s.node_id}${s.skill_id ? ` (${s.skill_id})` : ""}`) : []),
    ...section("프롬프트 발췌", s.llm
      ? h("div", { class: "drawer-box", text: (s.llm.purpose ? `이 단계에서 LLM 이 확인하려던 것: ${s.llm.purpose}\n\n` : "") + (s.llm.prompt_excerpt || s.llm.note) })
      : h("div", { class: "drawer-box", text: "이 단계는 스킬(절차)이 정한 도구 호출이라 LLM 프롬프트가 없어요." })),
    ...section("도구 입력", pre(s.tool_input.text || "{}")),
    ...section("도구 출력", s.tool_output ? pre((s.tool_output.error ? `오류: ${s.tool_output.error}\n` : "") + (s.tool_output.text || "") + (s.tool_output.truncated ? "\n… (길어서 잘렸어요)" : "")) : h("div", { class: "drawer-box", text: "결과 기록이 아직 없어요." })),
    h("div", { class: "drawer-warn", text: "토큰, 계정, 내부 주소는 마스킹해서 보여 줘요." }),
    h("div", { class: "drawer-box small" }, ls.url ? h("a", { href: ls.url, target: "_blank", rel: "noopener", text: "LangSmith에서 열기 ↗" }) : `LangSmith(${ls.enabled ? `${ls.mode} · ${ls.project}` : "꺼짐"}): 링크는 기록하지 않아요 — 프로젝트에서 thread_id=${(ls.find_by || {}).thread_id} · run_id=${(ls.find_by || {}).run_id || "—"} 로 찾아요.`));
}
