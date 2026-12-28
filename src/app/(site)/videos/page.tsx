import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Container } from "@/components/ui/container";
import { VideoFilterGrid } from "@/components/video/video-filter-grid";
import { getAllVideos } from "@/lib/data/videos";
import { getLocale, getDictionary } from "@/lib/i18n";

export const metadata: Metadata = pageMetadata({
  title: "Videos",
  description:
    "Watch ground reports, interviews, news and special reports in video from The Top Interview.",
  path: "/videos",
});

export default async function VideosPage() {
  const videos = await getAllVideos();
  const dict = getDictionary(await getLocale());
  const d = dict.listingPages.videos;

  return (
    <div className="py-8 sm:py-10">
      <Container>
        <h1 className="headline page-title">{d.heading}</h1>
        <p className="mt-2 max-w-2xl text-muted">{d.intro}</p>
        <VideoFilterGrid videos={videos} />
      </Container>
    </div>
  );
}
