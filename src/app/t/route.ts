// GET /t — 스레드 프로필 링크 전용 주소 (mrgongbang.com/t)
// inflow=threads, medium=bio로 저장(기존 값 덮어쓰기) 후 첫 화면(/)으로 이동. 공통 처리: lib/bio-link.ts
import { bioLinkRedirect } from "@/lib/bio-link";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return bioLinkRedirect(request, "threads");
}
