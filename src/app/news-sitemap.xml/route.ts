import { SITE } from "@/lib/constants";
import { getAllNews } from "@/lib/data/news";
import { getAllGroundReports } from "@/lib/data/groundReports";
import { textLang } from "@/lib/utils";

export const dynamic = "force-dynamic";

const TWO_DAYS_MS = 48 * 60 * 60 * 1000;

function escapeXml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Google News sitemap: only stories from the last 48 hours, as Google requires. */
export async function GET() {
  const [news, groundReports] = await Promise.all([getAllNews(), getAllGroundReports()]);
  const now = Date.now();
  const urls = [
    ...news.map((a) => ({ path: `/news/${encodeURIComponent(a.slug)}`, title: a.headline, publishedAt: a.publishedAt })),
    ...groundReports.map((r) => ({ path: `/ground-report/${encodeURIComponent(r.slug)}`, title: r.headline, publishedAt: r.publishedAt })),
  ]
    .filter(({ publishedAt }) => {
      const age = now - new Date(publishedAt).getTime();
      return age >= 0 && age <= TWO_DAYS_MS;
    })
    .map(
      ({ path, title, publishedAt }) => `  <url>
    <loc>${SITE.url}${path}</loc>
    <news:news>
      <news:publication>
        <news:name>${escapeXml(SITE.name)}</news:name>
        <news:language>${textLang(title)}</news:language>
      </news:publication>
      <news:publication_date>${new Date(publishedAt).toISOString()}</news:publication_date>
      <news:title>${escapeXml(title)}</news:title>
    </news:news>
  </url>`
    );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls.join("\n")}
</urlset>
`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
