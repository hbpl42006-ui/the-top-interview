import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/ui/container";
import { PodcastCard } from "@/components/cards/podcast-card";
import { getFeaturedEpisodes, getLatestEpisodes, getPopularEpisodes } from "@/lib/data/podcasts";
import { SITE } from "@/lib/constants";
import { textLang } from "@/lib/utils";
import { getLocale, getDictionary } from "@/lib/i18n";

export async function PodcastSection() {
  const dict = getDictionary(await getLocale());
  const [latest, popular, featured] = await Promise.all([
    getLatestEpisodes(3),
    getPopularEpisodes(4),
    getFeaturedEpisodes(),
  ]);
  if (latest.length === 0) return null;

  return (
    <section className="dark bg-ink py-14 text-foreground sm:py-20">
      <Container>
        <div className="mb-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <h2 className="headline max-w-[14ch] text-4xl sm:text-6xl">{SITE.podcastBrand}</h2>
          <Link href="/podcasts" className="group flex items-center gap-1.5 py-1 font-semibold">
            <span className="link-line">{dict.common.allEpisodes}</span>
            <ArrowRight size={16} className="text-accent transition-transform group-hover:translate-x-1" />
          </Link>
        </div>

        <h3 className="mb-5 border-t border-border pt-4 text-lg font-bold">{dict.home.podcastSection.latestEpisodes}</h3>
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 sm:mx-0 sm:grid sm:overflow-visible sm:px-0 sm:grid-cols-3 sm:gap-x-6 sm:gap-y-10">
          {latest.map((e) => (
            <div key={e.slug} className="w-[78%] shrink-0 snap-start sm:w-auto">
              <PodcastCard episode={e} large />
            </div>
          ))}
        </div>

        <div className="mt-14 grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <h3 className="border-t border-border pb-2 pt-4 text-lg font-bold">{dict.home.podcastSection.popularEpisodes}</h3>
            <ul className="divide-y divide-border">
              {popular.map((e) => (
                <li key={e.slug}>
                  <Link href={`/podcast/${e.slug}`} prefetch={false} className="group flex items-center gap-4 py-4">
                    <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-sm bg-surface">
                      <Image src={e.cover} alt="" fill className="object-cover" sizes="64px" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span lang={textLang(e.title)} className="headline line-clamp-2 text-xl">
                        <span className="link-line">{e.title}</span>
                      </span>
                      <span className="mt-0.5 block text-sm text-muted">{e.guest}</span>
                    </span>
                    <span className="shrink-0 text-[15px] tabular-nums text-muted">{e.duration}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          {featured.length > 0 && (
            <div className="lg:col-span-4">
              <h3 className="border-t border-border pb-2 pt-4 text-lg font-bold">{dict.home.podcastSection.featuredGuests}</h3>
              <ul className="divide-y divide-border">
                {featured.map((e) => (
                  <li key={e.slug}>
                    <Link href={`/podcast/${e.slug}`} prefetch={false} className="group flex items-baseline justify-between gap-4 py-4 text-lg font-semibold">
                      <span className="link-line">{e.guest}</span>
                      <span className="shrink-0 text-[15px] font-normal text-muted">
                        {dict.home.podcastSection.episodeAbbrev} {e.episodeNumber}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}
