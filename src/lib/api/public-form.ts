import { NextResponse } from "next/server";
import { visitorHeaders } from "@/lib/api/visitor";
import { clientIp, limit } from "@/lib/rate-limit";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const TOO_MANY = "Too many messages from this connection. Please try again later.";

/** Sends a reader's form to the API. The API checks every field and has its own rate limit. */
export async function forwardPublicForm(request: Request, endpoint: string, fields: (body: Record<string, unknown>) => Record<string, unknown>) {
  if (!limit(`${endpoint}:${clientIp(request)}`, { max: 10, windowMs: 60 * 60 * 1000 }).success) {
    return NextResponse.json({ success: false, error: TOO_MANY }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ success: false, error: "Please fill in the form." }, { status: 400 });

  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...visitorHeaders(request) },
      body: JSON.stringify(fields(body)),
      signal: AbortSignal.timeout(15000),
    });
    const data = await response.json().catch(() => null);
    if (response.ok) return NextResponse.json({ success: true, data }, { status: response.status });
    if (response.status === 429) return NextResponse.json({ success: false, error: TOO_MANY }, { status: 429 });
    const [field, messages] = Object.entries(data ?? {})[0] ?? [];
    const message = Array.isArray(messages) ? String(messages[0]) : typeof messages === "string" ? messages : "Could not send this. Please check the form.";
    return NextResponse.json({ success: false, error: field && field !== "detail" ? `${field}: ${message}` : message }, { status: response.status });
  } catch (error) {
    console.error(`[form] ${endpoint} failed:`, error);
    return NextResponse.json({ success: false, error: "Could not send this right now. Please try again." }, { status: 502 });
  }
}
