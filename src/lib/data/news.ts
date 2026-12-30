import { fetchApi, fetchStory, publishedRows } from "@/lib/api/client";
import { NewsArticle, Category, ContentType } from "@/lib/types";
import { mapPhotoNote, safeImageUrl } from "@/lib/media-url";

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

const HOUR = 60 * 60 * 1000;

/** The API sends the end time. Checked here too, because an answer can be a minute old. */
function isBreakingNow(a: any): boolean {
  if (!a.isBreaking || !a.publishedAt) return false;
  return Date.now() < (a.breakingUntil ? Date.parse(a.breakingUntil) : Date.parse(a.publishedAt) + 6 * HOUR);
}

function heroStart(a: any): string | undefined {
  if (!a.isFeatured || !a.publishedAt) return undefined;
  const start = a.heroFrom ?? a.publishedAt;
  const end = a.heroUntil ? Date.parse(a.heroUntil) : Date.parse(start) + 12 * HOUR;
  return Date.parse(start) <= Date.now() && Date.now() < end ? start : undefined;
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
    city: a.city?.name,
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
    heroFrom: heroStart(a),
    ...mapPhotoNote(a),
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

/** The newest story that is breaking right now. Most of the time there is none. */
export async function getBreakingNews(): Promise<NewsArticle | undefined> {
  try {
    const rows = publishedRows<any>(await fetchApi<any>('/api/news/articles/?isBreaking=true&limit=50&includeTags=false'));
    return rows.filter(isBreakingNow).map(mapArticle)[0];
  } catch (e) {
    return undefined;
  }
}

/** Stories an editor has put in the hero and whose time is running, latest start first. */
export async function getFeaturedNews(): Promise<NewsArticle[]> {
  try {
    const rows = publishedRows<any>(await fetchApi<any>('/api/news/articles/?isFeatured=true&limit=50&includeTags=false'));
    return rows.map(mapArticle).filter((a) => a.heroFrom).sort((a, b) => Date.parse(b.heroFrom!) - Date.parse(a.heroFrom!));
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

/** `place` is the name it has in the admin panel. */
export async function getArticlesByPlace(place: string): Promise<NewsArticle[]> {
  try {
    const rows = publishedRows<any>(await fetchApi<any>(`/api/news/articles/?city__name=${encodeURIComponent(place)}&limit=50`));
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
