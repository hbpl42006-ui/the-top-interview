import { fetchApi, fetchStory, publishedRows } from "@/lib/api/client";
import { NewsArticle, Category, ContentType } from "@/lib/types";
import { safeImageUrl } from "@/lib/media-url";

// The API sends enum codes; the site shows these labels. Unknown codes show no label.
const FACT_CHECK_LABELS: Record<string, NewsArticle["factCheck"]> = {
  VERIFIED: "Verified",
  UNDER_REVIEW: "Under Review",
  DISPUTED: "Disputed",
};
const CONTENT_LABELS: Record<string, NewsArticle["contentLabel"]> = {
  NEWS: "News",
  OPINION: "Opinion",
  SPONSORED: "Sponsored",
};

const BREAKING_MS = 24 * 60 * 60 * 1000;

/** "Breaking" ends by itself 24 hours after publishing, even if the editor's switch stays on. */
function isBreakingNow(a: any): boolean {
  const age = Date.now() - new Date(a.publishedAt).getTime();
  return Boolean(a.isBreaking && a.publishedAt) && age >= 0 && age < BREAKING_MS;
}

function mapArticle(a: any): NewsArticle {
  const type: ContentType = a.category?.name === "Ground Reports" ? "ground-report" : "news";

  return {
    id: a.id,
    slug: a.slug,
    type,
    headline: a.headline,
    subheadline: a.subheadline ?? "",
    category: (a.category?.name || "") as Category,
    location: a.locationLabel || a.city?.name || undefined,
    state: a.city?.state?.name,
    image: safeImageUrl(a.image),
    videoUrl: a.videoUrl ?? undefined,
    excerpt: a.excerpt,
    bodyHtml: a.bodyHtml ?? "",
    imageAlt: a.imageAlt ?? "",
    metaTitle: a.metaTitle || undefined,
    metaDescription: a.metaDescription || undefined,
    ogImage: a.ogImage || undefined,
    quote: a.quoteText ? { text: a.quoteText, attribution: a.quoteAttribution ?? "" } : undefined,
    keyPoints: a.keyPoints ?? undefined,
    readerCredit: a.readerCredit ?? undefined,
    reporter: a.reporter?.slug ?? "",
    reporterName: a.reporter?.name ?? "",
    publishedAt: a.publishedAt || a.createdAt,
    updatedAt: a.updatedAt,
    tags: (a.tags || []).map((t: any) => t.name),
    isBreaking: isBreakingNow(a),
    isFeatured: a.isFeatured,
    factCheck: FACT_CHECK_LABELS[a.factCheck],
    contentLabel: CONTENT_LABELS[a.contentLabel],
    readMinutes: a.readMinutes,
  };
}

/** Extra rows to request so a list is still full after drafts are removed. */
const DRAFT_MARGIN = 10;

export async function getAllNews(): Promise<NewsArticle[]> {
  try {
    const data = await fetchApi<any>('/api/news/articles/');
    return publishedRows<any>(data).map(mapArticle);
  } catch (e) {
    return [];
  }
}

export async function getArticleBySlug(slug: string, previewToken?: string): Promise<NewsArticle | undefined> {
  const row = await fetchStory<any>("NEWS", "/api/news/articles/", slug, previewToken);
  return row && mapArticle(row);
}

/** Articles that began with a message from a reader. */
export async function getNewsFromReaders(limit = 6): Promise<NewsArticle[]> {
  try {
    const data = await fetchApi<any>(`/api/news/articles/?fromReaders=true&limit=${limit}&includeTags=false`);
    return publishedRows<any>(data).slice(0, limit).map(mapArticle);
  } catch (e) {
    return [];
  }
}

/** Breaking stories of the last 24 hours, newest first. Often empty, and then the strip is hidden. */
export async function getBreakingNews(): Promise<NewsArticle[]> {
  try {
    const data = await fetchApi<any>('/api/news/articles/?isBreaking=true');
    const rows = publishedRows<any>(data);
    return rows.filter(isBreakingNow).slice(0, 6).map(mapArticle);
  } catch (e) {
    return [];
  }
}

export async function getFeaturedNews(): Promise<NewsArticle[]> {
  try {
    const data = await fetchApi<any>('/api/news/articles/?isFeatured=true&limit=4&includeTags=false');
    const rows = publishedRows<any>(data);
    return rows.slice(0, 4).map(mapArticle);
  } catch (e) {
    return [];
  }
}

export async function getLatestNews(limit = 8): Promise<NewsArticle[]> {
  try {
    const data = await fetchApi<any>(`/api/news/articles/?limit=${limit + DRAFT_MARGIN}&includeTags=false`);
    const rows = publishedRows<any>(data);
    return rows.slice(0, limit).map(mapArticle);
  } catch (e) {
    return [];
  }
}

/** Lead stories for the homepage: featured first, topped up with the latest so the hero is never empty. */
export async function getHeroNews(limit = 4): Promise<NewsArticle[]> {
  const featured = await getFeaturedNews();
  if (featured.length >= limit) return featured.slice(0, limit);
  const latest = await getLatestNews(limit * 2);
  const seen = new Set(featured.map((a) => a.slug));
  return [...featured, ...latest.filter((a) => !seen.has(a.slug))].slice(0, limit);
}

export async function getRelatedArticles(article: NewsArticle, limit = 3): Promise<NewsArticle[]> {
  try {
    const data = await fetchApi<any>(`/api/news/articles/?category__name=${encodeURIComponent(article.category)}`);
    let rows = publishedRows<any>(data);
    rows = rows.filter((r: any) => r.slug !== article.slug);
    return rows.slice(0, limit).map(mapArticle);
  } catch (e) {
    return [];
  }
}

export async function getArticlesByCategory(category: string): Promise<NewsArticle[]> {
  try {
    const data = await fetchApi<any>(`/api/news/articles/?category__name=${encodeURIComponent(category)}`);
    const rows = publishedRows<any>(data);
    return rows.map(mapArticle);
  } catch (e) {
    return [];
  }
}

export async function getArticlesByState(state: string): Promise<NewsArticle[]> {
  try {
    const data = await fetchApi<any>(`/api/news/articles/?city__state__name=${encodeURIComponent(state)}`);
    const rows = publishedRows<any>(data);
    return rows.map(mapArticle);
  } catch (e) {
    return [];
  }
}

export async function getArticlesByReporter(reporterSlug: string): Promise<NewsArticle[]> {
  try {
    const data = await fetchApi<any>(`/api/news/articles/?reporter__slug=${encodeURIComponent(reporterSlug)}`);
    const rows = publishedRows<any>(data);
    return rows.map(mapArticle);
  } catch (e) {
    return [];
  }
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function getPaginatedNews({
  page = 1,
  pageSize = 20,
  category,
  q,
}: {
  page?: number;
  pageSize?: number;
  category?: string;
  q?: string;
}): Promise<PaginatedResult<NewsArticle>> {
  try {
    const params = new URLSearchParams();
    params.set('page', page.toString());
    // Django DRF doesn't use pageSize by default unless configured. Let's pass it anyway or assume 20.
    
    if (category) params.set('category__name', category);
    if (q) params.set('search', q);

    const data = await fetchApi<any>(`/api/news/articles/?${params.toString()}`);
    const rows = publishedRows<any>(data);
    const total = data.count || rows.length;
    
    // Page size is fixed by the API. Show every row it returns: slicing here would
    // hide stories that then appear on no page at all.
    const items = rows.map(mapArticle);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  } catch (e) {
    return { items: [], total: 0, page, pageSize, totalPages: 1 };
  }
}
