import type { Metadata } from "next";
import { ReplyForm } from "@/components/public-voice/reply-form";
import { Container } from "@/components/ui/container";
import { getDictionary, getLocale } from "@/lib/i18n";

/** Reached only through the private link the newsroom sends. */
export const metadata: Metadata = { title: "Answer the newsroom", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function ReplyPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const d = getDictionary(await getLocale()).publicVoiceReply;
  return (
    <Container className="max-w-2xl py-10 sm:py-14">
      <h1 className="headline page-title">{d.heading}</h1>
      <p className="mt-3 text-lg text-muted">{t ? d.body : d.noLink}</p>
      {t && <div className="mt-8 rounded-md border border-border bg-surface p-5 sm:p-8"><ReplyForm token={t} /></div>}
    </Container>
  );
}
