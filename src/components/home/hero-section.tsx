import Image from "@/components/ui/safe-image";
import Link from "next/link";
import { Container } from "@/components/ui/container";
import { NewsCard } from "@/components/cards/news-card";
import { getHeroNews } from "@/lib/data/news";
import { getStoryReporter } from "@/lib/data/reporters";
import { cn, formatDateTime, textLang } from "@/lib/utils";
import { getLocale, getDictionary } from "@/lib/i18n";

export async function HeroSection() {
  const dict = getDictionary(await getLocale());
  const [lead, ...secondary] = await getHeroNews();
  if (!lead) return null;
  const reporterName = (await getStoryReporter(lead.reporter))?.name ?? lead.reporterName;

  return (
    <section className="bg-surface pb-10 pt-7 sm:pb-14 sm:pt-10">
      <Container>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-0">
          <Link
            href={`/news/${lead.slug}`}
            prefetch={false}
            className={cn("group animate-rise block", secondary.length > 0 ? "lg:col-span-8 lg:border-r lg:border-border lg:pr-10" : "lg:col-span-12")}
          >
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-base">
              <span className="slant bg-brand px-4 py-0.5 font-semibold text-white">{lead.category}</span>
              {lead.location && <span className="text-muted">{lead.location}</span>}
            </p>
            <h2 lang={textLang(lead.headline)} className="headline story-title mt-4">
              {lead.headline}
            </h2>
            <div className="relative -mx-4 mt-6 aspect-[3/2] overflow-hidden bg-surface-muted sm:mx-0 sm:aspect-[16/9] sm:rounded-sm">
              <Image
                src={lead.image}
                alt={lead.headline}
                fill
                preload
                className="object-cover transition-transform duration-1000 group-hover:scale-[1.02]"
                sizes={`(max-width: 1024px) 100vw, ${secondary.length > 0 ? 800 : 1216}px`}
              />
            </div>
            <div className="mt-5 grid gap-x-10 gap-y-3 sm:grid-cols-[1fr_auto]">
              <p className="max-w-[58ch] text-lg leading-relaxed text-muted">{lead.subheadline || lead.excerpt}</p>
              <p className="text-[15px] leading-relaxed text-muted sm:text-right">
                {reporterName && <span className="mr-3 font-semibold text-foreground sm:mr-0 sm:block">{reporterName}</span>}
                {formatDateTime(lead.publishedAt)}
              </p>
            </div>
          </Link>

          {secondary.length > 0 && (
            <div className="animate-rise [animation-delay:120ms] lg:col-span-4 lg:pl-10">
              <h2 className="border-b border-charcoal pb-3 text-lg font-bold">{dict.common.moreTopStories}</h2>
              <div className="divide-y divide-border">
                {secondary.map((article, i) => (
                  <div key={article.slug} className="py-6 last:pb-0">
                    <NewsCard article={article} variant={i === 0 ? "default" : "compact"} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}
