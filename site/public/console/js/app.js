/* S.E.R.O 콘솔 — 경로·토큰 대화상자. */
import { TOKEN_KEY, store } from "./api.js";
import { renderAgent } from "./agent.js";
import { renderDetail } from "./detail.js";
import { renderBudget } from "./budget.js";
import { renderKnowledge } from "./knowledge.js";
import { updateLauncher } from "./launcher.js";
import { renderOverview } from "./overview.js";
import { renderPlaybook } from "./playbook.js";
import { renderPost } from "./post.js";
import { app, clearTimers, every, gen } from "./runtime.js";
import { renderRunbook, renderSkills } from "./skills.js";
import { renderTimeline } from "./timeline.js";
import { renderTool, renderTools } from "./tools.js";
import { BUILT, initShell, refreshWaiting, renderUnbuilt, screenOf, updateShell } from "./shell.js";
import { h } from "./ui.js";

async function route() {
  clearTimers();
  const g = gen;
  const [path, query = ""] = location.hash.replace(/^#/, "").split("?");
  const params = new URLSearchParams(query);
  const screen = screenOf(path);
  updateShell(screen, params);
  updateLauncher(screen);
  const m = path.match(/^\/(incidents|skills|runbooks|tools)\/([^/]+)$/);
  refreshWaiting();
  every(g, 10000, refreshWaiting);
  let id = null;
  try { id = m ? decodeURIComponent(m[2]) : null; } catch { app.replaceChildren(h("div", { class: "notice bad", text: "잘못된 주소입니다" })); return; }
  if (m && m[1] === "incidents") await renderDetail(id, g);
  else if (m && m[1] === "skills") await renderSkills(new URLSearchParams({ skill: id, tab: params.get("tab") || "review" }), g);
  else if (m && m[1] === "runbooks") await renderRunbook(id, g);
  else if (m && m[1] === "tools") await renderTool(id, params, g);
  else if (path === "/skills") await renderSkills(params, g);
  else if (path === "/knowledge") await renderKnowledge(params, g);
  else if (path === "/tools") await renderTools(params, g);
  else if (path === "/playbook") await renderPlaybook(g);
  else if (path === "/timeline") await renderTimeline(params, g);
  else if (path === "/post") await renderPost(params, g);
  else if (path === "/budget") await renderBudget(params, g);
  else if (path === "/agent") await renderAgent(params, g);
  else if (!BUILT.has(screen)) renderUnbuilt(app, screen);
  else await renderOverview(params, g);
}

const dialog = document.getElementById("token-dialog");
document.getElementById("token-btn").addEventListener("click", () => {
  document.getElementById("token-input").value = "";
  dialog.showModal();
});
dialog.addEventListener("close", () => {
  if (dialog.returnValue === "save") store.set(TOKEN_KEY, document.getElementById("token-input").value.trim());
  if (dialog.returnValue === "clear") store.set(TOKEN_KEY, "");
  route();
});
initShell();
window.addEventListener("hashchange", route);
route();
