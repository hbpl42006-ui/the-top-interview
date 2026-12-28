import type { Metadata } from "next";
import { Suspense } from "react";
import { JsonLd, pageMetadata, websiteSchema } from "@/lib/seo";
import { SITE } from "@/lib/constants";
import { HeroSection } from "@/components/home/hero-section";
import { LatestNewsSection } from "@/components/home/latest-news-section";
import { GroundReportsSection } from "@/components/home/ground-reports-section";
import { TopInterviewSection } from "@/components/home/top-interview-section";
import { VideosSection } from "@/components/home/videos-section";
import { PodcastSection } from "@/components/home/podcast-section";
import { LocationSection } from "@/components/home/location-section";
import { SpecialReportsSection } from "@/components/home/special-reports-section";
import { TrendingSection } from "@/components/home/trending-section";
import { PublicVoiceSection } from "@/components/home/public-voice-section";
import { NewsletterSection } from "@/components/home/newsletter-section";
import { FollowSection } from "@/components/home/follow-section";
import { AdSlot } from "@/components/ads/ad-slot";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = pageMetadata({
  title: "The Top Interview (TheTopInterview) | News, Interviews & Ground Reports",
  absoluteTitle: true,
  description:
    "The Top Interview (TheTopInterview) is a news channel from Kushinagar, Uttar Pradesh. Watch interviews, ground reports, videos and podcasts from across India.",
  path: "/",
});

export default function Home() {
  return (
    <>
      <JsonLd data={websiteSchema()} />
      <h1 className="sr-only">
        {SITE.name}: {SITE.tagline}
      </h1>
      <HeroSection />
      <Suspense fallback={null}>
        <LatestNewsSection />
      </Suspense>
      <Suspense fallback={null}>
        <GroundReportsSection />
      </Suspense>
      <Suspense fallback={null}>
        <TopInterviewSection />
      </Suspense>
      <Suspense fallback={null}>
        <VideosSection />
      </Suspense>
      <Suspense fallback={null}>
        <PodcastSection />
      </Suspense>
      <Suspense fallback={null}>
        <LocationSection />
      </Suspense>
      <Container className="pb-12 sm:pb-16">
        <AdSlot size="leaderboard" />
      </Container>
      <Suspense fallback={null}>
        <SpecialReportsSection />
      </Suspense>
      <Suspense fallback={null}>
        <TrendingSection />
      </Suspense>
      <PublicVoiceSection />
      <NewsletterSection />
      <FollowSection />
    </>
  );
}
