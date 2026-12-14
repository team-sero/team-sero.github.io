// src/data/videos.json 을 정적 파일 /videos.json 으로 내보낸다 — 콘솔 체험(public/console)이 ../videos.json 으로 읽는다.
// youtube 칸만 채우면 콘솔의 '영상' 창 · '영상으로만 보기'에도 바로 연결된다.
import videos from "../data/videos.json";

export const prerender = true;
export function GET() {
  return new Response(JSON.stringify(videos), { headers: { "Content-Type": "application/json; charset=utf-8" } });
}
