import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { Flame } from "lucide-react";
import { Container } from "@/components/ui/container";
import { getTrendingNews } from "@/lib/data/news";
import { formatViews, textLang } from "@/lib/utils";
import { getLocale, getDictionary } from "@/lib/i18n";

export const metadata: Metadata = pageMetadata({
  title: "Trending News",
  description:
    "The most-read stories on The Top Interview right now.",
  path: "/trending",
});

export default async function TrendingPage() {
  const items = await getTrendingNews(16);
  const dict = getDictionary(await getLocale());

  return (
    <div className="py-8 sm:py-10">
      <Container className="max-w-3xl">
        <span className="mb-2 flex items-center gap-2 text-sm font-bold text-accent">
          <Flame size={14} /> {dict.home.trending.eyebrow}
        </span>
        <h1 className="headline page-title">{dict.home.trending.title}</h1>

        <ol className="mt-8 divide-y divide-border">
          {items.map((item, idx) => (
            <li key={item.slug}>
              <Link
                href={`/news/${item.slug}`}
                className="group flex items-center gap-4 py-5"
              >
                <span className="w-12 shrink-0 font-serif text-5xl leading-none text-accent">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <span className="text-sm font-bold text-accent">{item.category}</span>
                  <h2 lang={textLang(item.headline)} className="headline mt-0.5 text-xl sm:text-2xl">
                    <span className="link-line">{item.headline}</span>
                  </h2>
                </div>
                <span className="hidden shrink-0 text-sm font-semibold text-muted sm:block">
                  {formatViews(item.views)} {dict.listingPages.trending.views}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </Container>
    </div>
  );
}
