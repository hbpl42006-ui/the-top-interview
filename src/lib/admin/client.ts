"use client";

let activeApiBase: "/api/cms" | "/api/staff" = "/api/cms";

export function setActiveApiBase(base: "/api/cms" | "/api/staff") {
  activeApiBase = base;
}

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

/**
 * Calls the active panel API (/api/cms in /admin, /api/staff in /staff).
 * Throws a CmsError with a message that can be shown as is.
 */
export async function cms<T = unknown>(
  path: string,
  method = "GET",
  body?: unknown,
  options: { keepalive?: boolean; apiBase?: "/api/cms" | "/api/staff" } = {}
): Promise<T> {
  const { apiBase, ...fetchOptions } = options;
  const base = apiBase ?? activeApiBase;
  let response: Response;
  try {
    response = await fetch(`${base}/${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      ...fetchOptions,
    });
  } catch {
    throw new CmsError("No internet connection. Check your network and try again.", 0);
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (response.ok) return data as T;
  if (response.status === 401) {
    throw new CmsError("Your login has expired. Sign in again in a new tab, then try once more here.", 401);
  }
  throw new CmsError(firstMessage(data) || "Something went wrong. Please try again.", response.status, data ?? {});
}

export function staffApi<T = unknown>(path: string, method = "GET", body?: unknown): Promise<T> {
  return cms<T>(path, method, body, { apiBase: "/api/staff" });
}
