import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/ui/container";
import { VideoCard } from "@/components/cards/video-card";
import { getPodcastVideos } from "@/lib/data/videos";
import { SITE } from "@/lib/constants";
import { getHero } from "@/lib/data/hero";
import { getLocale, getDictionary } from "@/lib/i18n";

export async function PodcastSection() {
  const dict = getDictionary(await getLocale());
  const [{ shown }, podcasts] = await Promise.all([getHero(), getPodcastVideos(4)]);
  const videos = podcasts.filter((v) => !shown.has(`/video/${v.slug}`)).slice(0, 3);
  if (videos.length === 0) return null;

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

        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-x-6 sm:overflow-visible sm:px-0">
          {videos.map((v) => (
            <div key={v.slug} className="w-[78%] shrink-0 snap-start sm:w-auto">
              <VideoCard video={v} />
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
