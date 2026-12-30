import type { ReactNode } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import { PhotoCaption } from "@/components/article/photo-caption";
import Image from "@/components/ui/safe-image";
import { Container } from "@/components/ui/container";
import { getHero } from "@/lib/data/hero";
import { getStoryReporter } from "@/lib/data/reporters";
import { categoryName, placeName } from "@/lib/areas";
import { SITE } from "@/lib/constants";
import type { NewsArticle } from "@/lib/types";
import { cn, storyTime, textLang } from "@/lib/utils";
import { getLocale, getDictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/types";

export async function HeroSection() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const { lead, small, groundReport, interview, podcast } = await getHero();
  if (!lead) return null;
  const reporterName = (await getStoryReporter(lead.reporter))?.name ?? lead.reporterName;
  const alone = small.length === 0;
  const cards = [
    groundReport && { href: `/ground-report/${groundReport.slug}`, label: dict.common.groundReportTag, title: groundReport.headline, image: groundReport.image, date: groundReport.publishedAt },
    interview && { href: `/interview/${interview.slug}`, label: dict.home.hero.interview, title: interview.topic, image: interview.thumbnail, date: interview.publishedAt },
    podcast && { href: `/video/${podcast.slug}`, label: podcast.category === "interview" ? dict.home.hero.interview : dict.home.hero.podcast, title: podcast.title, image: podcast.thumbnail, date: podcast.publishedAt },
  ].filter((card) => card !== undefined);

  return (
    <section className="bg-surface pb-7 lg:pb-12 lg:pt-8">
      <Container>
        <div className={cn(!alone && "lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]")}>
          <div className={cn(!alone && "lg:border-r lg:border-border lg:pr-10")}>
            {/* The headline below is the link for keyboards and screen readers. */}
            <Link href={`/news/${lead.slug}`} prefetch={false} tabIndex={-1} aria-hidden className="block">
              <div className={cn("relative -mx-4 aspect-[2/1] overflow-hidden bg-surface-muted sm:mx-0 lg:rounded-sm", alone ? "lg:aspect-[2.4/1]" : "lg:aspect-[16/9]")}>
                <Image
                  src={lead.image}
                  alt={lead.imageAlt || lead.headline}
                  fill
                  preload
                  fetchPriority="high"
                  quality={60}
                  cardText={placeName(lead.location, locale) || SITE.name}
                  className="object-cover"
                  sizes={`(max-width: 1024px) 100vw, ${alone ? 1216 : 770}px`}
                />
              </div>
            </Link>
            <PhotoCaption photo={lead} dict={dict} className="mt-1 truncate" short />
            <Link href={`/news/${lead.slug}`} prefetch={false} className="group block">
              <Kicker story={lead} locale={locale} className="mt-2.5 lg:mt-4 lg:text-base">{categoryName(lead.category, locale)}</Kicker>
              <h2 lang={textLang(lead.headline)} className="headline mt-0.5 line-clamp-3 text-2xl lg:mt-1.5 lg:text-[2.625rem] lg:[&:lang(hi)]:text-[2.5rem]">
                {lead.headline}
              </h2>
              <p className="mt-0.5 truncate text-muted lg:mt-2 lg:line-clamp-2 lg:whitespace-normal lg:text-lg">{lead.subheadline || lead.excerpt}</p>
              <p className="text-sm leading-normal text-muted lg:mt-1.5 lg:text-[15px]">
                {reporterName && <span className="mr-2.5 font-semibold text-foreground">{reporterName}</span>}
                <Time iso={lead.publishedAt} locale={locale} />
              </p>
            </Link>
          </div>

          {!alone && (
            <ul className="mt-3 lg:mt-0 lg:flex lg:flex-col lg:pl-10">
              {small.map((story, i) => (
                <li key={story.slug} className={cn("border-t border-border lg:flex-1", i === 0 && "lg:border-t-0")}>
                  <Link href={`/news/${story.slug}`} prefetch={false} className={cn("group flex justify-between gap-4 pb-3 pt-2.5 lg:py-5", i === 0 && "lg:pt-0")}>
                    <div className="min-w-0 flex-1">
                      <Kicker story={story} locale={locale}><Time iso={story.publishedAt} locale={locale} className="ml-auto text-sm lg:hidden" /></Kicker>
                      <h3 lang={textLang(story.headline)} className="headline mt-px line-clamp-3 text-[1.1875rem] lg:mt-1 lg:line-clamp-4 lg:text-[1.25rem] xl:text-[1.375rem]">
                        <span className="link-line">{story.headline}</span>
                      </h3>
                      <Time iso={story.publishedAt} locale={locale} className="mt-1.5 hidden text-sm text-muted lg:block" />
                    </div>
                    {/* Hidden photos are not downloaded: lazy loading skips them on a phone. */}
                    <span className="relative hidden h-20 w-20 shrink-0 xl:h-[6.5rem] xl:w-[6.5rem] overflow-hidden rounded-sm bg-surface-muted lg:block">
                      <Image src={story.image} alt="" fill className="object-cover" sizes="104px" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cards.length > 0 && (
          <div className={cn("grid gap-3 border-t border-border pt-4 lg:mt-9 lg:gap-6 lg:pt-8", alone && "mt-4", cards.length > 1 && "lg:grid-cols-2")}>
            {cards.map((card) => (
              <Link key={card.href} href={card.href} prefetch={false} className="group flex gap-3.5 overflow-hidden rounded-sm border border-border bg-background lg:gap-5">
                <span className="relative min-h-[6.5rem] w-[7.75rem] shrink-0 overflow-hidden bg-surface-muted lg:min-h-[9.4rem] lg:w-60">
                  <Image src={card.image} alt="" fill className="object-cover" sizes="(max-width: 1024px) 160px, 270px" />
                  <span className="slant absolute bottom-1.5 left-1.5 flex h-7 w-10 items-center justify-center bg-brand text-white"><Play size={14} className="fill-white" /></span>
                </span>
                <div className="min-w-0 py-2.5 pr-3 lg:py-4">
                  <p className="text-[15px] font-semibold leading-snug text-accent">{card.label}</p>
                  <h3 lang={textLang(card.title)} className="headline mt-px line-clamp-3 text-[1.0625rem] lg:mt-1 lg:text-[1.375rem]"><span className="link-line">{card.title}</span></h3>
                  {card.date && <Time iso={card.date} locale={locale} className="mt-0.5 block text-sm text-muted" />}
                </div>
              </Link>
            ))}
          </div>
        )}
      </Container>
    </section>
  );
}

function Kicker({ story, locale, className, children }: { story: NewsArticle; locale: Locale; className?: string; children?: ReactNode }) {
  return (
    <p className={cn("flex items-baseline gap-2.5 text-[15px] leading-snug text-muted", className)}>
      {story.location && <span className="truncate font-semibold text-accent">{placeName(story.location, locale)}</span>}
      {typeof children === "string" ? <span className="shrink-0">{children}</span> : children}
    </p>
  );
}

function Time({ iso, locale, className }: { iso: string; locale: Locale; className?: string }) {
  return <time dateTime={iso} className={cn("shrink-0", className)}>{storyTime(iso, locale)}</time>;
}
