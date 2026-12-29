const NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : undefined);

export interface RequestOptions extends RequestInit {
  token?: string;
  /** Milliseconds before the request is aborted. Set null to disable. */
  timeoutMs?: number | null;
  /** Server-side public GET revalidation interval in seconds. */
  revalidateSeconds?: number | null;
}

export async function fetchApi<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { token, headers, timeoutMs = 8000, revalidateSeconds = 60, ...rest } = options;
  if (!NEXT_PUBLIC_API_URL) throw new Error('NEXT_PUBLIC_API_URL is required outside development.');

  const isFormData = typeof FormData !== 'undefined' && rest.body instanceof FormData;
  const authHeaders: Record<string, string> = isFormData ? {} : { 'Content-Type': 'application/json' };

  if (token) {
    authHeaders['Authorization'] = `Bearer ${token}`;
  }

  const timeout = timeoutMs == null ? undefined : AbortSignal.timeout(timeoutMs);
  const signal = timeout && rest.signal ? AbortSignal.any([rest.signal, timeout]) : (rest.signal ?? timeout);
  const isGet = !rest.method || rest.method.toUpperCase() === "GET";
  const shouldRevalidate = isGet && !token && !rest.cache && typeof window === "undefined" && revalidateSeconds != null;
  const response = await fetch(`${NEXT_PUBLIC_API_URL}${endpoint}`, {
    headers: {
      ...authHeaders,
      ...headers,
    },
    ...rest,
    ...(shouldRevalidate ? { next: { revalidate: revalidateSeconds } } : {}),
    signal,
  });

  if (!response.ok) {
    let errorData;
    try {
      errorData = await response.json();
    } catch {
      errorData = { detail: response.statusText };
    }
    const error = new Error(errorData.detail || 'API request failed');
    (error as any).status = response.status;
    (error as any).data = errorData;
    throw error;
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return null as unknown as T;
  }

  return response.json();
}

export function apiResults<T>(data: T[] | { results?: T[] }): T[] {
  return Array.isArray(data) ? data : data.results ?? [];
}

/** Rows safe to show publicly. The API leaves drafts out; this is a second check. */
export function publishedRows<T extends { status?: string }>(data: T[] | { results?: T[] }): T[] {
  return apiResults(data).filter((row) => !row.status || row.status === "PUBLISHED");
}

/** Every row of a paginated list endpoint (the API caps each page at 20). */
export async function fetchAllRows<T>(endpoint: string, maxPages = 50): Promise<T[]> {
  const first = await fetchApi<T[] | { count?: number; results?: T[] }>(endpoint);
  const rows = apiResults(first);
  if (Array.isArray(first) || rows.length === 0) return rows;
  const pages = Math.min(maxPages, Math.ceil((first.count ?? rows.length) / rows.length));
  const join = endpoint.includes("?") ? "&" : "?";
  const rest = await Promise.all(
    Array.from({ length: pages - 1 }, (_, i) => fetchApi<{ results?: T[] }>(`${endpoint}${join}page=${i + 2}`))
  );
  return [...rows, ...rest.flatMap((page) => apiResults(page))];
}

/**
 * One published record from its detail endpoint. List endpoints ignore `?slug=`
 * for most models and leave out the body. Returns undefined only when the record
 * is missing or unpublished; an API outage throws, so search engines see a
 * temporary 5xx instead of a 404 that would drop the page from the index.
 */
export async function fetchPublishedBySlug<T extends { status?: string }>(endpoint: string, slug: string): Promise<T | undefined> {
  let decoded = slug;
  try {
    decoded = decodeURIComponent(slug);
  } catch {
    /* not percent-encoded */
  }
  if (!decoded) return undefined;
  try {
    const row = await fetchApi<T>(`${endpoint}${encodeURIComponent(decoded)}/`);
    return !row.status || row.status === "PUBLISHED" ? row : undefined;
  } catch (error) {
    if ((error as { status?: number }).status === 404) return undefined;
    throw error;
  }
}

/** One story for its page: the published version, or an unpublished one when the editor's signed preview link is used. */
export async function fetchStory<T extends { status?: string }>(type: string, endpoint: string, slug: string, previewToken?: string): Promise<T | undefined> {
  if (!previewToken) return fetchPublishedBySlug<T>(endpoint, slug);
  try {
    const preview = await fetchApi<{ type: string; story: T }>(`/api/cms/preview/?token=${encodeURIComponent(previewToken)}`, { cache: "no-store" });
    return preview.type === type ? preview.story : undefined;
  } catch (error) {
    if ((error as { status?: number }).status === 404) return undefined;
    throw error;
  }
}
