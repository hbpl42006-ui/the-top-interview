import { Quote } from "lucide-react";
import { textLang } from "@/lib/utils";

/** Splits after a paragraph near the middle, never inside a list or quote. */
function splitInHalf(html: string): [string, string] {
  const ends: number[] = [];
  let depth = 0;
  for (const tag of html.matchAll(/<(\/?)(p|ul|ol|blockquote|h2|h3|figure|pre)\b[^>]*>/g)) {
    depth += tag[1] ? -1 : 1;
    if (tag[1] && depth === 0 && tag[2] === "p") ends.push(tag.index + tag[0].length);
  }
  const middle = ends[Math.ceil(ends.length / 2) - 1] ?? html.length;
  return [html.slice(0, middle), html.slice(middle)];
}

/** `html` was cleaned by the API when the story was saved (see clean_html in backend/cms/text.py). */
export function ArticleBody({
  html,
  quote,
  keyPoints,
}: {
  html: string;
  quote?: { text: string; attribution: string };
  keyPoints?: string[];
}) {
  const [start, end] = quote ? splitInHalf(html) : [html, ""];
  const lang = textLang(html);

  return (
    <div className="text-foreground">
      {keyPoints && keyPoints.length > 0 && (
        <div className="mb-8 rounded-sm bg-surface-muted p-6">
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

      <div lang={lang} className="story-body" dangerouslySetInnerHTML={{ __html: start }} />

      {quote && (
        <blockquote className="my-10 lg:-mx-16">
          <Quote size={36} className="mb-3 fill-marigold text-marigold" />
          <p lang={textLang(quote.text)} className="headline text-3xl sm:text-[2.5rem]">
            {quote.text}
          </p>
          {quote.attribution && <cite className="mt-4 block font-sans text-base not-italic text-muted">{quote.attribution}</cite>}
        </blockquote>
      )}

      {end && <div lang={lang} className="story-body" dangerouslySetInnerHTML={{ __html: end }} />}
    </div>
  );
}
