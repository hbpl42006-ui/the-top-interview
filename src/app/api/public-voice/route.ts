import { fail, ok } from "@/lib/api-response";
import { apiResults, fetchApi } from "@/lib/api/client";

/** Reader stories an editor has approved. The API leaves out contact details. */
export async function GET() {
  try {
    return ok(apiResults(await fetchApi<{ results: unknown[] }>("/api/submissions/news-tips/")));
  } catch (error) {
    console.error("[public-voice] failed:", error);
    return fail("Failed to load community stories.", 502);
  }
}
