import { fetchApi, fetchPublishedBySlug, publishedRows } from "@/lib/api/client";
import { getCityRefs, getReporterRefs, resolveRef, type CityRef, type ReporterRef } from "@/lib/data/refs";
import { GroundReport } from "@/lib/types";
import { safeImageUrl } from "@/lib/media-url";

function mapGroundReport(g: any, reporters: Map<string, ReporterRef>, cities: Map<string, CityRef>): GroundReport {
  const city = resolveRef<CityRef>(g.city, cities);
  const reporter = resolveRef<ReporterRef>(g.reporter, reporters);
  return {
    id: g.id,
    slug: g.slug,
    headline: g.headline,
    location: g.locationLabel || city?.name || "",
    state: city?.state?.name || "",
    reporter: reporter?.slug || "",
    reporterName: reporter?.name || "",
    category: "Ground Reports",
    image: safeImageUrl(g.image),
    videoUrl: g.videoUrl ?? undefined,
    excerpt: g.excerpt,
    body: (g.body || "").split(/\n{2,}/).filter(Boolean),
    publishedAt: g.publishedAt || g.createdAt,
    duration: g.duration ?? undefined,
    views: g.views,
    tags: (g.tags || []).map((t: any) => t.name),
    mapQuery: g.mapQuery || "",
  };
}

async function mapGroundReports(rows: any[]): Promise<GroundReport[]> {
  const [reporters, cities] = await Promise.all([getReporterRefs(), getCityRefs()]);
  return rows.map((row) => mapGroundReport(row, reporters, cities));
}

export async function getAllGroundReports(): Promise<GroundReport[]> {
  try {
    return await mapGroundReports(publishedRows<any>(await fetchApi<any>('/api/news/ground-reports/')));
  } catch (e) {
    return [];
  }
}

export interface AdminGroundReportRow {
  id: string;
  slug: string;
  headline: string;
  status: string;
  views: number;
  city: { name: string };
  reporter: { name: string };
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date;
  excerpt: string;
  body: string;
  image: string;
  cityId: string;
  reporterId: string;
  mapQuery: string;
}

export async function getAllGroundReportsForAdmin(token?: string): Promise<AdminGroundReportRow[]> {
  try {
    const data = await fetchApi<any>('/api/news/ground-reports/', { token });
    const rows = Array.isArray(data) ? data : data.results || [];
    return rows.map((r: any) => ({
      ...r,
      city: r.city || { name: "" },
      reporter: r.reporter || { name: "" },
      createdAt: new Date(r.createdAt),
      updatedAt: new Date(r.updatedAt),
      publishedAt: new Date(r.publishedAt || r.createdAt),
      excerpt: r.excerpt || "",
      body: r.body || "",
      image: r.image || "",
      cityId: r.city_id || "",
      reporterId: r.reporter_id || "",
      mapQuery: r.mapQuery || "",
    }));
  } catch (e) {
    return [];
  }
}

export async function getGroundReportBySlug(slug: string): Promise<GroundReport | undefined> {
  const row = await fetchPublishedBySlug<any>("/api/news/ground-reports/", slug);
  return row && (await mapGroundReports([row]))[0];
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
