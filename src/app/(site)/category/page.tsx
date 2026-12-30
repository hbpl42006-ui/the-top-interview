import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { Container } from "@/components/ui/container";
import { getAllCategories } from "@/lib/data/categories";

export const metadata: Metadata = pageMetadata({
  title: "News Categories",
  description:
    "Browse politics, education, business, sports, local news and more on The Top Interview.",
  path: "/category",
});

export default async function CategoryIndexPage() {
  const categories = (await getAllCategories()).filter((c) => c.storyCount > 0);

  return (
    <div className="py-8 sm:py-10">
      <Container>
        <h1 className="headline page-title">Categories</h1>
        <p className="mt-2 max-w-2xl text-muted">Browse stories by topic.</p>
        {categories.length === 0 && <p className="mt-8 py-16 text-center text-lg font-semibold text-muted">No stories here yet. Please check back soon.</p>}
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <Link
              key={c.slug}
              href={`/category/${c.slug}`}
              className="flex items-center justify-between rounded-lg border border-border bg-surface p-5 transition hover:border-brand hover:shadow-md"
            >
              <span className="headline text-xl">{c.name}</span>
              <span className="text-sm font-semibold text-muted">{c.storyCount} {c.storyCount === 1 ? "story" : "stories"}</span>
            </Link>
          ))}
        </div>
      </Container>
    </div>
  );
}
