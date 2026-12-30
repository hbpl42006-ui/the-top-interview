import { fetchApi, fetchStory, publishedRows } from "@/lib/api/client";
import { SpecialReport } from "@/lib/types";
import { mapPhotoNote, safeImageUrl } from "@/lib/media-url";

function mapSpecialReport(s: any): SpecialReport {
  return {
    slug: s.slug,
    title: s.title,
    dek: s.dek,
    seriesName: s.seriesName || undefined,
    reporterName: s.reporterDetail?.name ?? "",
    reporter: s.reporterDetail?.slug ?? "",
    bodyHtml: s.bodyHtml ?? "",
    imageAlt: s.imageAlt ?? "",
    metaTitle: s.metaTitle || undefined,
    metaDescription: s.metaDescription || undefined,
    ogImage: s.ogImage || undefined,
    image: safeImageUrl(s.image),
    ...mapPhotoNote(s),
    location: s.location,
    publishedAt: s.publishedAt || s.createdAt,
    chapters: s.chapters || [],
    timeline: s.timeline || [],
  };
}

export async function getAllSpecialReports(): Promise<SpecialReport[]> {
  try {
    const data = await fetchApi<any>('/api/news/special-reports/');
    return publishedRows<any>(data).map(mapSpecialReport);
  } catch (e) {
    return [];
  }
}

export async function getSpecialReportBySlug(slug: string, previewToken?: string): Promise<SpecialReport | undefined> {
  const row = await fetchStory<any>("SPECIAL_REPORT", "/api/news/special-reports/", slug, previewToken);
  return row && mapSpecialReport(row);
}
