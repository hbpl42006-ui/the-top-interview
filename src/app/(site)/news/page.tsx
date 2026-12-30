import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { Container } from "@/components/ui/container";
import { NewsCard } from "@/components/cards/news-card";
import { Pagination } from "@/components/ui/pagination";
import { getPaginatedNews } from "@/lib/data/news";
import { getAllCategories } from "@/lib/data/categories";
import { CATEGORIES } from "@/lib/constants";
import { categorySlug, cn } from "@/lib/utils";
import { getLocale, getDictionary } from "@/lib/i18n";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; page?: string }>;
}): Promise<Metadata> {
  const { category, page } = await searchParams;
  const currentPage = Math.max(1, Number(page) || 1);
  const known = CATEGORIES.find((c) => c === category);
  // Page 2 and later list different stories, so each is its own canonical page.
  // A category filter shows the same stories as that category's own page.
  const path = known ? `/category/${categorySlug(known)}` : currentPage > 1 ? `/news?page=${currentPage}` : "/news";
  return pageMetadata({
    title: currentPage > 1 ? `Latest News, Page ${currentPage}` : "Latest News",
    description: "Latest news from The Top Interview: local reporting, politics, education, business and public issues from Uttar Pradesh and across India.",
    path,
  });
}

export default async function NewsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; page?: string }>;
}) {
  const { category, page } = await searchParams;
  const currentPage = Math.max(1, Number(page) || 1);
  const [{ items, totalPages }, categories] = await Promise.all([getPaginatedNews({ page: currentPage, category }), getAllCategories()]);
  const used = new Set(categories.filter((c) => c.storyCount > 0).map((c) => c.name));
  const dict = getDictionary(await getLocale());
  const d = dict.listingPages.news;

  return (
    <div className="py-8 sm:py-10">
      <Container>
        <h1 className="headline page-title">{d.heading}</h1>
        <p className="mt-2 max-w-2xl text-muted">{d.intro}</p>

        <div className={cn("mt-6 flex flex-wrap gap-2 border-b border-border pb-6", used.size === 0 && "hidden")}>
          <Link
            href="/news"
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm font-bold transition",
              !category ? "border-brand bg-brand text-white" : "border-border text-muted hover:border-brand hover:text-brand"
            )}
          >
            {dict.common.allFilter}
          </Link>
          {CATEGORIES.filter((c) => c === category || used.has(c)).map((c) => (
            <Link
              key={c}
              href={{ pathname: "/news", query: { category: c } }}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm font-bold transition",
                category === c ? "border-brand bg-brand text-white" : "border-border text-muted hover:border-brand hover:text-brand"
              )}
            >
              {c}
            </Link>
          ))}
        </div>

        {items.length === 0 ? (
          <div className="py-16 text-center text-muted">
            <p className="text-lg font-semibold">{category ? d.noResults : dict.common.nothingYet}</p>
            {category && used.size > 0 && <p className="mt-1 text-sm">{d.noResultsHint}</p>}
          </div>
        ) : (
          <>
            <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((a) => (
                <NewsCard key={a.slug} article={a} />
              ))}
            </div>
            <Pagination page={currentPage} totalPages={totalPages} basePath="/news" query={{ category }} />
          </>
        )}
      </Container>
    </div>
  );
}
