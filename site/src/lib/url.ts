// base 경로(저장소 이름)를 붙인 내부 주소. 모든 내부 링크·자산은 이것을 거친다.
const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
export const u = (p: string) => (/^(https?:)?\/\//.test(p) ? p : BASE + "/" + p.replace(/^\//, ""));
