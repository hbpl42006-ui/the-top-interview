import type { Metadata } from "next";
import Image from "@/components/ui/safe-image";
import { notFound } from "next/navigation";
import { MapPin, Clock, RefreshCcw } from "lucide-react";
import { getArticleBySlug, getRelatedArticles } from "@/lib/data/news";
import { getStoryReporter } from "@/lib/data/reporters";
import { PREVIEW_METADATA, PreviewBanner, PreviewExpired, type StoryPageProps } from "@/components/article/preview";
import { PhotoCaption } from "@/components/article/photo-caption";
import { getDictionary, getLocale } from "@/lib/i18n";
import { Container } from "@/components/ui/container";
import { Badge } from "@/components/ui/badge";
import { Breadcrumb } from "@/components/article/breadcrumb";
import { ArticleBody } from "@/components/article/article-body";
import { StoryFacts } from "@/components/article/story-facts";
import { FactCheckBadge } from "@/components/article/fact-check-badge";
import { ShareButtons } from "@/components/article/share-buttons";
import { AuthorBox } from "@/components/article/author-box";
import { RelatedStories } from "@/components/article/related-stories";
import { VideoEmbed } from "@/components/article/video-embed";
import { CommentsSection } from "@/components/article/comments-section";
import { formatDateTime, categorySlug, textLang } from "@/lib/utils";
import { AdSlot } from "@/components/ads/ad-slot";
import { JsonLd, articleSchema, breadcrumbSchema, pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params, searchParams }: StoryPageProps): Promise<Metadata> {
  if ((await searchParams).preview) return PREVIEW_METADATA;
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) return {};
  return pageMetadata({
    title: article.metaTitle ?? article.headline,
    description: article.metaDescription ?? (article.excerpt || article.subheadline),
    path: `/news/${article.slug}`,
    keywords: [article.category, article.location ?? "", ...article.tags],
    image: article.ogImage ?? article.image,
    type: "article",
    publishedTime: article.publishedAt,
    modifiedTime: article.updatedAt,
    authors: article.reporterName ? [article.reporterName] : undefined,
  });
}

export default async function NewsArticlePage({ params, searchParams }: StoryPageProps) {
  const { slug } = await params;
  const { preview } = await searchParams;
  const article = await getArticleBySlug(slug, preview);
  if (!article) {
    if (preview) return <PreviewExpired />;
    notFound();
  }

  const [reporter, related] = await Promise.all([
    getStoryReporter(article.reporter),
    getRelatedArticles(article),
  ]);

  return (
    <article className="bg-surface py-6 sm:py-10">
      {preview && <PreviewBanner className="-mt-6 mb-6 sm:-mt-10" />}
      <div aria-hidden className="reading-progress" />
      <JsonLd data={articleSchema({
          path: `/news/${article.slug}`,
          headline: article.headline,
          description: article.excerpt,
          image: article.image,
          publishedAt: article.publishedAt,
          updatedAt: article.updatedAt,
          authorName: reporter?.name ?? article.reporterName,
          authorSlug: reporter?.slug,
          section: article.category,
        })} />
      <JsonLd
        data={breadcrumbSchema([
          { label: "Home", href: "/" },
          { label: article.category, href: `/category/${categorySlug(article.category)}` },
          { label: article.headline, href: `/news/${article.slug}` },
        ])}
      />
      <Container className="max-w-5xl">
        <Breadcrumb
          items={[
            { label: "Home", href: "/" },
            ...(article.category ? [{ label: article.category, href: `/category/${categorySlug(article.category)}` }] : []),
            { label: article.headline },
          ]}
        />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {article.category && <Badge variant="brand">{article.category}</Badge>}
          {article.contentLabel && article.contentLabel !== "News" && (
            <Badge variant="charcoal">{article.contentLabel}</Badge>
          )}
          {article.isBreaking && <Badge variant="live">Breaking</Badge>}
          {article.factCheck && <FactCheckBadge status={article.factCheck} />}
        </div>

        <h1 lang={textLang(article.headline)} className="headline story-title mt-5">{article.headline}</h1>
        <p className="mt-3 text-lg text-muted">{article.subheadline}</p>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-y border-border py-4">
          <div className="flex items-center gap-3">
            {reporter && (
              <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full">
                <Image src={reporter.photo} alt={reporter.name} fill className="object-cover" sizes="40px" />
              </div>
            )}
            <div className="text-sm">
              <p className="font-bold">{reporter?.name ?? article.reporterName}</p>
              {article.readerCredit && <p className="text-sm">Sent in by {article.readerCredit}</p>}
              <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted">
                <span className="flex items-center gap-1">
                  <Clock size={11} /> {formatDateTime(article.publishedAt)}
                </span>
                {article.updatedAt && (
                  <span className="flex items-center gap-1">
                    <RefreshCcw size={11} /> Updated {formatDateTime(article.updatedAt)}
                  </span>
                )}
                {article.location && (
                  <span className="flex items-center gap-1">
                    <MapPin size={11} /> {article.location}
                  </span>
                )}
              </p>
            </div>
          </div>
          <ShareButtons title={article.headline} path={`/news/${article.slug}`} />
        </div>

        <div className="relative mt-6 aspect-video w-full overflow-hidden rounded-sm bg-surface-muted">
          <Image src={article.image} alt={article.imageAlt || article.headline} fill preload unoptimized={article.image.includes("/api/submissions/media/")} className="object-cover" sizes="(max-width: 1024px) 100vw, 960px" />
        </div>
        <PhotoCaption photo={article} dict={getDictionary(await getLocale())} className="mt-2" />

      </Container>

      <Container className="max-w-3xl">
        <StoryFacts
          what={article.excerpt}
          where={[article.location, article.state].filter(Boolean).join(", ")}
          when={formatDateTime(article.publishedAt)}
          who={reporter?.name ?? article.reporterName}
          whyItMatters={article.keyPoints?.[0] ?? ""}
        />

        {article.videoUrl && <VideoEmbed src={article.videoUrl} title={article.headline} />}

        <ArticleBody html={article.bodyHtml} quote={article.quote} keyPoints={article.keyPoints} />

        <AdSlot size="banner" className="mb-8" />

        <div className="mb-8 flex flex-wrap gap-2">
          {article.tags.map((t) => (
            <span key={t} className="rounded-full border border-border px-3 py-1 text-sm text-muted">
              #{t}
            </span>
          ))}
        </div>

        <p className="mb-8 text-sm text-muted">{article.readMinutes} min read</p>

        {reporter && <div className="mb-10"><AuthorBox reporter={reporter} /></div>}

        <div className="mb-10">
          <RelatedStories articles={related} />
        </div>

        {!preview && <CommentsSection storyId={article.id} />}
      </Container>
    </article>
  );
}
