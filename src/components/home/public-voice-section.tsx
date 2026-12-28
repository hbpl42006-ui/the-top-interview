import Link from "next/link";
import { ArrowRight, Camera, MessageSquareWarning } from "lucide-react";
import { Container } from "@/components/ui/container";
import { getLocale, getDictionary } from "@/lib/i18n";

export async function PublicVoiceSection() {
  const dict = getDictionary(await getLocale());
  const d = dict.home.publicVoiceSection;
  return (
    <section className="bg-marigold text-ink">
      <Container className="grid items-end gap-x-10 gap-y-8 py-14 sm:py-20 lg:grid-cols-12">
        <h2 className="headline text-5xl sm:text-6xl lg:col-span-7 lg:text-[5.25rem] lg:leading-[1.02] lg:[&:lang(hi)]:leading-[1.35]">
          {d.heading}
        </h2>
        <div className="lg:col-span-5">
          <p className="text-lg leading-relaxed">{d.body}</p>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-base font-semibold">
            <span className="flex items-center gap-2">
              <MessageSquareWarning size={18} /> {d.newsTips}
            </span>
            <span className="flex items-center gap-2">
              <Camera size={18} /> {d.photosVideos}
            </span>
          </div>
          <Link
            href="/public-voice"
            className="group mt-7 inline-flex h-14 items-center gap-3 rounded-sm bg-ink px-7 text-lg font-semibold text-white transition-colors hover:bg-black"
          >
            {d.button}
            <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </Container>
    </section>
  );
}
