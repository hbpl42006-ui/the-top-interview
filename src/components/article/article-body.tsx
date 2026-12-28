import { Quote } from "lucide-react";
import { textLang } from "@/lib/utils";

export function ArticleBody({
  paragraphs,
  quote,
  keyPoints,
}: {
  paragraphs: string[];
  quote?: { text: string; attribution: string };
  keyPoints?: string[];
}) {
  const midpoint = Math.ceil(paragraphs.length / 2);

  return (
    <div className="prose-tti max-w-none font-serif text-[1.25rem] leading-[1.65] [&_p:lang(hi)]:leading-[1.95] text-foreground">
      {keyPoints && keyPoints.length > 0 && (
        <div className="mb-8 rounded-sm bg-surface-muted p-6 font-sans">
          <p className="mb-2 text-sm font-bold text-accent">Key Points</p>
          <ul className="space-y-1.5">
            {keyPoints.map((point, i) => (
              <li key={i} className="flex gap-3 text-base text-foreground">
                <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                {point}
              </li>
            ))}
          </ul>
        </div>
      )}

      {paragraphs.slice(0, midpoint).map((p, i) => (
        <p key={i} lang={textLang(p)} className="mb-5">
          {p}
        </p>
      ))}

      {quote && (
        <blockquote className="my-10 lg:-mx-16">
          <Quote size={36} className="mb-3 fill-marigold text-marigold" />
          <p lang={textLang(quote.text)} className="headline text-3xl sm:text-[2.5rem]">
            {quote.text}
          </p>
          {quote.attribution && <cite className="mt-4 block font-sans text-base not-italic text-muted">{quote.attribution}</cite>}
        </blockquote>
      )}

      {paragraphs.slice(midpoint).map((p, i) => (
        <p key={i + midpoint} lang={textLang(p)} className="mb-5">
          {p}
        </p>
      ))}
    </div>
  );
}
