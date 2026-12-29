import { NextResponse, type NextRequest } from "next/server";
import { visitorHeaders } from "@/lib/api/visitor";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/** Records one page view. See TrackView in backend/core/views.py for what is stored. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (process.env.NEXT_PUBLIC_ANALYTICS_ENABLED === "true" && typeof body?.path === "string") {
    await fetch(`${API_URL}/api/core/track/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...visitorHeaders(request) },
      body: JSON.stringify({
        path: body.path,
        referrer: typeof body.referrer === "string" ? body.referrer.slice(0, 255) : "",
        country: request.headers.get("x-vercel-ip-country") ?? "",
      }),
      signal: AbortSignal.timeout(5000),
    }).catch(() => undefined);
  }
  return new NextResponse(null, { status: 204 });
}
