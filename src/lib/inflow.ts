// =====================================================
// 손님 유입 경로 (first-touch) 저장
// =====================================================
// 손님이 사이트에 처음 들어올 때 utm 파라미터 / fbclid / referrer를 쿠키(30일)에 저장하고,
// 결제 요청 시 토스페이먼츠 metadata로 넘겨 "어디서 온 손님이 결제했는지" 확인할 수 있게 한다.
// - 이미 쿠키가 있으면 덮어쓰지 않는다 (처음 들어온 경로 유지).
// - 모든 함수는 브라우저에서만 동작하고, 실패해도 예외를 던지지 않는다 (결제 흐름 보호).

export const INFLOW_COOKIE_NAME = "ms_inflow";
const COOKIE_NAME = INFLOW_COOKIE_NAME;
export const INFLOW_MAX_AGE_SEC = 60 * 60 * 24 * 30; // 30일
const MAX_AGE_SEC = INFLOW_MAX_AGE_SEC;

export type InflowData = {
  source?: string;   // utm_source (fbclid가 있으면 "meta")
  medium?: string;   // utm_medium
  campaign?: string; // utm_campaign
  content?: string;  // utm_content
  referrer?: string; // 처음 들어올 때의 이전 페이지 주소 (외부 사이트만)
};

function readCookie(): InflowData | null {
  try {
    const raw = document.cookie
      .split("; ")
      .find((c) => c.startsWith(`${COOKIE_NAME}=`))
      ?.slice(COOKIE_NAME.length + 1);
    if (!raw) return null;
    const parsed = JSON.parse(decodeURIComponent(raw));
    return parsed && typeof parsed === "object" ? (parsed as InflowData) : null;
  } catch {
    return null;
  }
}

function clean(v: string | null | undefined, max = 200): string | undefined {
  const t = (v ?? "").trim();
  return t ? t.slice(0, max) : undefined;
}

/** 첫 방문 시 1회 저장. 이미 저장돼 있으면 아무것도 하지 않는다. */
export function captureInflow(): void {
  try {
    if (typeof window === "undefined" || readCookie()) return;

    const params = new URLSearchParams(window.location.search);
    let referrer: string | undefined;
    if (document.referrer) {
      try {
        // 사이트 내부 이동은 유입 경로가 아니므로 제외
        if (new URL(document.referrer).hostname !== window.location.hostname) referrer = clean(document.referrer, 300);
      } catch { /* 잘못된 referrer 무시 */ }
    }

    const data: InflowData = {
      source: params.get("fbclid") ? "meta" : clean(params.get("utm_source")),
      medium: clean(params.get("utm_medium")),
      campaign: clean(params.get("utm_campaign")),
      content: clean(params.get("utm_content")),
      referrer,
    };
    // undefined 값은 JSON에서 빠진다
    const value = encodeURIComponent(JSON.stringify(data));
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${COOKIE_NAME}=${value}; Max-Age=${MAX_AGE_SEC}; Path=/; SameSite=Lax${secure}`;
  } catch {
    /* 쿠키 차단 등 — 무시 */
  }
}

/** utm이 없을 때 referrer 주소로 유입처를 판단한다. */
export function inflowFromReferrer(referrer: string | undefined): string {
  if (!referrer) return "direct";
  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return "direct";
  }
  const has = (domain: string) => host === domain || host.endsWith(`.${domain}`);
  if (has("threads.net") || has("threads.com")) return "threads";
  if (host.includes("naver")) return "naver";
  if (host.includes("google")) return "google";
  if (host.includes("instagram")) return "instagram";
  // 위 목록에 없는 사이트는 도메인 그대로 남긴다 (예: "daum.net")
  return host.replace(/^www\./, "");
}

// 토스 metadata 값에 문제를 일으킬 수 있는 문자 제거
function metaValue(v: string | undefined, max: number): string | undefined {
  const t = (v ?? "").replace(/[[\]"'\\<>]/g, "").trim();
  return t ? t.slice(0, max) : undefined;
}

/**
 * 토스페이먼츠 requestPayment의 metadata.
 * 예: { inflow: "meta", medium: "paid", campaign: "...", content: "...", referrer: "..." }
 * 키는 최대 5개, 값은 모두 문자열, 빈 값은 넣지 않는다.
 */
export function getTossInflowMetadata(): Record<string, string> {
  try {
    captureInflow(); // 혹시 아직 저장 전이면 지금 저장
    const d = readCookie() ?? {};
    const inflow = d.source || inflowFromReferrer(d.referrer);
    const meta: Record<string, string | undefined> = {
      inflow: metaValue(inflow, 100) || "direct",
      medium: metaValue(d.medium, 100),
      campaign: metaValue(d.campaign, 200),
      content: metaValue(d.content, 200),
      referrer: metaValue(d.referrer, 300),
    };
    return Object.fromEntries(Object.entries(meta).filter(([, v]) => v)) as Record<string, string>;
  } catch {
    return { inflow: "direct" };
  }
}
