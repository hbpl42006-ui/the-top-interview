import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { VideoCard } from "@/components/cards/video-card";
import { getAllVideos } from "@/lib/data/videos";
import { getLocale, getDictionary } from "@/lib/i18n";

export async function VideosSection() {
  const dict = getDictionary(await getLocale());
  const videos = await getAllVideos(8);
  if (videos.length === 0) return null;

  return (
    <section className="py-12 sm:py-16">
      <Container>
        <SectionHeading title={dict.home.videos.title} href="/videos" />
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 sm:mx-0 sm:grid sm:overflow-visible sm:px-0 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-9 lg:grid-cols-4">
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
