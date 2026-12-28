import Link from "next/link";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { getTrendingNews } from "@/lib/data/news";
import { formatViews, textLang } from "@/lib/utils";
import { getLocale, getDictionary } from "@/lib/i18n";

export async function TrendingSection() {
  const dict = getDictionary(await getLocale());
  const items = await getTrendingNews(5);
  if (items.length === 0) return null;

  return (
    <section className="py-12 sm:py-16">
      <Container>
        <SectionHeading title={dict.home.trending.title} href="/trending" />
        <ol className="divide-y divide-border lg:grid lg:grid-cols-5 lg:divide-x lg:divide-y-0">
          {items.map((item, idx) => (
            <li key={item.slug} className="lg:px-5 lg:first:pl-0 lg:last:pr-0">
              <Link href={`/news/${item.slug}`} prefetch={false} className="group flex gap-5 py-5 lg:flex-col lg:gap-3 lg:py-0">
                <span className="w-9 shrink-0 font-serif text-5xl leading-none tracking-tight text-accent lg:w-auto lg:text-7xl">
                  {idx + 1}
                </span>
                <span className="min-w-0">
                  <h3 lang={textLang(item.headline)} className="headline line-clamp-5 text-xl">
                    <span className="link-line">{item.headline}</span>
                  </h3>
                  <span className="mt-2 block text-sm text-muted">
                    {formatViews(item.views)} {dict.home.trending.views}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
