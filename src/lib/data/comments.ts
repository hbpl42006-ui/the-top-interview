import { fetchApi, apiResults } from "@/lib/api/client";

export interface CommentRow {
  id: string;
  name: string;
  message: string;
  createdAt: string;
}

/** The API returns approved comments only. */
export async function getApprovedComments(storyId: string): Promise<CommentRow[]> {
  try {
    return apiResults(await fetchApi<{ results: CommentRow[] }>(`/api/news/comments/?article=${encodeURIComponent(storyId)}`));
  } catch {
    return [];
  }
}
