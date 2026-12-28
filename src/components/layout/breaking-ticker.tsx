import Link from "next/link";
import { getBreakingNews, getLatestNews } from "@/lib/data/news";
import { getLocale, getDictionary } from "@/lib/i18n";

export async function BreakingTicker() {
  const dict = getDictionary(await getLocale());
  const breaking = await getBreakingNews();
  const items = breaking.length > 0 ? breaking : await getLatestNews(4);
  const doubled = [...items, ...items];
  if (items.length === 0) return null;

  return (
    <div className="dark overflow-hidden bg-ink text-white">
      <div className="mx-auto flex max-w-7xl items-stretch sm:px-6 lg:px-8">
        <div className="slant relative z-10 flex shrink-0 items-center gap-2 bg-brand py-2 pl-5 pr-5 text-[15px] font-bold">
          <span className="h-2 w-2 animate-live-pulse rounded-full bg-white" />
          {dict.breakingTicker.label}
        </div>
        <div className="relative flex flex-1 overflow-hidden">
          <div className="animate-ticker flex shrink-0 items-center gap-12 whitespace-nowrap py-2 pl-6 pr-6 text-[15px]">
            {doubled.map((item, i) => (
              <Link
                key={`${item.slug}-${i}`}
                href={`/news/${item.slug}`}
                aria-hidden={i >= items.length || undefined}
                tabIndex={i >= items.length ? -1 : undefined}
                className="text-white/85 transition-colors hover:text-marigold"
              >
                {item.headline}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
