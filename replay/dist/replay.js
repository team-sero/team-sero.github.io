/* S.E.R.O 콘솔 체험 — 재생 레이어.
   콘솔 코드는 그대로 두고 API 호출(fetch)만 녹화 응답으로 돌려준다. 서버·클러스터·LLM 비용이 들지 않는다.
   주소: ?step=A-3 또는 ?play=A-3 (시작 창을 건너뛰고 안내 모드로 그 단계) · ?free=A (자유 둘러보기) · &rec=1 (촬영 모드: 덮개·안내 막대·패널 숨김, ] [ 로 단계 이동)
   Esc: 안내 · 자동 진행 중 시나리오 선택으로 돌아간다(열린 대화상자 · 서랍이 있으면 그것부터 닫는다).
   사이트 안 상대 경로만 쓴다(../videos.json · ../captures/ · ../console-m/ · ../blog/<slug>/) — base 경로(/sero-archive/console/)에서도 그대로 동작.
   폭 900px 미만이면 휴대폰 화면(../console-m/)으로 옮긴다.
   단계 안의 응답은 '쓰기 요청을 몇 번 재생했는지(phase)'로 고른다 — 승인 전 화면에 승인 뒤 응답이 나오지 않게. */
(() => {
  "use strict";
  const realFetch = window.fetch.bind(window);
  const RealDate = window.Date;
  let offset = 0;                                   // 녹화 시각에 맞춘 가짜 시계(“3분 전” 같은 표시가 녹화 때와 같게)
  class FakeDate extends RealDate {
    constructor(...a) { if (a.length === 0) super(RealDate.now() + offset); else super(...a); }
    static now() { return RealDate.now() + offset; }
  }
  window.Date = FakeDate;
  try { delete window.EventSource; } catch { window.EventSource = undefined; }      // 실시간 스트림 대신 콘솔의 2초 폴링을 쓰게

  const qs = new URLSearchParams(location.search);
  const AUTO = qs.get("auto") === "1";             // 자동 진행: 시나리오를 고르면 화면 이동·누르기를 스스로 한다(촬영 모드 포함)
  // 디스코드 온콜(로컬 중계 tools/oncall_relay.py 로 열었을 때): 컴퓨터(?oncall=1)는 승인 단계에서 휴대폰을 기다리고,
  // 휴대폰은 디스코드 알림의 링크(?answer=<id>)로 같은 콘솔의 승인 화면을 열어 승인한다
  const ONCALL = qs.get("oncall") === "1";
  const PHONE = (/^[a-z0-9]{6,16}$/.exec(qs.get("answer") || "") || [null])[0];
  const EMBED = !!PHONE && qs.get("embed") === "1" && window.parent !== window;     // 가상 휴대폰(부모 콘솔) 안에 열린 승인 화면 — 중계 대신 부모에게 알린다
  const RELAY = `${location.origin}/__oncall`;
  const REC = qs.get("rec") === "1" || AUTO || !!PHONE;
  const realST = window.setTimeout.bind(window);
  if (AUTO) window.setTimeout = (fn, d, ...a) => realST(fn, typeof d === "number" && d >= 2000 ? d / 4 : d, ...a);      // 자동 진행: 콘솔 폴링(2·3·5초)을 4배 빠르게 — 녹화 응답이 차례로 채워지는 시간을 줄인다
  const MOBILE = "../console-m/";
  const NARROW = window.matchMedia("(max-width: 899px)");
  const qStep = qs.get("step") || qs.get("play");
  if (!REC && NARROW.matches) {                     // 휴대폰: 콘솔 대신 단계 목록·단계 영상
    location.replace(MOBILE + (qStep ? `?step=${encodeURIComponent(qStep)}` : ""));
    return;
  }
  const VIDEO_KEY = "sero.replay.video";
  const DEFAULT_WHO = "yunjae";
  const APPROVER_KEY = "sero.console.approver";
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const S = { idx: null, sc: null, i: 0, ph: 0, tgt: 0, mode: "start", cur: new Map(), len: new Map(), at: new Map(), panel: false, activated: -1, scrolled: -1, video: lsGet(VIDEO_KEY) === "1" };
  const miss = [];                                  // 녹화에 없어 돌려주지 못한 요청(점검용)
  let readyResolve; const ready = new Promise((r) => (readyResolve = r));
  const sleep = (ms) => new Promise((r) => realST(r, ms));
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* 저장 불가 */ } };

  /* ---------- 녹화 응답 찾기 ---------- */
  const step = () => S.sc.steps[S.i];
  const pathOnly = (k) => k.split("?")[0];
  function pickGet(key) {
    const st = step(), ph = S.mode === "free" ? Infinity : S.ph;
    const seq = st.ex[key];
    if (seq) {
      const ok = seq.filter((e) => e[2] <= ph);
      if (ok.length) {
        const top = Math.max(...ok.map((e) => e[2]));
        const grp = ok.filter((e) => e[2] === top);
        const ck = `${key}@${top}`, c = S.cur.get(ck) || 0;
        S.cur.set(ck, c + (AUTO ? 2 : 1)); S.len.set(ck, grp.length); S.at.set(ck, RealDate.now());
        return grp[Math.min(c, grp.length - 1)];      // 자동 진행은 두 칸씩 — 끝을 넘으면 마지막 칸
      }
    }
    // 이 단계에 없으면: 같은 요청 → 앞 단계의 마지막 응답, 뒤 단계의 첫 응답 → 쿼리만 다른 요청(같은 순서, 이 단계 포함)
    const steps = S.sc.steps, last = (v) => v[v.length - 1];
    const eqs = [(k) => k === key, (k) => pathOnly(k) === pathOnly(key)];
    for (let m = 0; m < eqs.length; m++) {
      const eq = (k) => k.startsWith("GET ") && eqs[m](k);
      if (m === 1) for (const k of Object.keys(st.ex)) if (eq(k)) return last(st.ex[k].filter((e) => e[2] <= ph).length ? st.ex[k].filter((e) => e[2] <= ph) : st.ex[k]);
      for (let j = S.i - 1; j >= 0; j--) for (const k of Object.keys(steps[j].ex).reverse()) if (eq(k)) return last(steps[j].ex[k]);
      for (let j = S.i + 1; j < steps.length; j++) for (const k of Object.keys(steps[j].ex)) if (eq(k)) return steps[j].ex[k][0];
    }
    return null;
  }
  function pickWrite(key) {
    const st = step(), seq = st.ex[key];
    if (seq) {
      const e = seq.find((x) => x[2] === S.ph) || seq.find((x) => x[2] >= S.ph) || seq[seq.length - 1];
      if (S.mode !== "free" && e[2] >= S.ph) S.ph = e[2] + 1;
      return e;
    }
    const steps = S.sc.steps;
    for (let j = S.i + 1; j < steps.length; j++) if (steps[j].ex[key]) return steps[j].ex[key][0];
    for (let j = S.i - 1; j >= 0; j--) if (steps[j].ex[key]) return steps[j].ex[key][steps[j].ex[key].length - 1];
    return null;
  }
  const respond = (status, body) => new Response(typeof body === "string" ? body : JSON.stringify(body),
    { status, headers: { "Content-Type": typeof body === "string" ? "text/plain; charset=utf-8" : "application/json" } });

  window.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input.url;
    if (!url.startsWith("/") || url.startsWith("//")) return realFetch(input, init);
    await ready;
    const method = (init.method || "GET").toUpperCase(), key = `${method} ${url}`;
    if (method === "GET") {
      await sleep(60);
      const e = pickGet(key);
      if (!e) { miss.push(`${S.sc.key}/${step().id} ${key}`); if (S.mode === "free") toast("체험판에 녹화되지 않은 화면이에요"); return respond(404, { detail: { message: "체험판에 녹화되지 않은 화면이에요", code: "REPLAY_MISSING" } }); }
      return respond(e[0], S.sc.R[e[1]]);
    }
    if (S.mode === "free") { toast("자유 둘러보기는 보기 전용이에요 · 직접 해 보려면 시나리오를 고르세요"); return respond(409, { detail: { message: "자유 둘러보기는 보기 전용이에요", code: "REPLAY_FREE" } }); }
    const e = pickWrite(key);
    if (!e) { miss.push(`${S.sc.key}/${step().id} ${key}`); toast("체험판은 녹화된 흐름만 진행합니다"); return respond(409, { detail: { message: "체험판은 녹화된 흐름만 진행합니다", code: "REPLAY_ONLY" } }); }
    await sleep(/thread|revise|draft|convert|generate|qualify|learn/.test(url) ? 1400 : 500);
    paintPanel();
    return respond(e[0], S.sc.R[e[1]]);
  };

  /* ---------- 화면 요소 ---------- */
  const el = (t, a = {}, ...c) => {
    const n = document.createElement(t);
    for (const [k, v] of Object.entries(a)) {
      if (v == null || v === false) continue;
      if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? "" : v);
    }
    for (const x of c.flat()) if (x != null) n.append(x);
    return n;
  };
  const UI = {};
  function mountUI() {
    document.documentElement.classList.add("rp");
    if (REC && !AUTO) document.documentElement.classList.add("rp-rec");
    if (PHONE) document.documentElement.classList.add("rp-phone");
    UI.ring = el("div", { id: "rp-ring", "aria-hidden": "true" });
    UI.veil = el("div", { id: "rp-veil", "aria-hidden": "true" });
    UI.bubble = el("div", { id: "rp-bubble", role: "status" });
    UI.bar = el("div", { id: "rp-bar", role: "navigation", "aria-label": "체험 안내" });
    UI.panel = el("aside", { id: "rp-panel", "aria-label": "뒤에서 일어나는 일" });
    UI.toast = el("div", { id: "rp-toast", role: "alert" });
    UI.band = el("div", { id: "rp-band", hidden: true, text: "시뮬레이터 데이터 · 개선 루프의 입력(스킬 실행 기록)이 실측 경로에 없어, 시뮬레이터 42회 실행으로 만든 화면이에요" });
    UI.modal = el("div", { id: "rp-modal", hidden: true });
    UI.video = el("aside", { id: "rp-video", hidden: true, "aria-label": "단계 영상" });
    UI.cap = el("div", { id: "rp-cap", role: "status", "aria-live": "polite" });
    UI.cursor = el("div", { id: "rp-cursor", "aria-hidden": "true" }, el("span", { class: "rp-ck" }));
    UI.cursor.insertAdjacentHTML("beforeend", '<svg width="26" height="30" viewBox="0 0 26 30"><path d="M2 2 L2 24 L8 18.5 L12 28 L16.5 26 L12.5 16.8 L20.5 16.8 Z" fill="#fff" stroke="#0D1320" stroke-width="2" stroke-linejoin="round"/></svg>');
    UI.narrow = el("div", { id: "rp-narrow" }, el("div", {}, el("b", { text: "콘솔 체험은 컴퓨터 화면에 맞춰져 있어요" }),
      el("p", { text: "좁은 화면에서는 단계 영상으로 보여 드려요. 직접 눌러 보려면 넓은 화면에서 열어 주세요." }),
      el("div", { class: "rp-row" },
        el("a", { class: "primary", href: MOBILE, onclick: (e) => { e.currentTarget.href = MOBILE + (S.sc && S.mode === "guide" ? `?step=${step().id}` : ""); }, text: "단계 영상으로 보기" }),
        el("button", { type: "button", text: "링크 복사", onclick: copyLink }))));
    UI.vp = el("div", { id: "rp-vp", hidden: true, "aria-label": "온콜 담당자의 휴대폰" });
    UI.phone = el("div", { id: "rp-phone", hidden: true, role: "dialog", "aria-modal": "true", "aria-live": "polite" });
    UI.phoneBar = el("div", { id: "rp-phonebar", hidden: !PHONE || EMBED, role: "status", text: "SERO 온콜 승인 · '승인하고 실행'을 누르면 컴퓨터 화면이 다음 단계로 넘어갑니다." });
    document.body.append(UI.veil, UI.ring, UI.band, UI.bubble, UI.bar, UI.panel, UI.video, UI.toast, UI.modal, UI.narrow, UI.cap, UI.cursor, UI.phone, UI.phoneBar, UI.vp);
    document.addEventListener("click", guard, true);
    document.addEventListener("keydown", (e) => {
      if (e.target.closest && e.target.closest("input,textarea,select")) return;
      if (e.key === "]") { e.preventDefault(); next(); }
      if (e.key === "[") { e.preventDefault(); prev(); }
      if (e.key === "Escape" && S.mode === "guide" && UI.modal.hidden && !document.querySelector("dialog[open]")) {      // 처음(시나리오 선택)으로 — 콘솔 대화상자가 열려 있으면 그 창이 먼저 닫힌다
        e.preventDefault();
        const dc = document.getElementById("drawer-close");
        if (dc) dc.click(); else autoReset();             // 실행 상세 서랍이 열려 있으면 서랍부터 닫는다
      }
    });
    setInterval(tick, 120);
  }
  function copyLink() {
    const done = () => toast("링크를 복사했어요");
    if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(done, () => toast(location.href));
    else toast(location.href);
  }
  let toastT = null;
  function toast(text) {
    UI.toast.textContent = text; UI.toast.classList.add("on");
    clearTimeout(toastT); toastT = setTimeout(() => UI.toast.classList.remove("on"), 3000);
  }

  /* ---------- 누를 곳 찾기 ---------- */
  const visible = (n) => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(n).visibility !== "hidden"; };
  function findTarget(t) {
    if (!t) return null;
    for (const n of document.querySelectorAll(t.sel)) {
      if (n.closest("#rp-bar,#rp-panel,#rp-bubble,#rp-modal")) continue;
      if (!visible(n)) continue;
      if (t.text && !n.textContent.includes(t.text)) continue;
      if (t.near) { const p = n.closest(t.near.sel); if (!p || !p.textContent.includes(t.near.text)) continue; }
      return n;
    }
    return null;
  }
  const curTarget = () => (S.mode === "guide" && !(S.res && !REC) ? (step().targets || [])[S.tgt] : null);
  function resolveShow(spec) {                      // "a<b" = a 의 가장 가까운 조상 b
    if (!spec) return null;
    const [a, up] = spec.split("<");
    let n = [...document.querySelectorAll(a)].find((x) => visible(x) && !x.closest("#rp-bar,#rp-panel,#rp-bubble,#rp-modal"));
    if (n && up) n = n.closest(up);
    return n && visible(n) ? n : null;
  }
  function cont() { S.res = null; S.scrolled = -1; paintAll(); }

  function activate(t) {                            // 누를 곳이 바뀔 때 한 번: 승인자 이름·역할·사유 채우기
    if (t.who) setWho(t.who);
  }
  function keepHooks(t, n) {                         // 다시 그려져도 채워 두기
    if (t.hook === "roleLead") { const s = document.getElementById("sk-role"); if (s && !s.value && [...s.options].some((o) => o.value === "lead")) { s.value = "lead"; s.dispatchEvent(new Event("change", { bubbles: true })); } }
    if (t.hook === "reason") { const i = document.getElementById("ag-reason"); if (i && !i.value) { i.value = "재시험에서 퇴보 없음 확인"; i.dispatchEvent(new Event("input", { bubbles: true })); } }
    if (t.hook === "cmpVersions") { const f = document.getElementById("sk-cmp-from"), to = document.getElementById("sk-cmp-to");
      if (f && to && (f.value !== "0.1.0" || to.value !== "0.2.0")) { f.value = "0.1.0"; to.value = "0.2.0"; f.dispatchEvent(new Event("change", { bubbles: true })); to.dispatchEvent(new Event("change", { bubbles: true })); } }
    return n;
  }
  function setWho(name) {
    lsSet(APPROVER_KEY, name);
    const w = document.getElementById("who");
    if (w) { w.textContent = name; w.dataset.empty = "false"; w.classList.toggle("rp-who-flash", name !== DEFAULT_WHO); }
  }
  function injectRunbook() {
    const i = document.getElementById("sk-file"), rb = S.sc.runbooks && S.sc.runbooks[0];
    if (!i || !rb) return false;
    const dt = new DataTransfer();
    dt.items.add(new File([rb.text], rb.name, { type: "text/markdown" }));
    i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  function mountPicker() {                           // 업로드 패널 안에 예시 런북 카드 — 체험판은 녹화한 pod-restart 로 진행
    const box = document.getElementById("sk-up"), rbs = S.sc.runbooks;
    if (!box || !rbs || box.querySelector("#rp-picker") || !document.getElementById("sk-drop")) return;
    const pick = el("div", { id: "rp-picker" }, el("div", { class: "rp-pk-h", text: "예시 런북 고르기 · 체험판은 내 파일 대신 팀이 쓴 런북 4개 중에서 골라요" }),
      el("div", { class: "rp-pk-list" }, rbs.map((r, k) => el("div", { class: `rp-pk${k ? " off" : ""}` },
        el("b", { class: "mono", text: r.name }), el("span", { text: r.title }),
        el("pre", { text: r.text.split("\n").filter((x) => x.trim() && !/^---$/.test(x)).slice(0, 4).join("\n") }),
        k ? el("span", { class: "rp-pk-note", text: "이 체험에서는 pod-restart 로 진행해요" }) : el("button", { type: "button", id: "rp-pick", text: "이 런북 고르기" })))));
    const drop = document.getElementById("sk-drop"); drop.after(pick);
  }
  function guard(e) {
    if (!S.sc || S.mode !== "guide") return;
    const n = e.target;
    if (n.closest && n.closest("#rp-bar,#rp-panel,#rp-bubble,#rp-modal,#rp-toast,#rp-narrow,#rp-phone,#rp-phonebar,#rp-vp")) return;
    const t = curTarget(), tn = t && findTarget(t);
    if (tn && (tn === n || tn.contains(n))) {
      if (t.hook === "injectRunbook") { e.preventDefault(); e.stopPropagation(); injectRunbook(); }
      S.tgt += 1;
      if (PHONE && t.oncall) phoneDecide();
      if (!REC) { S.res = { t, scrolled: false }; }      // 누른 뒤 바뀐 화면을 먼저 보여 주고 '계속'으로 넘어간다
      setTimeout(paintAll, 30);
      return;
    }
    if (REC) return;                                 // 촬영 모드: 막지 않는다(촬영 목록대로 누름)
    e.preventDefault(); e.stopPropagation();
    toast(t ? "체험판은 녹화된 흐름만 진행합니다 · 강조된 곳을 눌러 주세요" : S.res ? "바뀐 화면을 보신 뒤 말풍선의 '계속'을 눌러 주세요" : "체험판은 녹화된 흐름만 진행합니다 · 말풍선의 '다음'을 눌러 주세요");
  }

  /* ---------- 매 순간 그리기(덮개·고리·말풍선 위치) ---------- */
  function tick() {
    if (!S.sc || S.mode === "start") return;
    const free = S.mode !== "guide", t = curTarget();
    let n = null;
    if (t) {
      if (S.activated !== S.tgt) { S.activated = S.tgt; activate(t); }
      n = findTarget(t);
      if (n) keepHooks(t, n);
      if (n && S.scrolled !== S.tgt) {
        const r = n.getBoundingClientRect();
        if (r.top < 60 || r.bottom > innerHeight - 40) n.scrollIntoView({ block: "center", behavior: "smooth" });
        S.scrolled = S.tgt;
      }
    }
    if (t && t.hook === "injectRunbook") mountPicker();
    if (!ONCALL && !PHONE && t && t.oncall) { vphone(t); UI.ring.className = ""; UI.veil.className = ""; placeBubble(null, false); return; }
    if (ONCALL && t && t.oncall && !(oc && oc.manual)) { phoneWait(t); UI.ring.className = ""; UI.veil.className = ""; placeBubble(null, false); return; }
    if (free || REC) { UI.ring.className = ""; UI.veil.className = ""; placeBubble(null, false); return; }
    if (S.res) {
      const m = resolveShow(S.res.t.show);
      if (m && !S.res.scrolled) { const r = m.getBoundingClientRect(); if (r.top < 60 || r.top > innerHeight * 0.5) m.scrollIntoView({ block: "start", behavior: "smooth" }); S.res.scrolled = true; }
      if (m) {
        const r = m.getBoundingClientRect(), pad = 6;
        Object.assign(UI.ring.style, { left: `${r.left - pad}px`, top: `${Math.max(56, r.top - pad)}px`, width: `${r.width + pad * 2}px`, height: `${Math.min(innerHeight - 70, r.height + pad * 2)}px` });
        UI.ring.className = "on res"; UI.veil.className = "";
        placeBubble(r.height > innerHeight * 0.55 ? null : r, true);
      } else { UI.ring.className = ""; UI.veil.className = "on look"; placeBubble(null, true); }
      return;
    }
    if (n) {
      const r = n.getBoundingClientRect(), pad = 6;
      Object.assign(UI.ring.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
      UI.ring.className = "on"; UI.veil.className = "";
      placeBubble(r, true);
    } else {
      UI.ring.className = ""; UI.veil.className = t ? "on wait" : "on look";
      placeBubble(null, true);
    }
  }
  function placeBubble(r, show) {
    const b = UI.bubble;
    if (!show) { b.className = ""; return; }
    b.className = "on";
    const w = b.offsetWidth || 360, h = b.offsetHeight || 120;
    if (!r) { b.style.left = `${Math.max(16, (innerWidth - w) / 2)}px`; b.style.top = `${innerHeight - h - 28}px`; b.dataset.arrow = "none"; return; }
    let top = r.bottom + 16, arrow = "up";
    if (top + h > innerHeight - 12) { top = r.top - h - 16; arrow = "down"; }
    if (top < 64) { top = Math.min(innerHeight - h - 12, r.bottom + 16); arrow = "none"; }
    const left = Math.min(innerWidth - w - 16, Math.max(16, r.left + r.width / 2 - w / 2));
    b.style.left = `${left}px`; b.style.top = `${top}px`; b.dataset.arrow = arrow;
    b.style.setProperty("--ax", `${Math.min(w - 24, Math.max(24, r.left + r.width / 2 - left))}px`);
  }

  /* ---------- 단계 이동 ---------- */
  const effRoute = (i) => { for (let j = i; j >= 0; j--) if (S.sc.steps[j].route) return S.sc.steps[j].route; return "#/"; };
  function setClock() {
    const t0 = step().t0 || S.sc.steps.map((s) => s.t0).filter(Boolean)[0];
    offset = t0 ? RealDate.parse(t0) - RealDate.now() : 0;
  }
  function rerender(route) {
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    const c = document.getElementById("drawer-close"); if (c) c.click();
    if (location.hash !== route) location.hash = route; else window.dispatchEvent(new HashChangeEvent("hashchange"));
  }
  async function enter(i, how) {                    // how: "next"(이어서) · "jump"(고르거나 이전·주소)
    S.i = Math.max(0, Math.min(i, S.sc.steps.length - 1));
    S.ph = 0; S.tgt = 0; S.res = null; S.cur.clear(); S.activated = -1; S.scrolled = -1;
    if (oc) { oc = null; showPhone(null); }
    if (vp) { vp = null; vpHide(); }
    setClock(); setWho(DEFAULT_WHO);
    const st = step();
    S.panel = !!st.panel || S.panelUser || (!!st.guide && !REC && S.panelUser !== false);      // 결정 단계는 안내를 먼저 펼친다(사용자가 접었으면 그대로)
    if (how === "next" && st.reload) {             // 같은 화면이라도 콘솔이 들고 있는 목록을 새로 읽어야 할 때 — 그 단계 주소로 다시 연다
      const p = new URLSearchParams(location.search); p.delete("play"); p.set("step", st.id);
      location.assign(`${location.pathname}?${p}${effRoute(S.i)}`); return;
    }
    if (how === "jump") {
      rerender(effRoute(S.i));
      if (st.prep) await runPrep(st.prep);
    } else if (st.route && location.hash !== st.route) location.hash = st.route;
    saveUrl(); paintAll();
  }
  async function runPrep(stepId) {                   // 바로 건너온 단계가 앞 단계의 화면 상태(예: 업로드 패널에 고른 파일)를 필요로 할 때
    const src = S.sc.steps.find((s) => s.id === stepId);
    for (const t of (src && src.targets) || []) {
      let n = null;
      if (t.hook === "injectRunbook") { for (let k = 0; k < 40 && !document.getElementById("sk-file"); k++) await sleep(100); injectRunbook(); await sleep(250); continue; }
      for (let k = 0; k < 40 && !(n = findTarget(t)); k++) await sleep(100);
      if (!n) return;
      if (t.hook === "injectRunbook") injectRunbook(); else n.click();
      await sleep(250);
    }
  }
  function next() {
    if (S.mode !== "guide") return;
    if (S.i >= S.sc.steps.length - 1) return finish();
    enter(S.i + 1, "next");
  }
  function prev() { if (S.mode === "guide" && S.i > 0) enter(S.i - 1, "jump"); }
  function saveUrl() {
    const p = new URLSearchParams(location.search);
    p.delete("play"); p.delete("free"); p.delete("step");
    if (S.mode === "guide") p.set("step", step().id); else if (S.mode === "free") p.set("free", "1");
    history.replaceState(null, "", `${location.pathname}?${p}${location.hash}`);
  }

  /* ---------- 안내 막대·말풍선·패널 ---------- */
  function paintAll() { paintBar(); paintBubble(); paintPanel(); paintVideo(); UI.band.hidden = !(S.sc && step().sim); document.documentElement.classList.toggle("rp-sim", !UI.band.hidden); }
  function paintBar() {
    const sc = S.sc, n = sc.steps.length, st = step();
    const sel = el("select", { "aria-label": "시나리오", onchange: (e) => start(e.target.value, 0) },
      S.idx.map((x) => { const o = el("option", { value: x.key, text: `${x.key} · ${x.title}` }); if (x.key === (sc.key === "F" ? S.back : sc.key)) o.selected = true; return o; }));
    const steps = el("div", { class: "rp-steps" }, sc.steps.map((s, k) => el("button", {
      type: "button", class: `rp-dot${k < S.i ? " done" : ""}${k === S.i ? " now" : ""}`, title: `${s.id} ${s.title}`, "aria-label": `${s.id} ${s.title}`,
      onclick: () => { S.mode = "guide"; enter(k, "jump"); } })));
    UI.bar.replaceChildren(...[
      el("a", { class: "rp-home", href: "../", text: "← 사이트" }), sel,
      S.mode === "guide"
        ? el("div", { class: "rp-prog" }, steps, el("span", { class: "rp-count", text: `${S.i + 1} / ${n} · ${st.title}` }))
        : el("span", { class: "rp-count", text: "자유 둘러보기 · 모든 녹화가 끝난 뒤의 상태(보기 전용)" }),
      S.mode === "guide" ? el("button", { type: "button", disabled: S.i === 0, onclick: prev, text: "이전" }) : null,
      S.mode === "guide" ? el("button", { type: "button", class: "primary", onclick: next, text: S.i === n - 1 ? "마치기" : "다음" }) : null,
      S.mode === "guide" ? el("label", { class: "rp-vt", title: "이 단계의 영상을 작은 창으로" }, (() => {
        const c = el("input", { type: "checkbox", onchange: (e) => { S.video = e.target.checked; lsSet(VIDEO_KEY, S.video ? "1" : "0"); paintVideo(); } });
        c.checked = S.video; return c; })(), "영상") : null,
      el("button", { type: "button", class: "ghost", onclick: () => (S.mode === "guide" ? goFree() : start(S.back || "A", 0)), text: S.mode === "guide" ? "자유 둘러보기" : "안내 다시 켜기" }),
      el("button", { type: "button", class: `ghost${S.panel ? " on" : ""}`, "aria-pressed": String(S.panel), onclick: () => { S.panel = S.panelUser = !S.panel; paintBar(); paintPanel(); }, text: "뒤에서 일어나는 일" })].filter(Boolean));
  }
  function paintBubble() {
    if (S.mode !== "guide") { UI.bubble.replaceChildren(); return; }
    const st = step(), ts = st.targets || [], t = S.res ? null : ts[S.tgt];
    const done = S.tgt >= ts.length, last = S.i === S.sc.steps.length - 1;
    if (S.res) {
      const text = S.res.t.then || (done ? st.after : "") || "화면이 어떻게 바뀌었는지 보세요.";
      UI.bubble.replaceChildren(
        el("div", { class: "rp-bh" }, el("span", { text: `${S.i + 1} / ${S.sc.steps.length} · ${st.title}` }), ts.length > 1 ? el("span", { class: "rp-sub", text: `${S.tgt} / ${ts.length} 완료` }) : null),
        el("p", { text }),
        el("div", { class: "rp-bf" }, done
          ? el("button", { type: "button", class: "primary", onclick: () => { S.res = null; next(); }, text: last ? "마치기" : "다음 단계 →" })
          : el("button", { type: "button", class: "primary", onclick: cont, text: "계속 →" })));
      return;
    }
    const text = t ? t.say || st.say : done && ts.length ? st.after || "다음 단계로 넘어가세요." : st.say;
    UI.bubble.replaceChildren(...[
      el("div", { class: "rp-bh" }, el("span", { text: `${S.i + 1} / ${S.sc.steps.length} · ${st.title}` }), ts.length > 1 ? el("span", { class: "rp-sub", text: `${Math.min(S.tgt + 1, ts.length)} / ${ts.length}` }) : null),
      el("p", { text }),
      t ? null : el("div", { class: "rp-bf" }, el("button", { type: "button", class: "primary", onclick: next, text: S.i === S.sc.steps.length - 1 ? "마치기" : "다음 →" }))].filter(Boolean));
  }
  const short = (v, n = 3000) => { const s = typeof v === "string" ? v : JSON.stringify(v, null, 2); return s.length > n ? `${s.slice(0, n)}\n… (${(s.length / 1024).toFixed(0)}KB 중 앞부분)` : s; };
  function paintPanel() {
    UI.panel.className = S.panel && (S.mode === "guide" || S.mode === "free") ? "on" : "";
    if (!S.sc || S.mode === "start") return;
    const st = step();
    const rows = (st.log || []).map((x) => {
      const pending = S.mode === "guide" && (st.targets || []).length > 0 && x.m !== "GET" && x.ph >= S.ph;
      const d = el("details", { class: `rp-ex${pending ? " pending" : ""}` },
        el("summary", {}, el("b", { class: `m m-${x.m}`, text: x.m }), el("code", { text: decodeURIComponent(x.p) }), el("span", { class: `st s${String(x.st)[0]}`, text: pending ? "아직" : String(x.st) })),
        x.body ? el("div", { class: "rp-lbl", text: "요청" }) : null, x.body ? el("pre", { text: short(x.body, 1200) }) : null,
        el("div", { class: "rp-lbl", text: "응답 (녹화)" }), el("pre", { text: short(S.sc.R[x.rid]) }));
      return d;
    });
    UI.panel.replaceChildren(
      el("div", { class: "rp-ph" }, el("b", { text: "뒤에서 일어나는 일" }), el("button", { type: "button", class: "ghost", "aria-label": "패널 접기", onclick: () => { S.panel = S.panelUser = false; paintBar(); paintPanel(); }, text: "✕" })),
      st.guide ? el("section", { class: "rp-guide", "aria-label": "이 결정의 의미" },
        el("div", { class: "rp-lbl", text: "왜 하나" }), el("p", { text: st.guide.why }),
        el("div", { class: "rp-lbl", text: "고르면 이후에" }),
        el("dl", {}, st.guide.opts.flatMap(([k, v]) => [el("dt", { text: k }), el("dd", { text: v })]))) : "",
      el("p", { class: "rp-back", text: st.back || "" }),
      rows.length ? el("div", { class: "rp-list" }, rows) : el("p", { class: "rp-none", text: "이 단계에서 따로 보여 줄 요청은 없어요. 화면이 부르는 조회 요청은 모두 녹화 응답으로 돌려줍니다." }),
      el("p", { class: "rp-foot", text: `${S.sc.key} 시나리오 녹화 · 2026-12-13 · sero-agent main 8859670` }));
  }

  /* ---------- 영상(videos.json · 단계 캡처) ---------- */
  let mediaP = null;
  const media = () => (mediaP ||= Promise.all([
    realFetch("../videos.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
    realFetch("../captures/index.json").then((r) => (r.ok ? r.json() : [])).catch(() => []),
  ]).then(([v, c]) => ({ v, c })));
  function pickVideo(M, key, id) {                  // 단계 영상 → 없으면 시나리오 영상 → 없으면 '영상 준비 중'(그 단계 캡처를 포스터로)
    const s = id && M.v.steps && M.v.steps[id], sc = M.v[`scenario-${key}`];
    const cap = M.c.find((x) => id && x.step === id) || (!id && M.c.find((x) => x.step && x.step.startsWith(`${key}-`)));
    const poster = cap ? `../captures/${cap.file}` : "";
    if (s && s.youtube) return { yt: s.youtube, start: s.start || 0, end: s.end || 0, title: s.title || `${id} 단계 영상`, poster };
    if (sc && sc.youtube) return { yt: sc.youtube, start: sc.start || 0, end: sc.end || 0, title: sc.title, poster };
    return { yt: "", title: (s && s.title) || (id ? `${id} 단계 영상` : (sc && sc.title) || `시나리오 ${key} 영상`), poster };
  }
  function videoFrame(v, auto) {
    if (v.yt) {
      const q = new URLSearchParams({ rel: "0", playsinline: "1", start: String(v.start || 0) });
      if (v.end) q.set("end", String(v.end));
      if (auto) { q.set("autoplay", "1"); q.set("mute", "1"); }
      return el("div", { class: "rp-vf" }, el("iframe", { src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.yt)}?${q}`, title: v.title,
        allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowfullscreen: true, loading: "lazy" }));
    }
    return el("div", { class: "rp-vf" }, v.poster ? el("img", { src: v.poster, alt: "", loading: "lazy" }) : null,
      el("div", { class: "rp-vw" }, el("b", { text: "영상 준비 중" }), el("span", { text: v.title })));
  }
  async function paintVideo() {
    const on = S.video && S.mode === "guide" && !REC && S.sc;
    if (!on) { UI.video.hidden = true; UI.video.dataset.k = ""; return; }
    const st = step(), M = await media();
    if (!(S.video && S.mode === "guide" && step() === st)) return;
    const v = pickVideo(M, S.sc.key, st.id), k = `${st.id}|${v.yt}|${v.start}`;
    UI.video.hidden = false;
    if (UI.video.dataset.k === k) return;          // 같은 영상이면 다시 그리지 않는다(재생이 끊기지 않게)
    UI.video.dataset.k = k;
    UI.video.replaceChildren(
      el("div", { class: "rp-vh" }, el("b", { text: `영상 · ${st.id} ${st.title}` }),
        el("button", { type: "button", class: "ghost", "aria-label": "영상 끄기", onclick: () => { S.video = false; lsSet(VIDEO_KEY, "0"); paintBar(); paintVideo(); }, text: "✕" })),
      videoFrame(v, true));
  }

  /* ---------- 시작·끝 창 (시안 Console-Flow) ---------- */
  function modal(...kids) { UI.modal.replaceChildren(el("div", { class: "rp-card", role: "dialog", "aria-modal": "true", "aria-labelledby": "rp-mt", tabindex: "-1" }, ...kids.filter(Boolean))); UI.modal.hidden = false;
    const f = UI.modal.querySelector(".rp-card"); if (f) f.focus({ preventScroll: true }); }
  function closeModal() { UI.modal.hidden = true; }
  function startModal() {
    S.mode = "start"; paintPanel(); paintVideo(); UI.bubble.replaceChildren(); UI.bar.replaceChildren();
    modal(el("div", {}, el("div", { class: "rp-kicker", text: "콘솔 체험하기 · 재생 모드" }), el("h2", { id: "rp-mt", text: "무엇을 보고 싶으세요?" }),
        el("p", { class: "rp-muted", text: "실제 실행에서 녹화한 응답으로 움직입니다. 서버와 LLM은 돌지 않아서 누르는 결과가 매번 같습니다." })),
      el("div", { class: "rp-cards" }, S.idx.map((x, k) => el("div", { class: `rp-sc${k === 0 ? " first" : ""}`, onclick: (e) => { if (!e.target.closest(".rp-vlink")) start(x.key, 0); } },
        el("button", { type: "button", class: "rp-sc-go", "aria-label": `${x.key} · ${x.title} 시작` },
          el("span", { class: "rp-sc-h" }, el("span", { class: "rp-k", text: x.key }), el("b", { text: x.title }), k === 0 ? el("span", { class: "rp-tag", text: "처음이라면 여기부터" }) : null),
          el("span", { class: "rp-muted", text: x.card || x.lead })),
        el("div", { class: "rp-n" }, `${x.n}단계${x.sim ? " · 시뮬레이터 데이터 포함" : ""} · `,
          el("button", { type: "button", class: "rp-vlink", onclick: () => videoModal(x), text: "▶ 영상으로만 보기" }))))),
      el("div", { class: "rp-foot" }, el("button", { type: "button", class: "rp-link b", onclick: () => goFree(), text: "자유 둘러보기 →" }),
        el("span", { class: "rp-muted", text: "안내 없이 콘솔을 그대로 열어 봅니다 (회색 덮개 없음)" }),
        el("a", { class: "rp-site", href: "../", text: "← 사이트로" })));
  }
  async function videoModal(x) {
    const M = await media(), v = pickVideo(M, x.key, null);
    modal(el("div", {}, el("div", { class: "rp-kicker", text: `시나리오 ${x.key} · ${x.n}단계` }), el("h2", { id: "rp-mt", text: `${x.title} — 영상으로 보기` }),
        el("p", { class: "rp-muted", text: "직접 누르지 않고 영상만 봐요. 단계별 짧은 영상은 단계 목록에서 볼 수 있어요." })),
      videoFrame(v, false),
      el("div", { class: "rp-row" },
        el("button", { type: "button", class: "primary", onclick: () => start(x.key, 0), text: "콘솔에서 직접 해 보기" }),
        el("a", { class: "rp-btn", href: `${MOBILE}?step=${x.ids ? x.ids[0] : x.key}`, text: "단계별 영상 목록" }),
        el("button", { type: "button", class: "ghost", onclick: () => startModal(), text: "← 시나리오 고르기" })));
  }
  function finish() {
    const sc = S.sc, me = S.idx.find((x) => x.key === sc.key) || {}, end = me.end || {};
    const nx = end.next ? S.idx.find((x) => x.key === end.next.key) : S.idx[S.idx.indexOf(me) + 1];
    const nxStep = (end.next && end.next.step) || (nx && nx.ids && nx.ids[0]);
    const nxIdx = nx && nx.ids ? Math.max(0, nx.ids.indexOf(nxStep)) : 0;
    S.mode = "end"; paintAll(); UI.bar.replaceChildren(); UI.veil.className = ""; UI.ring.className = ""; placeBubble(null, false);
    const card = (cls, href, small, big, sub, onclick) => el("a", { class: `rp-ec${cls}`, href, onclick }, el("span", { class: "rp-ec-s", text: small }), el("b", { text: big }), sub ? el("span", { class: "rp-ec-s", text: sub }) : null);
    modal(el("div", { class: "rp-endh" }, el("span", { class: "rp-ok", "aria-hidden": "true", text: "✓" }),
        el("div", {}, el("div", { class: "rp-kicker", text: `시나리오 ${sc.key} · ${sc.steps.length}단계 완료` }), el("h2", { id: "rp-mt", text: end.head || `${sc.title} — 끝` }))),
      el("p", { class: "rp-sum", text: `방금 본 것: ${sc.steps.map((s) => s.title).join(" → ")}.${end.note ? ` ${end.note}` : ""}` }),
      el("div", { class: "rp-ends" },
        nx ? card(" primary", `?step=${nxStep}`, "다음 시나리오", `${nx.key} · ${nx.title} →`, end.next && end.next.sub, (e) => { e.preventDefault(); start(nx.key, nxIdx); }) : null,
        card("", "../docs/", "근거", "문서 › 결과", end.proof),
        end.blog ? card("", `../blog/${end.blog}/`, "어떻게 만들었나", "블로그 글", end.blogTitle) : null),
      el("div", { class: "rp-foot" },
        el("button", { type: "button", class: "rp-link", onclick: () => start(sc.key, 0), text: "처음부터 다시" }),
        el("button", { type: "button", class: "rp-link", onclick: () => startModal(), text: "다른 시나리오 고르기" }),
        el("button", { type: "button", class: "rp-link", onclick: () => goFree(), text: "자유 둘러보기" })));
  }
  /* ---------- 자동 진행(?auto=1) ---------- */
  const SPEED = Math.min(3, Math.max(0.25, +(qs.get("speed") || 1) || 1));
  const ms = (x) => x / SPEED;
  let autoTok = 0;
  const pos = { x: innerWidth * 0.62, y: innerHeight * 0.55 };
  function moveCursor(x, y) {
    const d = Math.hypot(x - pos.x, y - pos.y), t = Math.round(ms(Math.min(1100, Math.max(350, d * 0.9))));
    pos.x = x; pos.y = y;
    UI.cursor.style.setProperty("--d", `${t}ms`);
    UI.cursor.style.transform = `translate(${x}px, ${y}px)`;
    return sleep(t + 60);
  }
  function clickFx() { UI.cursor.classList.remove("click"); void UI.cursor.offsetWidth; UI.cursor.classList.add("click"); }
  // 녹화 응답이 아직 차례로 채워지는 중인가: 최근 7초 안에 다시 불린 요청 중 남은 응답이 있으면 기다린다
  const settling = () => [...S.cur].some(([k, c]) => c < (S.len.get(k) || 0) && RealDate.now() - (S.at.get(k) || 0) < 7000);
  async function until(f, max) { for (let w = 0; w < max; w += 150) { if (f()) return true; await sleep(150); } return !!f(); }
  function autoGo() {
    document.documentElement.classList.add("rp-rec", "rp-auto");
    UI.cursor.style.setProperty("--d", "0ms"); UI.cursor.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
    autoRun(++autoTok);
  }
  function setCap(text) {                          // 하단 자막: 단계 이름 + 설명
    if (!text) { UI.cap.className = ""; return; }
    const st = step();
    UI.cap.replaceChildren(el("span", { class: "rp-cap-k", text: `${st.id} · ${st.title}` }), el("span", { text }));
    UI.cap.className = "on";
  }
  async function autoRun(tok) {
    const live = (i) => tok === autoTok && S.mode === "guide" && S.i === i;
    while (tok === autoTok && S.mode === "guide") {
      const i = S.i, st = step(), ts = st.targets || [], W = !!st.wait;
      setCap(st.cap || st.say);
      await sleep(ms(ts.length ? 1200 : 2000));      // 누를 곳이 있으면 커서가 곧 움직이므로 짧게
      if (W && !ts.length) await until(() => !live(i) || !settling(), 40000);      // 결과가 채워지는 단계만 기다린다
      while (live(i) && S.tgt < ts.length) {
        const k = S.tgt, t = curTarget();
        const found = await until(() => !live(i) || S.tgt !== k || !!findTarget(t), 15000);
        if (!live(i) || S.tgt !== k) continue;
        if (!found) { S.tgt += 1; continue; }        // 못 찾으면 건너뛴다(점검 도구 walk.py 와 같은 규칙)
        if (!ONCALL && !PHONE && t.oncall) {         // 가상 휴대폰: 알림 → 디스코드 채널 → 링크 → 휴대폰 승인 화면을 커서로 차례로 누른다
          await vphoneAuto(t, i, k);
          if (!live(i)) continue;
          if (S.tgt === k) S.tgt += 1;
          const res = t.capRes || t.then;
          if (res) setCap(res);
          await sleep(ms(res ? 1500 : 1000));
          if (W) await until(() => !live(i) || !settling(), 40000);
          continue;
        }
        if (ONCALL && t.oncall) {                    // 디스코드 온콜: 커서 대신 휴대폰 승인을 기다린다
          setCap("온콜 담당자의 휴대폰으로 디스코드 알림을 보냈습니다. 휴대폰에서 승인하면 다음 단계로 넘어갑니다.");
          await phoneWait(t);
          if (!live(i)) continue;
          if (S.tgt === k) S.tgt += 1;
          const res = t.capRes || t.then;
          if (res) setCap(res);
          await sleep(ms(res ? 1500 : 1000));
          if (W) await until(() => !live(i) || !settling(), 40000);
          continue;
        }
        setCap(t.cap || t.say);
        const t0 = RealDate.now();
        let n = findTarget(t);
        if (!n || !live(i) || S.tgt !== k) continue;
        let r = n.getBoundingClientRect();
        if (r.top < 70 || r.bottom > innerHeight - 150) {   // 화면 밖이거나 자막에 가리면 먼저 보이게 스크롤(안쪽 스크롤 칸 포함)
          n.scrollIntoView({ block: "center", behavior: "smooth" }); await sleep(ms(800));
          n = findTarget(t); if (!n || !live(i) || S.tgt !== k) continue;
          r = n.getBoundingClientRect();
        }
        const cx = Math.min(innerWidth - 20, Math.max(20, r.left + Math.min(r.width / 2, 160)));
        const cy = Math.min(innerHeight - 20, Math.max(20, r.top + Math.min(r.height / 2, 40)));
        await moveCursor(cx, cy);
        await sleep(Math.max(ms(250), ms(1200) - (RealDate.now() - t0)));          // 누르기 전 설명을 읽을 시간
        n = findTarget(t);
        if (!n || !live(i) || S.tgt !== k) continue;
        clickFx(); n.click();
        if (S.tgt === k) S.tgt += 1;
        const res = t.capRes || t.then;
        if (res) setCap(res);
        await sleep(ms(res ? 1500 : 1000));
        if (W) await until(() => !live(i) || !settling(), 40000);
      }
      if (!live(i)) continue;
      const after = st.capAfter || st.after;
      if (ts.length && after) { setCap(after); await sleep(ms(2000)); }
      if (!live(i)) continue;
      if (S.i >= S.sc.steps.length - 1) { autoEnd(tok); return; }
      next();
      await sleep(300);
    }
  }
  function autoReset() {                             // 멈추고 시작 창으로 — 주소의 단계도 지워 새로고침해도 처음부터(자동 진행·안내 모드 공통)
    autoTok++; setCap(null); oc = null; showPhone(null); vp = null; vpHide();
    S.res = null; UI.ring.className = ""; UI.veil.className = ""; placeBubble(null, false);
    if (AUTO) document.documentElement.classList.remove("rp-rec", "rp-auto");
    const q = new URLSearchParams(location.search); q.delete("step"); q.delete("play");
    history.replaceState(null, "", `${location.pathname}?${q}`);
    startModal();
  }
  async function autoEnd(tok) {                      // 끝: 선택 화면으로 돌아가고 마우스를 풀어 준다
    setCap(`${S.sc.title} 시나리오를 마쳤습니다.`);
    await sleep(ms(2500));
    if (tok !== autoTok) return;
    autoReset();
  }
  /* ---------- 디스코드 온콜(?oncall=1 컴퓨터 · ?answer=<id> 휴대폰) ---------- */
  let oc = null;                                      // 지금 기다리는 승인 {i, k, sid, p, manual}
  const asJson = (x) => { if (typeof x !== "string") return x; try { return JSON.parse(x); } catch { return null; } };
  function recorded(re) {                             // 지금 단계·단계 안 위치까지 녹화된 응답 중 마지막(승인 뒤 응답은 빼고)
    for (let j = S.i; j >= 0; j--) for (const [k, v] of Object.entries(S.sc.steps[j].ex)) {
      if (!re.test(k)) continue;
      const ok = j === S.i ? v.filter((e) => e[2] <= S.ph) : v;
      if (ok.length) return asJson(S.sc.R[ok[ok.length - 1][1]]);
    }
    return null;
  }
  function proposalInfo() {
    const inc = recorded(/^GET \/incidents\/[^/?]+$/) || {}, card = recorded(/^GET \/incidents\/[^/?]+\/card$/) || {}, p = card.proposal || {};
    return { iid: inc.id || card.incident_id, service: inc.service, namespace: inc.namespace, cause: p.cause, version: p.version, action: p.action,
             args: p.args || {}, approval_hash: p.approval_hash, requires_human: !!p.requires_human, reason_code: p.reason_code, basis: p.basis || {} };
  }
  const relay = (path, body) => realFetch(`${RELAY}${path}`, body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  function showPhone(kind, extra = {}) {
    if (!kind) { UI.phone.hidden = true; return; }
    const phoneSvg = '<svg viewBox="0 0 48 72" width="44" height="66" aria-hidden="true"><rect x="3" y="3" width="42" height="66" rx="8" fill="none" stroke="currentColor" stroke-width="3"/><rect x="17" y="9" width="14" height="3" rx="1.5" fill="currentColor"/><circle cx="24" cy="60" r="3" fill="currentColor"/></svg>';
    const T = {
      send: ["휴대폰을 확인해 주세요", "온콜 담당자에게 디스코드 알림을 보내는 중입니다.", "보내는 중"],
      wait: ["휴대폰을 확인해 주세요", "온콜 담당자에게 디스코드 알림을 보냈습니다. 알림의 링크를 열어 '승인하고 실행'을 누르면 이 화면이 다음 단계로 넘어갑니다.", "휴대폰 응답을 기다리는 중"],
      opened: ["휴대폰을 확인해 주세요", "휴대폰에서 승인 화면을 열었습니다. '승인하고 실행'을 누르면 이 화면이 다음 단계로 넘어갑니다.", "휴대폰에서 보는 중"],
      ok: ["휴대폰에서 승인했습니다", `${extra.approver || "온콜 담당자"} 님이 휴대폰에서 승인했습니다. 실행 단계로 넘어갑니다.`, "승인됨"],
      err: ["디스코드 알림을 보내지 못했습니다", extra.error || "중계 프로그램에 연결하지 못했습니다.", "휴대폰 응답을 기다리는 중"],
    }[kind];
    const card = el("div", { class: `rp-ph-card rp-ph-${kind}` });
    card.insertAdjacentHTML("beforeend", `<div class="rp-ph-ic">${phoneSvg}</div>`);
    card.append(...[el("b", { class: "rp-ph-t", text: T[0] }), el("p", { text: T[1] }), kind === "err" && !extra.link ? null : el("span", { class: "rp-ph-st", text: T[2] })].filter(Boolean));
    if (kind === "err" && extra.link) card.append(el("p", { class: "rp-ph-link" }, "휴대폰에서 이 주소를 열어도 됩니다: ", el("code", { text: extra.link })));
    if (kind === "err") card.append(el("button", { type: "button", text: "컴퓨터에서 승인하기", onclick: () => { if (oc) { oc.manual = true; oc.done && oc.done("manual"); } } }));
    UI.phone.replaceChildren(card); UI.phone.hidden = false;
  }
  function phoneWait(t) {                             // 승인 하나에 한 번만 알림을 보낸다 — 휴대폰이 승인하면(또는 '컴퓨터에서 승인하기') 그 단추를 대신 누른다
    const i = S.i, k = S.tgt;
    if (oc && oc.i === i && oc.k === k) return oc.p;
    const sid = Math.random().toString(36).slice(2, 10).padEnd(8, "0");
    const me = oc = { i, k, sid };
    const alive = () => oc === me;
    me.p = new Promise((resolve) => {
      me.done = (how) => { if (me.fin) return; me.fin = true; resolve(how); };
      (async () => {
        showPhone("send");
        let r = null, body = {};
        try { r = await relay("/notify", { sid, step: step().id, ...proposalInfo() }); body = await r.json().catch(() => ({})); } catch { r = null; }
        if (!alive()) return;
        if (r && r.ok) showPhone("wait"); else showPhone("err", { error: body.error, link: body.link });
        let seen = false;
        while (alive() && !me.fin) {
          await sleep(1000);
          let s = null;
          try { s = await (await relay(`/${sid}`)).json(); } catch { /* 중계가 잠시 끊겨도 계속 기다린다 */ }
          if (!alive() || me.fin) return;
          if (s && s.state === "opened" && !seen) { seen = true; if (r && r.ok) showPhone("opened"); }
          if (s && s.state === "approved") { showPhone("ok", { approver: s.approver }); await sleep(ms(1800)); me.done("phone"); }
        }
      })();
    }).then((how) => {
      if (!alive()) return how;
      showPhone(null);
      const n = findTarget(t);
      if (n && S.i === i && S.tgt === k) n.click();   // 녹화된 승인 요청을 재생 — 콘솔이 승인 뒤 화면으로 바뀐다
      return how;
    });
    return me.p;
  }
  function phoneBar(text) { UI.phoneBar.textContent = text; }
  async function phoneDecide() {
    if (EMBED) { UI.phoneBar.hidden = false; phoneBar("승인했습니다. 실행 단계로 넘어갑니다."); window.parent.postMessage({ sero: "vphone-approve", sid: PHONE }, location.origin); return; }
    phoneBar("승인했습니다. 컴퓨터 화면에서 다음 단계가 이어집니다.");
    try { await relay(`/${PHONE}/approve`, { approver: lsGet(APPROVER_KEY) || DEFAULT_WHO }); } catch { phoneBar("승인은 됐지만 컴퓨터에 알리지 못했습니다. 같은 와이파이인지 확인해 주세요."); }
  }
  if (PHONE && !EMBED) relay(`/${PHONE}/open`, {}).catch(() => {});

  /* ---------- 가상 휴대폰(기본) — 서버 없이 화면 안에서 디스코드 온콜 알림 → 휴대폰 승인 ---------- */
  let vp = null;                                      // {i, k, sid, p, done, stage}
  const pyJson = (o) => "{" + Object.keys(o).sort().map((k) => `${JSON.stringify(k)}: ${JSON.stringify(o[k])}`).join(", ") + "}";
  function oncallLines(d, link) {                     // 실제 SERO 알림(ApprovalNotifier.message)과 같은 줄 — 웹 링크만 체험 콘솔
    const short = String(d.approval_hash || "").replace(/^sha256:/, "").slice(0, 12);
    const L = [`[S.E.R.O] 승인 대기 — 사건 ${d.iid} (${d.service}/${d.namespace})`, `원인: ${d.cause || "미확정"}`, `제안(v${d.version || 1}): ${d.action} ${pyJson(d.args || {})}`];
    if (d.requires_human) L.push(`사람 판단 필요(${d.reason_code}): ` + Object.keys(d.basis || {}).sort().map((k) => `${k}=${d.basis[k]}`).join(", "));
    L.push(`승인 해시: ${short}…`);
    return { L, link };
  }
  const hhmm = () => new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Seoul" });
  function vpHide() { UI.vp.hidden = true; UI.vp.replaceChildren(); document.documentElement.classList.remove("rp-vp-on"); }
  function vpSay(text) { const n = UI.vp.querySelector(".rp-vp-say"); if (n) n.textContent = text; }
  function vpHint(n) { UI.vp.querySelectorAll(".rp-vp-hint").forEach((x) => x.classList.remove("rp-vp-hint")); if (n && !AUTO) n.classList.add("rp-vp-hint"); }
  function vpStage(name) {
    if (!vp) return;
    vp.stage = name;
    const dev = UI.vp.querySelector(".rp-vp-dev"); dev.dataset.s = name;
    if (name === "lock") { vpSay("온콜 담당자에게 디스코드 알림이 왔습니다. 알림을 눌러 보세요."); vpHint(UI.vp.querySelector(".rp-vp-noti")); }
    if (name === "chat") { vpSay("디스코드 채널에 승인 대기 알림이 올라왔습니다. 콘솔 링크를 눌러 보세요."); vpHint(UI.vp.querySelector(".rp-vp-link")); }
    if (name === "web") { vpSay("휴대폰에서 같은 승인 화면이 열렸습니다. '승인하고 실행'을 누르세요."); vpHint(null); vpOpenWeb(); }
    if (name === "ok") { vpSay("휴대폰에서 승인했습니다. 콘솔이 실행 단계로 넘어갑니다."); vpHint(null); }
  }
  function vpOpenWeb() {
    const box = UI.vp.querySelector(".rp-vp-web .rp-vp-fr");
    if (box.firstChild) return;
    const d = vp.info, q = new URLSearchParams({ answer: vp.sid, embed: "1", step: step().id });
    box.style.setProperty("--sc", String((box.clientWidth || 300) / 375));      // 휴대폰 폭(375px) 화면을 기기 크기에 맞춰 줄인다
    box.append(el("iframe", { src: `${location.pathname}?${q}#/incidents/${encodeURIComponent(d.iid || "")}`, title: "휴대폰 승인 화면" }));
  }
  function vpFrameBtn() {                             // 휴대폰 안 콘솔의 승인 단추(같은 출처라 바로 찾는다)
    const f = UI.vp.querySelector(".rp-vp-fr iframe");
    try { return f && f.contentDocument && f.contentDocument.querySelector("#btn-approve"); } catch { return null; }
  }
  function vphone(t) {
    const i = S.i, k = S.tgt;
    if (vp && vp.i === i && vp.k === k) return vp.p;
    const sid = Math.random().toString(36).slice(2, 10).padEnd(8, "0");
    const me = vp = { i, k, sid, info: proposalInfo() };
    const alive = () => vp === me;
    const base = location.pathname.replace(/\/(index\.html)?$/, "");
    const { L } = oncallLines(me.info);
    const linkText = `${location.origin}${base}/incidents/${me.info.iid}`;
    const svgBat = '<svg width="22" height="11" viewBox="0 0 22 11" aria-hidden="true"><rect x=".5" y=".5" width="18" height="10" rx="2.5" fill="none" stroke="currentColor"/><rect x="2" y="2" width="13" height="7" rx="1.2" fill="currentColor"/><rect x="19.5" y="3.5" width="1.8" height="4" rx=".8" fill="currentColor"/></svg>';
    const status = () => { const n = el("div", { class: "rp-vp-sb" }, el("b", { text: hhmm() }), el("span", {})); n.lastChild.innerHTML = svgBat; return n; };
    const noti = el("button", { type: "button", class: "rp-vp-noti", onclick: () => alive() && vp.stage === "lock" && vpStage("chat") },
      el("span", { class: "rp-vp-app", text: "디스코드 · #sero-oncall" }), el("span", { class: "rp-vp-when", text: "지금" }),
      el("b", { text: "SERO" }), el("span", { class: "rp-vp-nt", text: L[0] }));
    const link = el("a", { class: "rp-vp-link", href: "#", onclick: (e) => { e.preventDefault(); if (alive() && vp.stage === "chat") vpStage("web"); }, text: linkText });
    const msg = el("div", { class: "rp-vp-msg" },
      el("div", { class: "rp-vp-av", text: "S" }),
      el("div", {}, el("div", { class: "rp-vp-mh" }, el("b", { text: "SERO" }), el("span", { class: "rp-vp-tag", text: "앱" }), el("span", { class: "rp-vp-when", text: `오늘 ${hhmm()}` })),
        el("div", { class: "rp-vp-body" }, L.join("\n") + "\n승인 방법 — 웹: ", link)));
    const dev = el("div", { class: "rp-vp-dev", "data-s": "off" },
      el("div", { class: "rp-vp-scr" },
        el("div", { class: "rp-vp-lock" }, status(), el("div", { class: "rp-vp-clock", text: hhmm() }), el("div", { class: "rp-vp-date", text: new Date().toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "long", timeZone: "Asia/Seoul" }) }), noti),
        el("div", { class: "rp-vp-chat" }, status(), el("div", { class: "rp-vp-ch" }, el("span", { text: "‹" }), el("b", { text: "# sero-oncall" })), el("div", { class: "rp-vp-log" }, msg)),
        el("div", { class: "rp-vp-web" }, status(), el("div", { class: "rp-vp-url", text: linkText.replace(/^https?:\/\//, "") }), el("div", { class: "rp-vp-fr" }))),
      el("div", { class: "rp-vp-island" }));
    UI.vp.replaceChildren(el("div", { class: "rp-vp-side" }, el("span", { class: "rp-vp-who", text: "온콜 담당자의 휴대폰" }), dev, el("p", { class: "rp-vp-say", role: "status" })));
    UI.vp.hidden = false; document.documentElement.classList.add("rp-vp-on");
    vpSay("에이전트가 조치안을 만들면 온콜 담당자에게 디스코드 알림을 보냅니다.");
    me.p = new Promise((resolve) => {
      me.done = resolve;
      const onMsg = (e) => {
        if (e.origin !== location.origin || !e.data || e.data.sero !== "vphone-approve" || e.data.sid !== me.sid) return;
        window.removeEventListener("message", onMsg);
        if (!alive()) return;
        vpStage("ok");
        realST(() => resolve("phone"), ms(1800));
      };
      window.addEventListener("message", onMsg);
    }).then((how) => {
      if (!alive()) return how;
      vpHide();
      const n = findTarget(t);
      if (n && S.i === i && S.tgt === k) n.click();   // 녹화된 승인 요청을 재생 — 콘솔이 승인 뒤 화면으로 바뀐다
      vp = Object.assign(me, { fin: true });
      return how;
    });
    realST(() => { if (alive()) { dev.classList.add("buzz"); vpStage("lock"); } }, ms(900));
    return me.p;
  }
  async function vpTap(n, frame) {                    // 자동 진행: 커서를 휴대폰 안 요소로 옮겨 누른다(휴대폰 안 콘솔은 축소 비율을 더한다)
    if (!n) return false;
    let r = n.getBoundingClientRect(), x = r.left + Math.min(r.width / 2, 120), y = r.top + r.height / 2;
    if (frame) { const fr = frame.getBoundingClientRect(), sc = fr.width / frame.offsetWidth; x = fr.left + x * sc; y = fr.top + y * sc; }
    await moveCursor(x, y); await sleep(ms(300)); clickFx(); n.click(); return true;
  }
  async function vphoneAuto(t, i, k) {
    const live = () => S.i === i && S.mode === "guide" && vp && vp.i === i && vp.k === k;
    const p = vphone(t);
    setCap("에이전트가 조치안을 만들면 온콜 담당자의 휴대폰으로 디스코드 알림을 보냅니다.");
    await until(() => !live() || vp.stage === "lock", 5000);
    await sleep(ms(1600)); if (!live()) return;
    setCap("잠금 화면의 디스코드 알림을 눌러 엽니다.");
    await sleep(ms(600)); await vpTap(UI.vp.querySelector(".rp-vp-noti")); if (!live()) return;
    setCap("디스코드 채널에 사건 · 원인 · 제안 · 승인 해시와 콘솔 링크가 실제 SERO 알림 형식으로 올라옵니다.");
    await sleep(ms(3200)); if (!live()) return;
    await vpTap(UI.vp.querySelector(".rp-vp-link")); if (!live()) return;
    setCap("링크를 열면 휴대폰에서 같은 승인 화면이 열립니다.");
    await until(() => !live() || !!vpFrameBtn(), 20000); if (!live()) return;
    await sleep(ms(1800)); if (!live()) return;
    const btn = vpFrameBtn(); if (btn) btn.scrollIntoView({ block: "center" });
    await sleep(ms(500));
    setCap("휴대폰에서 '승인하고 실행'을 누릅니다.");
    await sleep(ms(1000)); if (!live()) return;
    await vpTap(vpFrameBtn(), UI.vp.querySelector(".rp-vp-fr iframe"));
    setCap("휴대폰에서 승인하면 콘솔도 바로 실행 단계로 넘어갑니다.");
    await p;
  }

  const cache = {};
  async function load(key) {
    if (!cache[key]) cache[key] = realFetch(`data/${key}.json`).then((r) => r.json());
    return cache[key];
  }
  async function start(key, i, how = "jump") {
    closeModal();
    S.sc = await load(key); S.mode = "guide";
    readyResolve();
    await enter(i, how);
    if (AUTO) autoGo();
  }
  async function goFree() {
    closeModal();
    if (S.sc && S.sc.key !== "F") S.back = S.sc.key;
    S.sc = await load("F");
    S.mode = "free"; S.i = S.sc.steps.length - 1; S.ph = Infinity; S.cur.clear(); setClock();
    readyResolve(); UI.veil.className = ""; UI.ring.className = "";
    rerender(location.hash && location.hash !== "#" ? location.hash : "#/");
    saveUrl(); paintAll();
  }

  async function boot() {
    mountUI();
    S.idx = await realFetch("data/index.json").then((r) => r.json());
    const play = qStep && qStep.trim().toUpperCase(), free = qs.get("free");
    if (play && S.idx.some((x) => x.key === play.split("-")[0])) {       // 깊은 링크(?step=A-4): 시작 창을 건너뛴다
      const key = play.split("-")[0];
      const sc = await load(key);
      const i = Math.max(0, sc.steps.findIndex((s) => s.id === play));
      return start(key, i);
    }
    if (free) return goFree();
    S.sc = await load("A"); S.i = 0; setClock(); readyResolve();          // 창 뒤의 콘솔은 A 첫 화면
    startModal();
  }
  window.__rp = { S, findTarget, curTarget, next, cont, miss };      // 점검용(자동 시험이 단계를 따라갈 때)
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
