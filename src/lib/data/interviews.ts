import { fetchApi, fetchPublishedBySlug, publishedRows } from "@/lib/api/client";
import { getGuestRefs, getReporterRefs, resolveRef, type GuestRef, type ReporterRef } from "@/lib/data/refs";
import { Interview } from "@/lib/types";
import { safeImageUrl } from "@/lib/media-url";

function mapInterview(i: any, guests: Map<string, GuestRef>, reporters: Map<string, ReporterRef>): Interview {
  const guest = resolveRef<GuestRef>(i.guest, guests);
  const reporter = resolveRef<ReporterRef>(i.reporter, reporters);
  return {
    id: i.id,
    slug: i.slug,
    guest: guest?.name || "",
    guestDesignation: guest?.designation || "",
    guestPhoto: safeImageUrl(guest?.photo),
    category: i.category,
    topic: i.topic,
    thumbnail: safeImageUrl(i.thumbnail),
    videoUrl: i.videoUrl ?? undefined,
    duration: i.duration,
    excerpt: i.excerpt,
    body: (i.body || "").split(/\n{2,}/).filter(Boolean),
    publishedAt: i.publishedAt || i.createdAt,
    reporter: reporter?.slug || "",
    reporterName: reporter?.name || "",
    views: i.views,
    tags: (i.tags || []).map((t: any) => t.name),
  };
}

async function mapInterviews(rows: any[]): Promise<Interview[]> {
  const [guests, reporters] = await Promise.all([getGuestRefs(), getReporterRefs()]);
  return rows.map((row) => mapInterview(row, guests, reporters));
}

export async function getAllInterviews(): Promise<Interview[]> {
  try {
    return await mapInterviews(publishedRows<any>(await fetchApi<any>('/api/media/interviews/')));
  } catch (e) {
    return [];
  }
}

export interface AdminInterviewRow {
  id: string;
  slug: string;
  topic: string;
  status: string;
  views: number;
  category: string;
  guest: { name: string };
  reporter: { name: string };
  createdAt: Date;
  updatedAt: Date;
  excerpt: string;
  body: string;
  thumbnail: string;
  reporterId: string;
}

export async function getAllInterviewsForAdmin(token?: string): Promise<AdminInterviewRow[]> {
  try {
    const data = await fetchApi<any>('/api/media/interviews/', { token });
    const rows = Array.isArray(data) ? data : data.results || [];
    return rows.map((r: any) => ({
      ...r,
      guest: r.guest || { name: "" },
      reporter: r.reporter || { name: "" },
      createdAt: new Date(r.createdAt),
      updatedAt: new Date(r.updatedAt),
      excerpt: r.excerpt || "",
      body: r.body || "",
      thumbnail: r.thumbnail || "",
      reporterId: r.reporter_id || "",
    }));
  } catch (e) {
    return [];
  }
}

export async function getInterviewBySlug(slug: string): Promise<Interview | undefined> {
  const row = await fetchPublishedBySlug<any>("/api/media/interviews/", slug);
  return row && (await mapInterviews([row]))[0];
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
