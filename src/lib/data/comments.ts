import { fetchAllRows, fetchPublishedBySlug } from "@/lib/api/client";

export interface CommentRow {
  id: string;
  name: string;
  message: string;
  createdAt: Date;
  updatedAt: Date;
}

export async function getApprovedComments(articleSlug: string): Promise<CommentRow[]> {
  try {
    // The API ignores filters here and returns pending and rejected comments from
    // every story, so match the article and status ourselves.
    const [article, all] = await Promise.all([
      fetchPublishedBySlug<{ id: string; status?: string }>("/api/news/articles/", articleSlug),
      fetchAllRows<any>("/api/news/comments/"),
    ]);
    if (!article) return [];
    const rows = all.filter((c) => c.status === "APPROVED" && c.article === article.id);
    return rows.map((r: any) => ({
      ...r,
      name: r.authorName || r.name || "",
      message: r.body || r.message || "",
      createdAt: new Date(r.createdAt),
      updatedAt: new Date(r.updatedAt),
    }));
  } catch (e) {
    return [];
  }
}
