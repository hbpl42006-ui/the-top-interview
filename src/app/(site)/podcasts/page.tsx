import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Container } from "@/components/ui/container";
import { VideoCard } from "@/components/cards/video-card";
import { getPodcastVideos } from "@/lib/data/videos";
import { SITE, SOCIAL_LINKS } from "@/lib/constants";
import { getLocale, getDictionary } from "@/lib/i18n";

const YOUTUBE_URL = SOCIAL_LINKS.find((s) => s.icon === "youtube")?.href;

export const metadata: Metadata = pageMetadata({
  title: "Podcasts",
  description:
    "The Top Interview Podcasts: long conversations, expert interviews and the stories behind our ground reports.",
  path: "/podcasts",
});

export default async function PodcastsPage() {
  const videos = await getPodcastVideos();
  const dict = getDictionary(await getLocale());

  return (
    <div className="dark min-h-[60vh] bg-ink py-10 text-foreground sm:py-14">
      <Container>
        <div className="mb-10 border-b border-border pb-8">
          <h1 className="headline page-title">{SITE.podcastBrand}</h1>
          <p className="mt-3 max-w-xl text-muted">{dict.listingPages.podcasts.intro}</p>
        </div>

        <h2 className="sr-only">{dict.common.allEpisodes}</h2>
        <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {videos.map((v) => (
            <VideoCard key={v.slug} video={v} />
          ))}
        </div>

        {YOUTUBE_URL && (
          <div className="mt-12 flex justify-center">
            <a
              href={YOUTUBE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-sm border border-border px-5 py-2.5 font-semibold transition hover:border-accent hover:text-accent"
            >
              See all on YouTube
            </a>
          </div>
        )}
      </Container>
    </div>
  );
}
