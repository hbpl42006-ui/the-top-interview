import { fetchApi, fetchStory, publishedRows } from "@/lib/api/client";
import { Interview } from "@/lib/types";
import { safeImageUrl } from "@/lib/media-url";

function mapInterview(i: any): Interview {
  return {
    id: i.id,
    slug: i.slug,
    guest: i.guestDetail?.name || "",
    guestDesignation: i.guestDetail?.designation || "",
    guestPhoto: safeImageUrl(i.guestDetail?.photo),
    category: i.category,
    topic: i.topic,
    thumbnail: safeImageUrl(i.thumbnail),
    videoUrl: i.videoUrl ?? undefined,
    duration: i.duration,
    excerpt: i.excerpt,
    bodyHtml: i.bodyHtml ?? "",
    imageAlt: i.imageAlt ?? "",
    metaTitle: i.metaTitle || undefined,
    metaDescription: i.metaDescription || undefined,
    ogImage: i.ogImage || undefined,
    publishedAt: i.publishedAt || i.createdAt,
    reporter: i.reporterDetail?.slug || "",
    reporterName: i.reporterDetail?.name || "",
    views: i.views,
    tags: (i.tags || []).map((t: any) => t.name),
  };
}

export async function getAllInterviews(): Promise<Interview[]> {
  try {
    return publishedRows<any>(await fetchApi<any>('/api/media/interviews/')).map(mapInterview);
  } catch (e) {
    return [];
  }
}

export async function getInterviewBySlug(slug: string, previewToken?: string): Promise<Interview | undefined> {
  const row = await fetchStory<any>("INTERVIEW", "/api/media/interviews/", slug, previewToken);
  return row && mapInterview(row);
}

// The API does not support filtering interviews, so these filter here.
export async function getInterviewsByReporter(reporterSlug: string): Promise<Interview[]> {
  return (await getAllInterviews()).filter((i) => i.reporter === reporterSlug);
}

export async function getLatestInterviews(limit = 6): Promise<Interview[]> {
  return (await getAllInterviews()).slice(0, limit);
}

export async function getRelatedInterviews(current: Interview, limit = 3): Promise<Interview[]> {
  const others = (await getAllInterviews()).filter((i) => i.slug !== current.slug);
  const sameCategory = others.filter((i) => i.category === current.category);
  return (sameCategory.length > 0 ? sameCategory : others).slice(0, limit);
}

export const interviewCategories = [
  "Politicians",
  "Government Officials",
  "Entrepreneurs",
  "Teachers",
  "Doctors",
  "Students",
  "Social Workers",
  "Celebrities",
  "Experts",
  "Local Leaders",
  "Common People",
  "Industry Experts",
];
