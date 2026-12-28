import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SITE } from "@/lib/constants";
import { getLocale, getDictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const SIZES = {
  leaderboard: "min-h-20 sm:min-h-24",
  banner: "min-h-28",
  square: "min-h-64",
};

/** House ad shown until an ad network is connected to these slots. */
export async function AdSlot({ size = "banner", className }: { size?: keyof typeof SIZES; className?: string }) {
  const dict = getDictionary(await getLocale());
  return (
    <Link
      href="/contact?department=Advertising"
      prefetch={false}
      className={cn(
        "group flex w-full items-center justify-between gap-4 border-y border-border px-1 py-4 transition-colors hover:border-charcoal",
        SIZES[size],
        className
      )}
    >
      <span>
        <span className="block text-sm text-muted">{SITE.name}</span>
        <span className="headline block text-xl sm:text-2xl">{dict.footer.advertiseWithUs}</span>
      </span>
      <ArrowUpRight size={24} className="shrink-0 text-accent transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    </Link>
  );
}
