/* S.E.R.O 콘솔 — API 호출·토큰 저장(sessionStorage) — 모든 화면이 쓴다. */
export const TOKEN_KEY = "sero.console.token";
export const APPROVER_KEY = "sero.console.approver";

export const store = {
  get(k, s = sessionStorage) { try { return s.getItem(k) || ""; } catch { return ""; } },
  set(k, v, s = sessionStorage) { try { v ? s.setItem(k, v) : s.removeItem(k); } catch { /* 저장 불가 환경 */ } },
};

export class ApiError extends Error {
  constructor(status, detail) {
    super((detail && (detail.message || detail.code)) || `HTTP ${status}`);
    this.status = status; this.detail = detail || {};
  }
}

export async function api(path, opts = {}) {
  const headers = { Accept: "application/json" };
  const token = store.get(TOKEN_KEY);
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  let res;
  try {
    res = await fetch(path, { method: opts.method || "GET", headers, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined });
  } catch (e) {
    setConn("err", "서버에 닿지 않음");
    throw new ApiError(0, { message: "서버에 연결할 수 없습니다" });
  }
  let data = null;
  try { data = await res.json(); } catch { /* 본문 없음 */ }
  if (res.status === 401) setConn("err", "토큰 필요");
  else setConn("ok", "연결됨");
  if (!res.ok) {
    const d = data && data.detail;
    throw new ApiError(res.status, typeof d === "object" && d && !Array.isArray(d) ? d : { message: Array.isArray(d) ? d.map((x) => x.msg).join("; ") : String(d || res.statusText) });
  }
  return data;
}

/** 일반 텍스트 응답(상세 진단 문서 등) — 글자만 돌려준다. 호출한 쪽이 textContent 로만 그린다. */
export async function apiText(path) {
  const headers = { Accept: "text/plain" };
  const token = store.get(TOKEN_KEY);
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try { res = await fetch(path, { headers }); } catch { throw new ApiError(0, { message: "서버에 연결할 수 없습니다" }); }
  if (!res.ok) {
    let d = null;
    try { d = (await res.json()).detail; } catch { /* 본문 없음 */ }
    throw new ApiError(res.status, typeof d === "object" && d && !Array.isArray(d) ? d : { message: String(d || res.statusText) });
  }
  return res.text();
}

export function setConn(state, text) {
  const el = document.getElementById("conn");
  el.dataset.state = state; el.textContent = text; el.hidden = state !== "err";      // 목업에 없는 표시 — 연결이 끊겼을 때만 경고로 보인다
}
