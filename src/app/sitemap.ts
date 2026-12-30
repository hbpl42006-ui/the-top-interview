import type { MetadataRoute } from "next";
import { CATEGORIES, SITE } from "@/lib/constants";
import { fetchAllRows } from "@/lib/api/client";
import { getAllEpisodes } from "@/lib/data/podcasts";
import { getEmptySections } from "@/lib/data/sections";
import { getAllVideos } from "@/lib/data/videos";
import { categorySlug } from "@/lib/utils";

// Built per request (API responses are cached for a minute), so new stories
// appear without another deployment.
export const dynamic = "force-dynamic";

interface Row {
  slug: string;
  status?: string;
  updatedAt?: string;
  publishedAt?: string | null;
  createdAt?: string;
  category?: { name: string } | string;
}
interface ReporterRow extends Row {
  articleCount?: number;
  groundReportCount?: number;
  interviewCount?: number;
}
interface StateRow {
  slug: string;
  storyCount?: number;
}

const STATIC_PATHS = [
  "/",
  "/news",
  "/ground-reports",
  "/interviews",
  "/podcasts",
  "/videos",
  "/special-reports",
  "/category",
  "/location",
  "/about",
  "/contact",
  "/public-voice",
  "/newsletter",
  "/privacy-policy",
  "/terms",
  "/disclaimer",
  "/editorial-policy",
  "/corrections-policy",
  "/fact-check-policy",
];

/** One failing section must not take the whole sitemap down. */
async function load<T>(endpoint: string): Promise<T[]> {
  try {
    return await fetchAllRows<T>(endpoint);
  } catch (error) {
    console.error(`Sitemap: could not load ${endpoint}`, error);
    return [];
  }
}

/** Only list pages that open: published, and not scheduled for later. */
function isLive(row: Row) {
  const published = !row.status || row.status === "PUBLISHED";
  return published && Boolean(row.slug?.trim()) && !(row.publishedAt && new Date(row.publishedAt) > new Date());
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [news, groundReports, interviews, episodes, videos, specialReports, states, reporters, empty] = await Promise.all([
    load<Row>("/api/news/articles/"),
    load<Row>("/api/news/ground-reports/"),
    load<Row>("/api/media/interviews/"),
    getAllEpisodes(),
    getAllVideos(),
    load<Row>("/api/news/special-reports/"),
    load<StateRow>("/api/core/states/"),
    load<ReporterRow>("/api/news/reporters/"),
    getEmptySections(),
  ]);

  const entries = (path: string, rows: Row[]): MetadataRoute.Sitemap =>
    rows.filter(isLive).map((row) => {
      const lastModified = row.updatedAt ?? row.publishedAt ?? row.createdAt;
      return {
        url: `${SITE.url}/${path}/${encodeURIComponent(row.slug)}`,
        ...(lastModified ? { lastModified } : {}),
      };
    });

  // Empty category and location pages are thin content, so leave them out until they have a story.
  const usedCategories = new Set(
    news.filter(isLive).map((row) => (typeof row.category === "object" ? row.category.name : row.category))
  );
  const categoryPages = CATEGORIES.filter((name) => usedCategories.has(name)).map((name) => ({
    url: `${SITE.url}/category/${categorySlug(name)}`,
  }));
  const locationPages = states
    .filter((state) => (state.storyCount ?? 0) > 0)
    .map((state) => ({ url: `${SITE.url}/location/${encodeURIComponent(state.slug)}` }));

  return [
    ...STATIC_PATHS.filter((path) => !empty.includes(path)).map((path) => ({ url: `${SITE.url}${path}` })),
    ...entries("news", news),
    ...entries("ground-report", groundReports),
    ...entries("interview", interviews),
    ...entries("podcast", episodes),
    ...entries("video", videos),
    ...entries("special-report", specialReports),
    ...categoryPages,
    ...locationPages,
    ...entries("reporter", reporters.filter((r) => (r.articleCount ?? 0) + (r.groundReportCount ?? 0) + (r.interviewCount ?? 0) > 0)),
  ];
}
