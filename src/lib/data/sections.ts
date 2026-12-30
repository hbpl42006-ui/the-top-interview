import { cache } from "react";
import { apiResults, fetchApi } from "@/lib/api/client";

const SECTIONS = {
  "/news": "/api/news/articles/",
  "/ground-reports": "/api/news/ground-reports/",
  "/interviews": "/api/media/interviews/",
  "/special-reports": "/api/news/special-reports/",
};

/**
 * Addresses of the story sections with nothing published, so menus and the sitemap
 * can leave them out. They come back by themselves with the first story. A section
 * that could not be checked counts as filled: an API outage must not empty the menu.
 */
export const getEmptySections = cache(async (): Promise<string[]> => {
  const checked = await Promise.all(
    Object.entries(SECTIONS).map(async ([href, endpoint]) => {
      try {
        return apiResults(await fetchApi<unknown[]>(`${endpoint}?limit=1`)).length === 0 ? href : "";
      } catch {
        return "";
      }
    })
  );
  const empty = checked.filter(Boolean);
  // Category pages list news.
  return empty.includes("/news") ? [...empty, "/category"] : empty;
});
