import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { MapPin, Clock } from "lucide-react";
import { getSpecialReportBySlug } from "@/lib/data/specialReports";
import { Container } from "@/components/ui/container";
import { ShareButtons } from "@/components/article/share-buttons";
import { MapEmbed } from "@/components/article/map-embed";
import { formatDate, formatViews, textLang } from "@/lib/utils";
import { JsonLd, breadcrumbSchema, pageMetadata, articleSchema } from "@/lib/seo";
import { SITE } from "@/lib/constants";

// Every page reads the language cookie, so it must render per request. Pre-listing
// slugs with generateStaticParams made these pages fail with a 500 in production.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const report = await getSpecialReportBySlug(slug);
  if (!report) return {};
  return pageMetadata({
    title: report.title,
    description: report.dek,
    path: `/special-report/${report.slug}`,
    keywords: ["special report", report.location],
    image: report.image,
    type: "article",
    publishedTime: report.publishedAt,
  });
}

export default async function SpecialReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const report = await getSpecialReportBySlug(slug);
  if (!report) notFound();

  return (
    <article className="dark bg-ink text-white">
      <JsonLd
        data={articleSchema({
          path: `/special-report/${report.slug}`,
          headline: report.title,
          description: report.dek,
          image: report.image,
          publishedAt: report.publishedAt,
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
        <Image src={report.image} alt={report.title} fill priority className="object-cover" sizes="100vw" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-black/30" />
        <Container className="relative flex h-full flex-col justify-end pb-10">
          <span className="mb-3 text-sm font-bold text-accent">
            Special Report &middot; Investigative
          </span>
          <h1 lang={textLang(report.title)} className="max-w-4xl headline story-title">
            {report.title}
          </h1>
          <p className="mt-3 max-w-2xl text-white/80">{report.dek}</p>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-white/70">
            <span className="flex items-center gap-1.5">
              <MapPin size={14} /> {report.location}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock size={14} /> {formatDate(report.publishedAt)}
            </span>
            <span>{formatViews(report.views)} views</span>
          </div>
        </Container>
      </div>

      <Container className="max-w-3xl py-10">
        <ShareButtons title={report.title} path={`/special-report/${report.slug}`} />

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

        <div className="space-y-10 font-serif text-lg leading-relaxed text-white/90">
          {report.chapters.map((c, i) => (
            <div key={i}>
              <h2 className="mb-3 font-sans text-xl font-bold text-white">{c.title}</h2>
              <p>{c.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-10">
          <h2 className="mb-3 text-sm font-bold text-accent">Reported From</h2>
          <MapEmbed query={report.location} />
        </div>
      </Container>
    </article>
  );
}
