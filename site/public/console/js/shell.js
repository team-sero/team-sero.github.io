/* S.E.R.O 콘솔 — 뼈대(G1): 왼쪽 사이드바 3분류(운영: 인시던트·지식·표준·에이전트 관리) + 분류별 서브탭 + 머리(제목·검색). 목업의 구조·순서·라벨·아이콘 그대로. */
import { APPROVER_KEY, api, store } from "./api.js";
import { setPending } from "./launcher.js";
import { h } from "./ui.js";

const NS = "http://www.w3.org/2000/svg";
const icon = (d) => {
  const svg = document.createElementNS(NS, "svg");
  for (const [k, v] of Object.entries({ width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) svg.setAttribute(k, v);
  const p = document.createElementNS(NS, "path");
  p.setAttribute("d", d);
  svg.append(p);
  return svg;
};

// [화면 키, 서브탭 라벨, 주소] — 화면 키는 route() 의 screenOf() 와 같다
export const GROUPS = [
  { key: "inc", label: "인시던트", home: "#/", icon: "M12 4 3 20h18L12 4Zm0 6v5m0 3h.01",
    subs: [["overview", "목록", "#/"], ["timeline", "타임라인", "#/timeline"], ["post", "회고·후속 조치", "#/post"]] },
  { key: "kn", label: "지식·표준", home: "#/knowledge", icon: "M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2V5Zm4 3h6M8 12h6",
    subs: [["knowledge", "지식 그래프", "#/knowledge"], ["skills", "런북·스킬", "#/skills"], ["playbook", "플레이북", "#/playbook"]] },
  { key: "ag", label: "에이전트 관리", home: "#/agent", icon: "M12 3v4M12 17v4M3 12h4M17 12h4M7 7l2 2M15 15l2 2M17 7l-2 2M9 15l-2 2",
    subs: [["agent", "변경·품질·자율", "#/agent"], ["tools", "툴 연동", "#/tools"], ["budget", "토큰 예산", "#/budget"]] },
];
const NEXT_ROUND = { label: "담당자 에스컬레이션", icon: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2Zm4 4a2 2 0 0 0 4 0" };
const TITLES = { overview: "인시던트", detail: "인시던트 상세", skills: "런북 스킬화", knowledge: "지식 그래프", playbook: "팀 AI SRE 플레이북",
  post: "회고·후속 조치", budget: "토큰 예산", tools: "툴 연동", agent: "에이전트 변경 관리", timeline: "타임라인 모니터링" };
export const BUILT = new Set(["overview", "detail", "timeline", "knowledge", "skills", "playbook", "tools", "post", "budget", "agent"]);      // 화면이 있는 것

export function screenOf(path) {
  if (path.startsWith("/incidents/")) return "detail";
  const m = path.match(/^\/(skills|runbooks|knowledge|tools|playbook|timeline|post|agent|budget)/);
  return m ? (m[1] === "runbooks" ? "skills" : m[1]) : "overview";
}
const groupOf = (screen) => (GROUPS.find((x) => x.subs.some((s) => s[0] === screen)) || GROUPS[0]);

export function initShell() {
  const nav = document.getElementById("nav");
  nav.replaceChildren(
    h("div", { class: "head", text: "운영" }),
    ...GROUPS.map((x) => h("a", { href: x.home, "data-nav": x.key, "data-group": x.key }, icon(x.icon), h("span", { class: "label", text: x.label }),
      x.key === "inc" ? h("span", { class: "count", id: "waiting-badge", hidden: true, title: "승인 대기 사건 수", text: "0" }) : null)),
    h("div", { class: "head", text: "다음 라운드에 추가" }),
    h("div", { class: "off", "aria-disabled": "true" }, icon(NEXT_ROUND.icon), h("span", { class: "label", text: NEXT_ROUND.label }), h("span", { class: "tag", text: "예정" })));
  document.getElementById("who").addEventListener("click", () => askName());
  document.querySelector("#who-dialog form").addEventListener("submit", (e) => {      // 저장 전에 승인자와 같은 형식을 검사한다(서버 규칙: 영문·숫자로 시작, 영문·숫자·._@ - 공백, 64자)
    const v = document.getElementById("who-input").value.trim(), bad = e.submitter && e.submitter.value === "save" && v !== "" && !NAME_RE.test(v);
    document.getElementById("who-error").hidden = !bad;
    if (bad) e.preventDefault();
  });
  const search = document.getElementById("search");
  search.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const v = search.value.trim();
    const [path, query = ""] = location.hash.slice(1).split("?");
    const p = new URLSearchParams(path === "/" || path === "" ? query : "");      // 개요에서 검색하면 다른 필터(심각도·상태·구간)를 유지
    v ? p.set("q", v) : p.delete("q");
    location.hash = p.toString() ? `#/?${p}` : "#/";
  });
}

export function updateShell(screen, params) {
  const grp = groupOf(screen);
  document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("active", a.dataset.group === grp.key));
  const tabs = document.getElementById("subtabs");
  tabs.hidden = screen === "detail";           // 목업: 상세 화면엔 서브탭이 없다
  tabs.replaceChildren(...grp.subs.map(([key, label, href]) => h("a", { href, role: "tab", "data-nav": key, "aria-selected": String(key === screen), class: key === screen ? "active" : "", text: label })));
  document.getElementById("screen-title").textContent = TITLES[screen] || "";
  document.title = `${TITLES[screen] || "콘솔"} · S.E.R.O 콘솔`;
  const search = document.getElementById("search");
  if (screen === "overview") search.value = (params && params.get("q")) || "";
  refreshWho();
}

export const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._@ -]{0,63}$/;

export function refreshWho() {
  const who = document.getElementById("who"), name = store.get(APPROVER_KEY, localStorage);
  who.hidden = false; who.textContent = name || "이름 입력"; who.dataset.empty = String(!name);
}
/** 머리의 이름 칸 — 승인·반려·에스컬레이션에 남는 이름. 저장하면 새 이름을, 취소하면 지금 이름(없으면 빈 문자열)을 돌려준다. */
export function askName() {
  const dlg = document.getElementById("who-dialog"), input = document.getElementById("who-input");
  input.value = store.get(APPROVER_KEY, localStorage);
  return new Promise((resolve) => {
    dlg.addEventListener("close", () => {
      if (dlg.returnValue === "save") store.set(APPROVER_KEY, input.value.trim(), localStorage);
      refreshWho();
      resolve(store.get(APPROVER_KEY, localStorage));
    }, { once: true });
    dlg.returnValue = "";
    document.getElementById("who-error").hidden = true;
    dlg.showModal();
  });
}

export async function refreshWaiting() {
  try {
    const r = await api("/incidents?status=awaiting_approval");
    const b = document.getElementById("waiting-badge");
    b.textContent = r.count; b.hidden = !r.count;
    setPending(r.items);
  } catch { /* 배지는 최선 노력 */ }
}

// 사이드바에는 있으나 화면이 아직 없는 메뉴 — 목업에도 따로 정한 빈 문구가 없어 사실만 적는다
export function renderUnbuilt(app, screen) {
  app.replaceChildren(h("div", { class: "empty-screen", "data-screen": screen, text: "아직 연결된 화면이 없어요. 이 메뉴에서 보여 줄 내용이 만들어지면 여기에 나와요." }));
}
