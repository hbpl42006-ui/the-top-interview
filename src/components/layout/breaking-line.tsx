import Link from "next/link";
import { getBreakingNews } from "@/lib/data/news";
import { storyTime, textLang } from "@/lib/utils";
import { getLocale, getDictionary } from "@/lib/i18n";

/** One line that does not move, only while an editor's "Breaking" mark is younger than six hours. */
export async function BreakingLine() {
  const locale = await getLocale();
  const story = await getBreakingNews();
  if (!story) return null;

  return (
    <div className="bg-ink text-white">
      <Link href={`/news/${story.slug}`} prefetch={false} className="mx-auto flex h-[2.375rem] max-w-7xl items-center gap-3 pr-4 text-[15px] sm:px-6 lg:px-8">
        <span className="slant flex h-full shrink-0 items-center bg-[#c4122f] px-4.5 font-bold">{getDictionary(locale).breakingTicker.label}</span>
        <span lang={textLang(story.headline)} className="min-w-0 flex-1 truncate">{story.headline}</span>
        <time dateTime={story.publishedAt} className="hidden shrink-0 text-[#a3aec3] lg:block">{storyTime(story.publishedAt, locale)}</time>
      </Link>
    </div>
  );
}
