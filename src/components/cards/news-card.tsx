import Image from "@/components/ui/safe-image";
import Link from "next/link";
import { NewsArticle } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { cn, textLang, timeAgo } from "@/lib/utils";
import { getLocale, getDictionary } from "@/lib/i18n";

/** Category and place on one quiet line, e.g. "Education, Lucknow". */
function Kicker({ article }: { article: NewsArticle }) {
  return (
    <p className="text-[15px] leading-snug text-muted">
      <span className="font-semibold text-accent">{article.category}</span>
      {article.location && <span className="ml-2.5">{article.location}</span>}
    </p>
  );
}

export async function NewsCard({
  article,
  variant = "default",
}: {
  article: NewsArticle;
  variant?: "default" | "feature" | "horizontal" | "compact";
}) {
  const dict = getDictionary(await getLocale());
  const href = `/news/${article.slug}`;
  const lang = textLang(article.headline);
  const headline = <span className="link-line">{article.headline}</span>;

  if (variant === "compact" || variant === "horizontal") {
    return (
      <Link href={href} prefetch={false} className="group flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <Kicker article={article} />
          <h3 lang={lang} className="headline mt-1 line-clamp-4 text-[1.1875rem]">
            {headline}
          </h3>
          {variant === "horizontal" && <p className="mt-1.5 text-sm text-muted">{timeAgo(article.publishedAt)}</p>}
        </div>
        <div className="relative aspect-square w-24 shrink-0 overflow-hidden rounded-sm bg-surface-muted">
          <Image src={article.image} alt="" fill className="object-cover transition-transform duration-500 group-hover:scale-105" sizes="96px" />
        </div>
      </Link>
    );
  }

  const feature = variant === "feature";
  return (
    <Link href={href} prefetch={false} className="group flex flex-col">
      <div className="relative aspect-[3/2] w-full overflow-hidden rounded-sm bg-surface-muted">
        <Image
          src={article.image}
          alt={article.headline}
          fill
          className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
          sizes={feature ? "(max-width: 1024px) 100vw, 42vw" : "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"}
        />
        {article.isBreaking && (
          <Badge variant="live" className="slant absolute left-3 top-3 px-3.5">
            {dict.common.live}
          </Badge>
        )}
      </div>
      <div className="mt-4">
        <Kicker article={article} />
        <h3 lang={lang} className={cn("headline mt-1.5", feature ? "text-[1.75rem] sm:text-[2rem]" : "line-clamp-4 text-[1.375rem]")}>
          {headline}
        </h3>
        {feature && <p className="mt-3 line-clamp-3 text-muted">{article.excerpt}</p>}
        <p className="mt-2 text-sm text-muted">{timeAgo(article.publishedAt)}</p>
      </div>
    </Link>
  );
}
