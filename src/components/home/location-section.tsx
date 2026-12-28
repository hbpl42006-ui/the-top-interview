import Link from "next/link";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { getAllStates } from "@/lib/data/locations";
import { textLang } from "@/lib/utils";
import { getLocale, getDictionary } from "@/lib/i18n";

export async function LocationSection() {
  const dict = getDictionary(await getLocale());
  // Locations are supporting homepage content; an unavailable Django API
  // should not prevent the rest of the homepage from rendering.
  const states = await getAllStates({ optional: true });
  if (states.length === 0) return null;

  return (
    <section className="py-12 sm:py-16">
      <Container>
        <SectionHeading title={dict.home.location.title} href="/location" hrefLabel={dict.home.location.viewMap} />
        <ul className="grid grid-cols-1 gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {states.map((s) => (
            <li key={s.slug} className="border-b border-border">
              <Link href={`/location/${s.slug}`} prefetch={false} className="group flex h-full items-start justify-between gap-4 py-5">
                <span className="min-w-0">
                  <span lang={textLang(s.name)} className="headline block text-[1.625rem]">
                    <span className="link-line">{s.name}</span>
                  </span>
                  <span className="mt-1 block text-[15px] text-muted">{s.cities.slice(0, 4).join(", ")}</span>
                </span>
                {s.storyCount > 0 && (
                  <span className="shrink-0 pt-1 text-right" aria-label={`${s.storyCount} ${dict.home.location.storiesReported}`}>
                    <span className="font-serif text-[1.625rem] leading-none text-accent">{s.storyCount}</span>
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
