/* S.E.R.O 콘솔 — 화면 세대(gen)·타이머·스트림 — 경로가 바뀌면 앞 화면의 늦은 응답·타이머가 아무것도 하지 않게 한다. */
export const app = document.getElementById("app");
let timers = new Set();
export let gen = 0;                 // 화면 세대 — 경로가 바뀌면 늘어난다. 앞 화면의 늦은 응답·타이머·스트림은 자기 세대가 아니면 아무것도 하지 않는다
export const streams = new Set();

export function clearTimers() {
  gen += 1;
  timers.forEach((t) => clearTimeout(t)); timers.clear();
  streams.forEach((es) => es.close()); streams.clear();
}

// 주기 실행 — 앞 실행이 끝난 뒤 다음을 예약한다(서버가 느려도 요청이 겹쳐 쌓이지 않음). g 는 등록한 화면의 세대.
// alive(선택) — 패널처럼 화면보다 짧게 사는 소유자가 자기 폴러만 멈출 때(false 를 돌려주면 더는 예약하지 않는다).
export function every(g, ms, fn, alive = null) {
  const on = () => g === gen && (!alive || alive());
  const tick = async () => {
    if (!on()) return;
    try { await fn(); } catch { /* 다음 주기에 다시 */ }
    if (on()) arm();
  };
  const arm = () => { const id = setTimeout(() => { timers.delete(id); tick(); }, ms); timers.add(id); };      // 끝난 타이머는 바로 뺀다
  if (on()) arm();
}

export function openStream(g, url) {
  if (g !== gen) return null;
  const es = new EventSource(url);
  streams.add(es);
  return es;
}
