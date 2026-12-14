/* S.E.R.O 콘솔 — 타임라인 슬라이더의 시각 커서를 차트와 나눈다. 슬라이더가 set 하면 차트가 세로선을 옮긴다(null = 라이브 = '지금'). */
const subs = new Set();
export const cursor = {
  t: null,          // 슬라이더가 가리키는 시각(ms) — null 이면 라이브
  now: null,        // 서버 기준 '지금'(ms) — 가짜 테스트베드는 가상 시계라 브라우저 시계를 쓰지 않는다
  at() { return this.t ?? this.now; },
  set(t, now = this.now) { this.t = t; this.now = now; for (const fn of [...subs]) fn(this.at()); },
  reset() { this.t = null; this.now = null; subs.clear(); },
  subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
};
