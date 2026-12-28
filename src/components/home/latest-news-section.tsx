import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { NewsCard } from "@/components/cards/news-card";
import { getHeroNews, getLatestNews } from "@/lib/data/news";
import { getLocale, getDictionary } from "@/lib/i18n";

export async function LatestNewsSection() {
  const dict = getDictionary(await getLocale());
  // Skip whatever the hero already shows so no story appears twice in a row.
  const [hero, latest] = await Promise.all([getHeroNews(), getLatestNews(11)]);
  const shown = new Set(hero.map((a) => a.slug));
  const [main, ...rest] = latest.filter((a) => !shown.has(a.slug)).slice(0, 7);
  if (!main) return null;

  return (
    <section className="py-12 sm:py-16">
      <Container>
        <SectionHeading title={dict.home.latestNews.title} href="/news" />
        <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <NewsCard article={main} variant="feature" />
          </div>
          <div className="grid content-start gap-x-10 sm:grid-cols-2 lg:col-span-7">
            {rest.map((a) => (
              <div key={a.slug} className="border-t border-border py-6 lg:[&:nth-child(-n+2)]:border-t-0 lg:[&:nth-child(-n+2)]:pt-0">
                <NewsCard article={a} variant="horizontal" />
              </div>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
