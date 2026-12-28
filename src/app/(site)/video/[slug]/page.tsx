import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getVideoBySlug, getRelatedVideos } from "@/lib/data/videos";
import { Container } from "@/components/ui/container";
import { Breadcrumb } from "@/components/article/breadcrumb";
import { ShareButtons } from "@/components/article/share-buttons";
import { VideoCard } from "@/components/cards/video-card";
import { Badge } from "@/components/ui/badge";
import { cn, formatDateTime, formatViews, textLang } from "@/lib/utils";
import { JsonLd, videoObjectSchema, pageMetadata } from "@/lib/seo";


const CATEGORY_LABEL: Record<string, string> = {
  "ground-report": "Ground Report",
  interview: "Interview",
  news: "News",
  podcast: "Podcast",
  "special-report": "Special Report",
};

// Every page reads the language cookie, so it must render per request. Pre-listing
// slugs with generateStaticParams made these pages fail with a 500 in production.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const video = await getVideoBySlug(slug);
  if (!video) return {};
  return pageMetadata({
    title: `${video.title} (Video)`,
    description: video.description || `Watch "${video.title}" on The Top Interview.`,
    path: `/video/${video.slug}`,
    keywords: ["video", CATEGORY_LABEL[video.category]],
    image: video.thumbnail,
    type: "article",
    publishedTime: video.publishedAt || undefined,
  });
}

export default async function VideoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const video = await getVideoBySlug(slug);
  if (!video) notFound();
  if (video.slug !== decodeURIComponent(slug)) permanentRedirect(`/video/${video.slug}`);

  const relatedFallback = await getRelatedVideos(video, 4);

  return (
    <div className="py-6 sm:py-10">
      {/* Google requires an upload date for video results. */}
      {video.publishedAt && (
        <JsonLd
          data={videoObjectSchema({
            name: video.title,
            description: video.description || video.title,
            thumbnailUrl: video.thumbnail,
            uploadDate: video.publishedAt,
            embedUrl: `https://www.youtube.com/embed/${video.youtubeId}`,
          })}
        />
      )}
      <Container className="max-w-4xl">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Videos", href: "/videos" }, { label: video.title }]} />

        <div
          className={cn(
            "relative my-4 overflow-hidden rounded-sm bg-surface-muted",
            video.isShort ? "mx-auto aspect-[9/16] w-full max-w-[22rem]" : "aspect-video w-full"
          )}
        >
          <iframe
            src={`https://www.youtube.com/embed/${video.youtubeId}`}
            title={video.title}
            className="absolute inset-0 h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{CATEGORY_LABEL[video.category]}</Badge>
        </div>
        <h1 lang={textLang(video.title)} className="mt-2 headline text-3xl sm:text-4xl">{video.title}</h1>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-y border-border py-4">
          <p className="text-sm text-muted">
            {[video.views > 0 && `${formatViews(video.views)} views`, video.publishedAt && formatDateTime(video.publishedAt)]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <ShareButtons title={video.title} path={`/video/${video.slug}`} />
        </div>

        {video.description && (
          <p lang={textLang(video.description)} className="mt-5 max-w-2xl leading-relaxed text-muted">
            {video.description}
          </p>
        )}

        <div className="mt-10">
          <h2 className="mb-5 headline text-2xl">More Videos</h2>
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
            {relatedFallback.map((v) => (
              <VideoCard key={v.slug} video={v} />
            ))}
          </div>
        </div>
      </Container>
    </div>
  );
}
