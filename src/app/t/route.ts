// =====================================================
// GET /t — 스레드 프로필 링크 전용 주소 (mrgongbang.com/t)
// =====================================================
// 이 주소로 들어온 손님은 유입 경로를 inflow=threads, medium=bio로 저장한다.
// 이미 저장된 유입 경로가 있어도 이번엔 덮어쓴다 (스레드 프로필 링크를 확실히 집계하기 위함).
// 저장 후 주소창에 utm이 남지 않도록 첫 화면(/)으로 바로 보낸다.

import { INFLOW_COOKIE_NAME, INFLOW_MAX_AGE_SEC, type InflowData } from "@/lib/inflow";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const url = new URL(request.url);

  const data: InflowData = { source: "threads", medium: "bio" };
  // 외부 사이트에서 왔으면 이전 페이지 주소도 같이 남긴다
  const ref = request.headers.get("referer");
  if (ref) {
    try {
      if (new URL(ref).hostname !== url.hostname) data.referrer = ref.slice(0, 300);
    } catch { /* 잘못된 referer 무시 */ }
  }

  // 클라이언트(lib/inflow.ts)와 같은 형식: encodeURIComponent(JSON)
  const value = encodeURIComponent(JSON.stringify(data));
  const secure = url.protocol === "https:" ? "; Secure" : "";

  return new Response(null, {
    status: 302,
    headers: {
      Location: new URL("/", url).toString(),
      "Set-Cookie": `${INFLOW_COOKIE_NAME}=${value}; Max-Age=${INFLOW_MAX_AGE_SEC}; Path=/; SameSite=Lax${secure}`,
      "Cache-Control": "no-store",
    },
  });
}
