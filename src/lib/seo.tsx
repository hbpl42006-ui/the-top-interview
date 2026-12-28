import type { Metadata } from "next";
import { SITE, SOCIAL_LINKS } from "@/lib/constants";

export const DEFAULT_OG_IMAGE = { url: "/og-image.png", width: 1200, height: 630, alt: SITE.name };

const ORGANIZATION_ID = `${SITE.url}/#organization`;
const WEBSITE_ID = `${SITE.url}/#website`;

function absoluteUrl(url: string) {
  return new URL(url, SITE.url).toString();
}

/** Google shows roughly 160 characters, so cut long text at a word boundary. */
function metaDescription(text: string) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= 160) return clean;
  return `${clean.slice(0, 157).replace(/\s+\S*$/, "")}...`;
}

export function pageMetadata({
  title,
  absoluteTitle = false,
  description,
  path,
  keywords,
  image,
  type = "website",
  publishedTime,
  modifiedTime,
  authors,
}: {
  title: string;
  /** Use the title as is, without the "| The Top Interview" suffix. */
  absoluteTitle?: boolean;
  description: string;
  path: string;
  keywords?: string[];
  image?: string;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
}): Metadata {
  const summary = metaDescription(description);
  const images = [image ?? DEFAULT_OG_IMAGE];
  const shared = { title, description: summary, url: path, siteName: SITE.name, locale: "en_IN", images };
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description: summary,
    ...(keywords ? { keywords: keywords.filter(Boolean) } : {}),
    alternates: { canonical: path },
    openGraph: type === "article" ? { ...shared, type, publishedTime, modifiedTime, authors } : { ...shared, type },
    twitter: { card: "summary_large_image", site: "@thetopinterview", title, description: summary, images },
  };
}

/** Who publishes the site. Rendered on every page. */
export function organizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "NewsMediaOrganization",
    "@id": ORGANIZATION_ID,
    name: SITE.name,
    alternateName: SITE.alternateNames,
    url: `${SITE.url}/`,
    logo: { "@type": "ImageObject", url: `${SITE.url}/android-chrome-512x512.png`, width: 512, height: 512 },
    slogan: SITE.tagline,
    description: SITE.mission,
    address: {
      "@type": "PostalAddress",
      streetAddress: "New Tehsil Gate, Near TVS Agency, Tamkuhi Raj",
      addressLocality: "Kushinagar",
      addressRegion: "Uttar Pradesh",
      addressCountry: "IN",
    },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "editorial",
      email: SITE.email,
      telephone: SITE.phone,
      availableLanguage: ["en", "hi"],
    },
    publishingPrinciples: `${SITE.url}/editorial-policy`,
    correctionsPolicy: `${SITE.url}/corrections-policy`,
    verificationFactCheckingPolicy: `${SITE.url}/fact-check-policy`,
    sameAs: SOCIAL_LINKS.filter((s) => ["youtube", "instagram", "facebook", "twitter"].includes(s.icon)).map((s) =>
      s.href.replace(/\?stkn=.*$/, "")
    ),
  };
}

/** Tells Google the site name and its other spellings. Google reads this on the homepage only. */
export function websiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: SITE.name,
    alternateName: SITE.alternateNames,
    url: `${SITE.url}/`,
    inLanguage: ["en", "hi"],
    publisher: { "@id": ORGANIZATION_ID },
  };
}

export function articleSchema({
  path,
  headline,
  description,
  image,
  publishedAt,
  updatedAt,
  authorName,
  authorSlug,
  section,
}: {
  path: string;
  headline: string;
  description: string;
  image: string;
  publishedAt: string;
  updatedAt?: string;
  authorName?: string;
  authorSlug?: string;
  section?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline,
    description,
    image: [absoluteUrl(image)],
    datePublished: publishedAt,
    dateModified: updatedAt ?? publishedAt,
    ...(section ? { articleSection: section } : {}),
    // Stories without a named reporter are credited to the newsroom.
    author: authorName
      ? { "@type": "Person", name: authorName, ...(authorSlug ? { url: `${SITE.url}/reporter/${authorSlug}` } : {}) }
      : { "@type": "Organization", name: SITE.name, url: `${SITE.url}/` },
    publisher: {
      "@type": "NewsMediaOrganization",
      "@id": ORGANIZATION_ID,
      name: SITE.name,
      logo: { "@type": "ImageObject", url: `${SITE.url}/android-chrome-512x512.png` },
    },
    mainEntityOfPage: `${SITE.url}${path}`,
  };
}

export function podcastEpisodeSchema(episode: {
  slug: string;
  title: string;
  description: string;
  cover: string;
  publishedAt: string;
  episodeNumber: number;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "PodcastEpisode",
    name: episode.title,
    description: episode.description,
    image: absoluteUrl(episode.cover),
    datePublished: episode.publishedAt,
    episodeNumber: episode.episodeNumber,
    url: `${SITE.url}/podcast/${episode.slug}`,
    partOfSeries: { "@type": "PodcastSeries", name: SITE.podcastBrand, url: `${SITE.url}/podcasts` },
  };
}

export function breadcrumbSchema(items: { label: string; href: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.label,
      item: `${SITE.url}${item.href}`,
    })),
  };
}

export function videoObjectSchema({
  name,
  description,
  thumbnailUrl,
  uploadDate,
  embedUrl,
}: {
  name: string;
  description: string;
  thumbnailUrl: string;
  uploadDate: string;
  embedUrl: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name,
    description,
    thumbnailUrl: [absoluteUrl(thumbnailUrl)],
    uploadDate,
    embedUrl,
  };
}

export function JsonLd({ data }: { data: object }) {
  // Escape "<" so story text can never close the script tag.
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
  );
}
