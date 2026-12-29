import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import {
  Megaphone,
  Camera,
  MessageSquareWarning,
  ShieldCheck,
} from "lucide-react";

import { Container } from "@/components/ui/container";
import { PublicVoiceForm } from "@/components/public-voice/public-voice-form";
import { NewsCard } from "@/components/cards/news-card";
import { getNewsFromReaders } from "@/lib/data/news";
import { getLocale, getDictionary } from "@/lib/i18n";

export const metadata: Metadata = pageMetadata({
  title: "Public Voice: Send Us News",
  description:
    "Share a news tip, local issue, photo or video with the editorial team at The Top Interview.",
  path: "/public-voice",
});

export default async function PublicVoicePage() {
  const dict = getDictionary(await getLocale());
  const d = dict.publicVoicePage;
  const stories = await getNewsFromReaders();

  return (
    <div className="py-8 sm:py-10">
      <Container className="max-w-3xl">
        <div className="mb-8 text-center">
          <Megaphone
            size={36}
            className="mx-auto text-brand"
          />

          <span className="mt-3 block text-sm font-bold text-accent">
            {d.eyebrow}
          </span>

          <h1 className="mt-1 headline page-title">
            {d.heading}
          </h1>

          <p className="mx-auto mt-2 max-w-xl text-muted">
            {d.body}
          </p>
        </div>

        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <InfoCard
            icon={MessageSquareWarning}
            title={d.cardTipsTitle}
            body={d.cardTipsBody}
          />

          <InfoCard
            icon={Camera}
            title={d.cardMediaTitle}
            body={d.cardMediaBody}
          />

          <InfoCard
            icon={ShieldCheck}
            title={d.cardReviewTitle}
            body={d.cardReviewBody}
          />
        </div>

        <div className="rounded-lg border border-border bg-surface p-6 sm:p-8">
          <PublicVoiceForm />
        </div>
      </Container>

      {stories.length > 0 && (
        <Container className="mt-14 max-w-5xl">
          <h2 className="headline text-3xl sm:text-4xl">{d.storiesHeading}</h2>
          <p className="mt-2 text-muted">{d.storiesBody}</p>
          <div className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {stories.map((story) => <NewsCard key={story.id} article={story} />)}
          </div>
        </Container>
      )}
    </div>
  );
}

function InfoCard({
  icon: Icon,
  title,
  body,
}: {
  icon: React.ComponentType<{ size?: number }>;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-lg border border-border p-4 text-center">
      <span className="flex justify-center"><Icon size={22} /></span>

      <p className="mt-2 text-sm font-bold">
        {title}
      </p>

      <p className="mt-1 text-sm text-muted">
        {body}
      </p>
    </div>
  );
}
