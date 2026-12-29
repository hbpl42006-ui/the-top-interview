"use client";

export class CmsError extends Error {
  constructor(message: string, public status: number, public data: Record<string, unknown> = {}) {
    super(message);
  }
}

function firstMessage(data: unknown): string | undefined {
  if (typeof data === "string") return data;
  if (Array.isArray(data)) return data.map(firstMessage).find(Boolean);
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    return firstMessage(record.detail) ?? Object.values(record).map(firstMessage).find(Boolean);
  }
}

/** Calls the admin API through /api/cms. Throws a CmsError with a message that can be shown as is. */
export async function cms<T = unknown>(path: string, method = "GET", body?: unknown, options: { keepalive?: boolean } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/cms/${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      ...options,
    });
  } catch {
    throw new CmsError("No internet connection. Check your network and try again.", 0);
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (response.ok) return data as T;
  if (response.status === 401) throw new CmsError("Your login has expired. Sign in again in a new tab, then try once more here.", 401);
  throw new CmsError(firstMessage(data) || "Something went wrong. Please try again.", response.status, data ?? {});
}
