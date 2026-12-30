import Link from "next/link";
import { areasIn } from "@/lib/areas";
import { getAllStates } from "@/lib/data/locations";
import { getLocale, getDictionary } from "@/lib/i18n";

/** Buttons for the places of the district. It scrolls by finger on a phone and never moves by itself. */
export async function AreaStrip() {
  const locale = await getLocale();
  const d = getDictionary(locale).home.areas;
  const areas = areasIn((await getAllStates({ optional: true })).flatMap((state) => state.cities));
  if (areas.length === 0) return null;
  const link = "flex shrink-0 items-center whitespace-nowrap px-3 transition-colors hover:text-brand lg:px-4";

  return (
    <nav aria-label={d.label} className="border-b border-border bg-surface">
      <div className="no-scrollbar mx-auto flex h-11 max-w-7xl items-stretch overflow-x-auto px-1 font-medium sm:px-3 lg:px-4">
        <span aria-hidden className="hidden items-center px-4 text-muted lg:flex">{d.label}</span>
        {areas.map((area) => (
          <Link key={area.slug} href={`/location/${area.slug}`} prefetch={false} className={link}>{area[locale]}</Link>
        ))}
        <Link href="/location" prefetch={false} className={`${link} font-semibold text-accent`}>{d.all}</Link>
      </div>
    </nav>
  );
}
