/* S.E.R.O 콘솔 — 런북(.md) 업로드 패널: 파일 고르기 → 변환 5단계 진행 → 끝나면 변환 결과 검토로.
   변환은 서버에서 한 번에 끝나지만 단계별 결과(걸린 시간·건수)는 실제 파이프라인 값이다 — 응답이 오면 단계를 차례로 보여 준다. */
import { api } from "./api.js";
import { nameOrAsk } from "./card.js";
import { gen } from "./runtime.js";
import { h } from "./ui.js";

const MAX = 256 * 1024;
const STAGES = ["마크다운 파싱", "섹션·단계 구조 추출", "스킬 스키마 매핑", "누락 항목 보완 (에이전트)", "스키마 검증 · 일관성 검사"];
const kb = (n) => (n < 1024 ? `${n}B` : `${(n / 1024).toFixed(1)}KB`);

export function uploadPanel(ctx) {
  const up = ctx.st.up;
  if (!up || up.state === "idle") return h("span", { hidden: true });
  const close = h("button", { class: "sk-x", "aria-label": "닫기", onclick: () => { ctx.st.up = { state: "idle" }; ctx.paintUp(); }, text: "✕" });
  const head = h("div", { class: "sk-uphead" }, h("h3", { text: "런북을 스킬로 변환" }), close);
  const box = h("section", { class: "card sk-up", id: "sk-up" }, head);

  const choose = async (file) => {
    if (!file) return;
    if (!/\.(md|markdown)$/i.test(file.name)) { ctx.st.up = { state: "pick", error: "마크다운(.md·.markdown) 파일만 올릴 수 있어요" }; ctx.paintUp(); return; }
    if (file.size > MAX) { ctx.st.up = { state: "pick", error: `파일은 ${MAX / 1024}KB 이하여야 해요(지금 ${kb(file.size)})` }; ctx.paintUp(); return; }
    let text;
    try { text = await file.text(); } catch { ctx.st.up = { state: "pick", error: "파일을 읽지 못했어요" }; ctx.paintUp(); return; }
    ctx.st.up = { state: "ready", name: file.name, size: file.size, text }; ctx.paintUp();
  };
  const convert = async () => {
    const by = await nameOrAsk();
    if (!by) { ctx.st.up = { ...up, error: "이름을 입력해야 변환할 수 있어요" }; ctx.paintUp(); return; }
    const { name, text } = up, g = ctx.g;
    ctx.st.up = { state: "converting", name, shown: 0, running: true }; ctx.paintUp();
    let res;
    try { res = await api("/convert/upload", { method: "POST", body: { filename: name, text, by } }); }
    catch (e) { if (g === gen) { ctx.st.up = { state: "error", name, text, size: up.size, error: e.message, code: e.detail && e.detail.code }; ctx.paintUp(); } return; }
    if (g !== gen) return;
    ctx.st.up = { state: "converting", name, res, shown: 0 }; ctx.paintUp();
    for (let i = 1; i <= STAGES.length; i++) {          // 단계별 결과를 차례로 — 값은 모두 서버가 잰 것
      await new Promise((r) => setTimeout(r, 280));
      if (g !== gen) return;
      ctx.st.up = { ...ctx.st.up, shown: i }; ctx.paintUp();
    }
    ctx.st.up = { state: "done", name, res };
    await ctx.refresh(res.skill_id);
    ctx.go({ skill: res.skill_id, tab: "review", ver: null });
    ctx.paintUp();
  };

  if (up.state === "pick" || up.state === "ready" || up.state === "error") {
    const input = h("input", { type: "file", accept: ".md,.markdown,text/markdown", id: "sk-file", hidden: true, onchange: (e) => choose(e.target.files[0]) });
    const drop = h("div", { class: "sk-drop", id: "sk-drop", tabindex: "0", role: "button", onclick: () => input.click(),
      ondragover: (e) => { e.preventDefault(); drop.classList.add("over"); }, ondragleave: () => drop.classList.remove("over"),
      ondrop: (e) => { e.preventDefault(); drop.classList.remove("over"); choose(e.dataTransfer.files[0]); },
      onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } },
      text: ".md 파일을 끌어다 놓거나 선택하세요" });
    box.append(drop, input,
      up.error ? h("div", { class: "notice bad", id: "sk-up-error", role: "alert", text: up.error }) : null,
      h("div", { class: "sk-upfile" }, up.name ? h("span", { class: "mono", text: up.name }) : h("span", { class: "muted", text: "선택한 파일 없음" }),
        up.name ? h("span", { class: "muted small", text: kb(up.size || 0) }) : null,
        h("button", { class: "primary", id: "sk-convert", disabled: up.state === "ready" || (up.state === "error" && up.text) ? null : true, onclick: convert, text: "에이전트로 변환" })),
      h("div", { class: "muted small", text: `에이전트가 마크다운을 읽고 스킬 스키마에 맞춰 작성해요. 원문에 없는 항목은 보완하거나 검토 필요로 표시해요. ${kb(MAX)} 이하 .md 만 받고, 비밀값은 가려서 저장해요.` }));
    if (up.state === "error") box.querySelector("#sk-convert").disabled = false;
    return box;
  }
  const res = up.res, shown = up.state === "done" ? STAGES.length : up.shown || 0;
  box.append(h("div", { class: "sk-stages", id: "sk-stages" }, STAGES.map((label, i) => {
    const row = res && res.stages && res.stages[i];
    const state = !res ? (i === 0 ? "now" : "wait") : i < shown ? "done" : i === shown ? "now" : "wait";
    return h("div", { class: `sk-stage ${state}`, "data-stage": i, "data-state": state },
      h("span", { class: "sk-dot" }), h("span", { class: "sk-stl", text: label }),
      h("span", { class: "sk-std muted small", text: state === "done" && row ? row.detail : "" }),
      h("span", { class: "small", text: state === "done" ? `완료${row ? ` · ${row.ms}ms` : ""}` : state === "now" ? "진행 중" : "대기" }));
  })));
  if (up.state === "done" || (res && shown >= STAGES.length)) box.append(h("div", { class: "notice ok", id: "sk-up-done", text: "변환을 마쳤어요. 아래 '변환 결과 검토'에서 확인해 주세요." }));
  return box;
}
