import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { isStaff } from "@/lib/admin/roles";

/** Publishing an article from a submission also uploads its video. */
export const maxDuration = 60;

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/**
 * The admin panel's only door to the API. Adds the signed-in person's token,
 * which never reaches the browser. Django checks the role on every request.
 */
async function forward(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const isRead = request.method === "GET";
  if (!isRead) {
    // Another website must not be able to act with an editor's cookie.
    const origin = request.headers.get("origin");
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) return NextResponse.json({ detail: "This request was blocked." }, { status: 403 });
  }

  const session = await auth();
  if (!session?.accessToken) return NextResponse.json({ detail: "Sign in to continue." }, { status: 401 });
  if (!isStaff(session.user.role)) return NextResponse.json({ detail: "You do not have access to the admin panel." }, { status: 403 });

  const { path } = await params;
  if (path.some((part) => !/^[\w-]+$/.test(part))) return NextResponse.json({ detail: "Not found." }, { status: 404 });

  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/cms/${path.join("/")}/${request.nextUrl.search}`, {
      method: request.method,
      headers: { Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
      body: isRead ? undefined : await request.text(),
      cache: "no-store",
      signal: AbortSignal.timeout(55000),
    });
  } catch (error) {
    console.error("[cms] API unreachable:", error);
    return NextResponse.json({ detail: "The server did not answer. Your work is still on this page. Try again in a moment." }, { status: 502 });
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  // Show changes on the website at once instead of after the one-minute cache. Draft saves change nothing there.
  const isDraftSave = path[0] === "content" && path.length <= 2 && request.method !== "DELETE" && data?.status !== "PUBLISHED";
  if (!isRead && response.ok && !isDraftSave) revalidatePath("/", "layout");
  if (response.status === 204) return new NextResponse(null, { status: 204 });
  return NextResponse.json(data ?? { detail: "Something went wrong. Please try again." }, { status: response.status });
}

export { forward as GET, forward as POST, forward as PATCH, forward as DELETE };
