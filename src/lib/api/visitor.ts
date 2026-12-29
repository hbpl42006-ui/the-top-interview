import { clientIp } from "@/lib/rate-limit";

/** Tells the API which reader a forwarded form comes from, so its rate limits count people and not this server. */
export function visitorHeaders(request: Request): Record<string, string> {
  const secret = process.env.PROXY_SHARED_SECRET;
  if (!secret) return {};
  return {
    "X-Proxy-Secret": secret,
    // On Vercel this header cannot be faked by the visitor.
    "X-Client-IP": request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || clientIp(request),
    "X-Visitor-Agent": (request.headers.get("user-agent") ?? "").slice(0, 300),
  };
}
