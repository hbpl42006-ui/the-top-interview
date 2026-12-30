import type { Metadata } from "next";
import Image from "@/components/ui/safe-image";
import { notFound } from "next/navigation";
import { Clock } from "lucide-react";
import { getInterviewBySlug, getRelatedInterviews } from "@/lib/data/interviews";
import { getStoryReporter } from "@/lib/data/reporters";
import { PREVIEW_METADATA, PreviewBanner, PreviewExpired, type StoryPageProps } from "@/components/article/preview";
import { Container } from "@/components/ui/container";
import { Badge } from "@/components/ui/badge";
import { Breadcrumb } from "@/components/article/breadcrumb";
import { ArticleBody } from "@/components/article/article-body";
import { ShareButtons } from "@/components/article/share-buttons";
import { VideoEmbed } from "@/components/article/video-embed";
import { CommentsSection } from "@/components/article/comments-section";
import { InterviewCard } from "@/components/cards/interview-card";
import { formatDateTime, formatViews, textLang } from "@/lib/utils";
import { JsonLd, breadcrumbSchema, videoObjectSchema, pageMetadata, articleSchema } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params, searchParams }: StoryPageProps): Promise<Metadata> {
  if ((await searchParams).preview) return PREVIEW_METADATA;
  const { slug } = await params;
  const interview = await getInterviewBySlug(slug);
  if (!interview) return {};
  return pageMetadata({
    title: interview.metaTitle ?? (interview.guest ? `${interview.guest}: ${interview.topic}` : interview.topic),
    description: interview.metaDescription ?? interview.excerpt,
    path: `/interview/${interview.slug}`,
    keywords: [interview.guest, "interview", interview.category, ...interview.tags],
    image: interview.ogImage ?? interview.thumbnail,
    type: "article",
    publishedTime: interview.publishedAt,
    authors: interview.reporterName ? [interview.reporterName] : undefined,
  });
}

export default async function InterviewPage({ params, searchParams }: StoryPageProps) {
  const { slug } = await params;
  const { preview } = await searchParams;
  const interview = await getInterviewBySlug(slug, preview);
  if (!interview) {
    if (preview) return <PreviewExpired />;
    notFound();
  }

  const [reporter, relatedFallback] = await Promise.all([
    getStoryReporter(interview.reporter),
    getRelatedInterviews(interview),
  ]);

  return (
    <article className="bg-surface py-6 sm:py-10">
      {preview && <PreviewBanner className="-mt-6 mb-6 sm:-mt-10" />}
      <div aria-hidden className="reading-progress" />
      <JsonLd
        data={articleSchema({
          path: `/interview/${interview.slug}`,
          headline: interview.guest ? `${interview.guest}: ${interview.topic}` : interview.topic,
          description: interview.excerpt,
          image: interview.thumbnail,
          publishedAt: interview.publishedAt,
          authorName: reporter?.name ?? interview.reporterName,
          authorSlug: reporter?.slug,
          section: "Interviews",
        })}
      />
      {interview.videoUrl && (
        <JsonLd
          data={videoObjectSchema({
            name: `${interview.guest}: ${interview.topic}`,
            description: interview.excerpt,
            thumbnailUrl: interview.thumbnail,
            uploadDate: interview.publishedAt,
            embedUrl: interview.videoUrl,
          })}
        />
      )}
      <JsonLd
        data={breadcrumbSchema([
          { label: "Home", href: "/" },
          { label: "Interviews", href: "/interviews" },
          { label: interview.guest, href: `/interview/${interview.slug}` },
        ])}
      />
      <Container className="max-w-5xl">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Interviews", href: "/interviews" }, { label: interview.guest }]} />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge variant="brand">The Top Interview</Badge>
          {interview.category && <Badge variant="outline">{interview.category}</Badge>}
        </div>

        <h1 lang={textLang(interview.topic)} className="headline story-title mt-5">{interview.topic}</h1>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-y border-border py-4">
          <div className="flex items-center gap-3">
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 border-brand">
              <Image src={interview.guestPhoto} alt={interview.guest} fill className="object-cover" sizes="48px" />
            </div>
            <div className="text-sm">
              <p className="font-bold">{interview.guest}</p>
              <p className="text-sm text-muted">{interview.guestDesignation}</p>
              <p className="mt-0.5 flex items-center gap-1 text-sm text-muted">
                <Clock size={11} /> {formatDateTime(interview.publishedAt)}{interview.duration && <> &middot; {interview.duration}</>}
              </p>
            </div>
          </div>
          <ShareButtons title={interview.topic} path={`/interview/${interview.slug}`} />
        </div>

        {interview.videoUrl && <VideoEmbed src={interview.videoUrl} title={interview.topic} />}

      </Container>

      <Container className="mt-8 max-w-3xl">
        <ArticleBody html={interview.bodyHtml} />

        <div className="mb-8 flex flex-wrap gap-2">
          {interview.tags.map((t) => (
            <span key={t} className="rounded-full border border-border px-3 py-1 text-sm text-muted">
              #{t}
            </span>
          ))}
        </div>

        <p className="mb-8 text-sm text-muted">
          {(reporter?.name ?? interview.reporterName) && <>Interviewed by {reporter?.name ?? interview.reporterName} &middot; </>}
          {formatViews(interview.views)} views
        </p>

        <div className="mb-10 border-t border-border pt-8">
          <h2 className="mb-5 headline text-2xl">More Interviews</h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 lg:-mx-28">
            {relatedFallback.map((i) => (
              <InterviewCard key={i.slug} interview={i} />
            ))}
          </div>
        </div>

        {!preview && <CommentsSection storyId={interview.id} />}
      </Container>
    </article>
  );
}
