import type { Metadata } from "next";
import Image from "@/components/ui/safe-image";
import { notFound } from "next/navigation";
import { MapPin, Clock, Mic2 } from "lucide-react";
import { getGroundReportBySlug, getRelatedGroundReports } from "@/lib/data/groundReports";
import { getStoryReporter } from "@/lib/data/reporters";
import { PREVIEW_METADATA, PreviewBanner, PreviewExpired, type StoryPageProps } from "@/components/article/preview";
import { PhotoCaption } from "@/components/article/photo-caption";
import { getDictionary, getLocale } from "@/lib/i18n";
import { Container } from "@/components/ui/container";
import { Badge } from "@/components/ui/badge";
import { Breadcrumb } from "@/components/article/breadcrumb";
import { ArticleBody } from "@/components/article/article-body";
import { StoryFacts } from "@/components/article/story-facts";
import { ShareButtons } from "@/components/article/share-buttons";
import { AuthorBox } from "@/components/article/author-box";
import { VideoEmbed } from "@/components/article/video-embed";
import { MapEmbed } from "@/components/article/map-embed";
import { CommentsSection } from "@/components/article/comments-section";
import { GroundReportCard } from "@/components/cards/ground-report-card";
import { formatDateTime, textLang } from "@/lib/utils";
import { JsonLd, breadcrumbSchema, videoObjectSchema, pageMetadata, articleSchema } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params, searchParams }: StoryPageProps): Promise<Metadata> {
  if ((await searchParams).preview) return PREVIEW_METADATA;
  const { slug } = await params;
  const report = await getGroundReportBySlug(slug);
  if (!report) return {};
  return pageMetadata({
    title: report.metaTitle ?? report.headline,
    description: report.metaDescription ?? report.excerpt,
    path: `/ground-report/${report.slug}`,
    keywords: ["ground report", report.location, ...report.tags],
    image: report.ogImage ?? report.image,
    type: "article",
    publishedTime: report.publishedAt,
    authors: report.reporterName ? [report.reporterName] : undefined,
  });
}

export default async function GroundReportPage({ params, searchParams }: StoryPageProps) {
  const { slug } = await params;
  const { preview } = await searchParams;
  const report = await getGroundReportBySlug(slug, preview);
  if (!report) {
    if (preview) return <PreviewExpired />;
    notFound();
  }

  const [reporter, relatedFallback] = await Promise.all([
    getStoryReporter(report.reporter),
    getRelatedGroundReports(report),
  ]);

  return (
    <article className="bg-surface py-6 sm:py-10">
      {preview && <PreviewBanner className="-mt-6 mb-6 sm:-mt-10" />}
      <div aria-hidden className="reading-progress" />
      <JsonLd
        data={articleSchema({
          path: `/ground-report/${report.slug}`,
          headline: report.headline,
          description: report.excerpt,
          image: report.image,
          publishedAt: report.publishedAt,
          authorName: reporter?.name ?? report.reporterName,
          authorSlug: reporter?.slug,
          section: "Ground Reports",
        })}
      />
      {report.videoUrl && (
        <JsonLd
          data={videoObjectSchema({
            name: report.headline,
            description: report.excerpt,
            thumbnailUrl: report.image,
            uploadDate: report.publishedAt,
            embedUrl: report.videoUrl,
          })}
        />
      )}
      <JsonLd
        data={breadcrumbSchema([
          { label: "Home", href: "/" },
          { label: "Ground Reports", href: "/ground-reports" },
          { label: report.headline, href: `/ground-report/${report.slug}` },
        ])}
      />
      <Container className="max-w-5xl">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Ground Reports", href: "/ground-reports" }, { label: report.headline }]} />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge variant="brand">Ground Report</Badge>
          {report.state && <Badge variant="outline">{report.state}</Badge>}
        </div>

        <h1 lang={textLang(report.headline)} className="headline story-title mt-5">{report.headline}</h1>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-y border-border py-4">
          <div className="flex items-center gap-3">
            {reporter && (
              <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full">
                <Image src={reporter.photo} alt={reporter.name} fill className="object-cover" sizes="40px" />
              </div>
            )}
            <div className="text-sm">
              <p className="flex items-center gap-1.5 font-bold">
                <Mic2 size={13} className="text-brand" /> {reporter?.name ?? report.reporterName}
              </p>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted">
                <span className="flex items-center gap-1">
                  <Clock size={11} /> {formatDateTime(report.publishedAt)}
                </span>
                {report.location && (
                  <span className="flex items-center gap-1">
                    <MapPin size={11} /> {report.location}
                  </span>
                )}
              </p>
            </div>
          </div>
          <ShareButtons title={report.headline} path={`/ground-report/${report.slug}`} />
        </div>

        {report.videoUrl ? (
          <VideoEmbed src={report.videoUrl} title={report.headline} />
        ) : (
          <div className="my-6">
          <div className="relative aspect-video w-full overflow-hidden rounded-sm bg-surface-muted">
            <Image src={report.image} alt={report.imageAlt || report.headline} fill preload className="object-cover" sizes="(max-width: 1024px) 100vw, 960px" />
          </div>
          <PhotoCaption photo={report} dict={getDictionary(await getLocale())} className="mt-2" />
          </div>
        )}

      </Container>

      <Container className="max-w-3xl">
        <StoryFacts
          what={report.excerpt}
          where={[report.location, report.state].filter(Boolean).join(", ")}
          when={formatDateTime(report.publishedAt)}
          who={reporter?.name ?? report.reporterName}
          whyItMatters="This ground report brings first-hand, on-location testimony from the community directly affected."
        />

        <ArticleBody html={report.bodyHtml} />

        {report.mapQuery && (
          <>
            <p className="mb-2 text-sm font-bold text-accent">Location</p>
            <MapEmbed query={report.mapQuery} />
          </>
        )}

        <div className="mb-8 flex flex-wrap gap-2">
          {report.tags.map((t) => (
            <span key={t} className="rounded-full border border-border px-3 py-1 text-sm text-muted">
              #{t}
            </span>
          ))}
        </div>

        {reporter && <div className="mb-10"><AuthorBox reporter={reporter} /></div>}

        {relatedFallback.length > 0 && (
          <div className="mb-10 border-t border-border pt-8">
            <h2 className="mb-5 headline text-2xl">More Ground Reports</h2>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 lg:-mx-28">
              {relatedFallback.map((r) => (
                <GroundReportCard key={r.slug} report={r} />
              ))}
            </div>
          </div>
        )}

        {!preview && <CommentsSection storyId={report.id} />}
      </Container>
    </article>
  );
}
