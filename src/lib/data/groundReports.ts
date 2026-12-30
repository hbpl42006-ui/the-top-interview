import { fetchApi, fetchStory, publishedRows } from "@/lib/api/client";
import { GroundReport } from "@/lib/types";
import { mapPhotoNote, safeImageUrl } from "@/lib/media-url";

function mapGroundReport(g: any): GroundReport {
  return {
    id: g.id,
    slug: g.slug,
    headline: g.headline,
    location: g.locationLabel || "",
    city: g.cityDetail?.name || "",
    state: g.cityDetail?.state?.name || "",
    reporter: g.reporterDetail?.slug || "",
    reporterName: g.reporterDetail?.name || "",
    category: "Ground Reports",
    image: safeImageUrl(g.image),
    ...mapPhotoNote(g),
    videoUrl: g.videoUrl ?? undefined,
    excerpt: g.excerpt,
    bodyHtml: g.bodyHtml ?? "",
    imageAlt: g.imageAlt ?? "",
    metaTitle: g.metaTitle || undefined,
    metaDescription: g.metaDescription || undefined,
    ogImage: g.ogImage || undefined,
    publishedAt: g.publishedAt || g.createdAt,
    duration: g.duration ?? undefined,
    tags: (g.tags || []).map((t: any) => t.name),
    mapQuery: g.mapQuery || g.locationLabel || "",
  };
}

export async function getAllGroundReports(): Promise<GroundReport[]> {
  try {
    return publishedRows<any>(await fetchApi<any>('/api/news/ground-reports/')).map(mapGroundReport);
  } catch (e) {
    return [];
  }
}

export async function getGroundReportBySlug(slug: string, previewToken?: string): Promise<GroundReport | undefined> {
  const row = await fetchStory<any>("GROUND_REPORT", "/api/news/ground-reports/", slug, previewToken);
  return row && mapGroundReport(row);
}

export async function getLatestGroundReports(limit = 6): Promise<GroundReport[]> {
  return (await getAllGroundReports()).slice(0, limit);
}

// The API does not support filtering ground reports, so these filter here.
export async function getGroundReportsByReporter(reporterSlug: string): Promise<GroundReport[]> {
  return (await getAllGroundReports()).filter((r) => r.reporter === reporterSlug);
}

export async function getGroundReportsByState(state: string): Promise<GroundReport[]> {
  return (await getAllGroundReports()).filter((r) => r.state === state);
}

export async function getRelatedGroundReports(current: GroundReport, limit = 3): Promise<GroundReport[]> {
  const others = (await getAllGroundReports()).filter((r) => r.slug !== current.slug);
  const sameState = others.filter((r) => current.state && r.state === current.state);
  return (sameState.length > 0 ? sameState : others).slice(0, limit);
}
