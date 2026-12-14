/* S.E.R.O 콘솔 — 수정 요청 흐름의 화면 상태(목업: '수정 요청' → 카드 '수정 요청 중' + 스레드 입력). 카드와 스레드가 같은 사건의 상태를 나눠 쓴다.
   서버에 기록되는 것은 문장을 보낸 뒤(v2)뿐이고, 여기 있는 것은 '다시 보기'로 되돌릴 수 있는 화면 상태·말풍선이다. */
const state = new Map();      // 사건 ID → {active, hash, info, msgs[], redraw}
const subs = new Set();

export const reviseGet = (id) => state.get(id) || { active: false, hash: null, info: null, msgs: [], redraw: null };
export function reviseSet(id, patch) {
  state.set(id, { ...reviseGet(id), ...patch });
  subs.forEach((fn) => fn(id));
}
export const reviseOn = (fn) => { subs.add(fn); return () => subs.delete(fn); };
export const revisePush = (id, who, text, mine = false) => reviseSet(id, { msgs: [...reviseGet(id).msgs, { who, text, mine, at: Date.now() }] });
