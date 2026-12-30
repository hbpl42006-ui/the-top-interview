import type { Metadata } from "next";
import Image from "@/components/ui/safe-image";
import { notFound } from "next/navigation";
import { MapPin, Clock } from "lucide-react";
import { getSpecialReportBySlug } from "@/lib/data/specialReports";
import { PREVIEW_METADATA, PreviewBanner, PreviewExpired, type StoryPageProps } from "@/components/article/preview";
import { PhotoCaption } from "@/components/article/photo-caption";
import { getDictionary, getLocale } from "@/lib/i18n";
import { Container } from "@/components/ui/container";
import { ArticleBody } from "@/components/article/article-body";
import { ShareButtons } from "@/components/article/share-buttons";
import { MapEmbed } from "@/components/article/map-embed";
import { formatDate, textLang } from "@/lib/utils";
import { JsonLd, breadcrumbSchema, pageMetadata, articleSchema } from "@/lib/seo";

// Every page reads the language cookie, so it must render per request. Pre-listing
// slugs with generateStaticParams made these pages fail with a 500 in production.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params, searchParams }: StoryPageProps): Promise<Metadata> {
  if ((await searchParams).preview) return PREVIEW_METADATA;
  const { slug } = await params;
  const report = await getSpecialReportBySlug(slug);
  if (!report) return {};
  return pageMetadata({
    title: report.metaTitle ?? report.title,
    description: report.metaDescription ?? report.dek,
    path: `/special-report/${report.slug}`,
    keywords: ["special report", report.location],
    image: report.ogImage ?? report.image,
    type: "article",
    publishedTime: report.publishedAt,
  });
}

export default async function SpecialReportPage({ params, searchParams }: StoryPageProps) {
  const { slug } = await params;
  const { preview } = await searchParams;
  const report = await getSpecialReportBySlug(slug, preview);
  if (!report) {
    if (preview) return <PreviewExpired />;
    notFound();
  }

  return (
    <article className="dark bg-ink text-white">
      {preview && <PreviewBanner />}
      <JsonLd
        data={articleSchema({
          path: `/special-report/${report.slug}`,
          headline: report.title,
          description: report.dek,
          image: report.image,
          publishedAt: report.publishedAt,
          authorName: report.reporterName,
          authorSlug: report.reporter,
          section: "Special Reports",
        })}
      />
      <JsonLd
        data={breadcrumbSchema([
          { label: "Home", href: "/" },
          { label: "Special Reports", href: "/special-reports" },
          { label: report.title, href: `/special-report/${report.slug}` },
        ])}
      />
      <div className="relative h-[50vh] min-h-[360px] w-full overflow-hidden">
        <Image src={report.image} alt={report.imageAlt || report.title} fill preload dark className="object-cover" sizes="100vw" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-black/30" />
        <Container className="relative flex h-full flex-col justify-end pb-10">
          <span className="mb-3 text-sm font-bold text-accent">
            Special Report{report.seriesName && <> &middot; {report.seriesName}</>}
          </span>
          <h1 lang={textLang(report.title)} className="max-w-4xl headline story-title">
            {report.title}
          </h1>
          <p className="mt-3 max-w-2xl text-white/80">{report.dek}</p>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-white/70">
            {report.reporterName && <span>{report.reporterName}</span>}
            {report.location && (
              <span className="flex items-center gap-1.5">
                <MapPin size={14} /> {report.location}
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <Clock size={14} /> {formatDate(report.publishedAt)}
            </span>
          </div>
        </Container>
      </div>

      <Container className="max-w-3xl py-10">
        <PhotoCaption photo={report} dict={getDictionary(await getLocale())} className="mb-6" />
        <ShareButtons title={report.title} path={`/special-report/${report.slug}`} />

        {report.timeline.length > 0 && (
          <div className="my-10">
            <h2 className="mb-5 text-sm font-bold text-accent">Investigation Timeline</h2>
            <ol className="space-y-4 border-l-2 border-white/15 pl-5">
              {report.timeline.map((t, i) => (
                <li key={i} className="relative">
                  <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-brand" />
                  <p className="text-sm font-bold text-accent">{t.date}</p>
                  <p className="text-sm text-white/85">{t.event}</p>
                </li>
              ))}
            </ol>
          </div>
        )}

        <div className="mt-8"><ArticleBody html={report.bodyHtml} /></div>

        <div className="space-y-10 font-serif text-lg leading-relaxed text-white/90">
          {report.chapters.map((c, i) => (
            <div key={i}>
              <h2 className="mb-3 font-sans text-xl font-bold text-white">{c.title}</h2>
              <p className="whitespace-pre-line">{c.body}</p>
            </div>
          ))}
        </div>

        {report.location && (
          <div className="mt-10">
            <h2 className="mb-3 text-sm font-bold text-accent">Reported From</h2>
            <MapEmbed query={report.location} />
          </div>
        )}
      </Container>
    </article>
  );
}
