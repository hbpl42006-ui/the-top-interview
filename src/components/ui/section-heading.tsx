import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getLocale, getDictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export async function SectionHeading({
  eyebrow,
  title,
  subtitle,
  href,
  hrefLabel,
  className,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  href?: string;
  hrefLabel?: string;
  className?: string;
}) {
  const resolvedHrefLabel = hrefLabel ?? getDictionary(await getLocale()).common.viewAll;
  return (
    <div
      className={cn(
        "relative mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-t border-charcoal pt-5",
        className
      )}
    >
      <span aria-hidden className="slant absolute -top-px left-0 h-[7px] w-16 bg-brand" />
      <div>
        {eyebrow && <span className="mb-1 block text-sm font-semibold text-accent">{eyebrow}</span>}
        <h2 className="headline text-3xl text-foreground sm:text-4xl">{title}</h2>
        {subtitle && <p className="mt-2 max-w-2xl text-base text-muted">{subtitle}</p>}
      </div>
      {href && (
        <Link href={href} className="group flex shrink-0 items-center gap-1.5 py-1 text-[15px] font-semibold text-foreground">
          <span className="link-line">{resolvedHrefLabel}</span>
          <ArrowRight size={16} className="text-accent transition-transform group-hover:translate-x-1" />
        </Link>
      )}
    </div>
  );
}
