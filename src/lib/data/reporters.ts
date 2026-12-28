import { fetchApi } from "@/lib/api/client";
import { Reporter } from "@/lib/types";
import { safeImageUrl } from "@/lib/media-url";

function mapReporter(r: any): Reporter {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    designation: r.designation,
    location: r.location ? `${r.location.name}, ${r.location.state?.name || ''}` : "",
    bio: r.bio,
    photo: safeImageUrl(r.photo),
    twitter: r.twitter ?? undefined,
    instagram: r.instagram ?? undefined,
    email: r.email ?? undefined,
    articleCount: r.articleCount || 0,
    groundReportCount: r.groundReportCount || 0,
    interviewCount: r.interviewCount || 0,
  };
}

export async function getAllReporters(): Promise<Reporter[]> {
  const data = await fetchApi<any>('/api/news/reporters/');
  const rows = Array.isArray(data) ? data : data.results || [];
  return rows.map(mapReporter);
}

export async function getReporterBySlug(slug: string): Promise<Reporter | undefined> {
  if (!slug) return undefined;
  const data = await fetchApi<any>(`/api/news/reporters/?slug=${encodeURIComponent(slug)}`);
  const rows = Array.isArray(data) ? data : data.results || [];
  if (!rows.length) return undefined;
  return mapReporter(rows[0]);
}

/** Byline details for a story page. A failing reporter lookup must never take the story down with it. */
export async function getStoryReporter(slug: string): Promise<Reporter | undefined> {
  return getReporterBySlug(slug).catch(() => undefined);
}
