import Image from "@/components/ui/safe-image";
import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import { Container } from "@/components/ui/container";
import { getLatestGroundReports } from "@/lib/data/groundReports";
import { formatDate, textLang } from "@/lib/utils";
import { getHero } from "@/lib/data/hero";
import { getLocale, getDictionary } from "@/lib/i18n";

/** Signature band: the newest ground report large, the next ones beside it. */
export async function GroundReportsSection() {
  const dict = getDictionary(await getLocale());
  const d = dict.home.groundReportSection;
  const [{ shown }, reports] = await Promise.all([getHero(), getLatestGroundReports(5)]);
  const [lead, ...rest] = reports.filter((r) => !shown.has(`/ground-report/${r.slug}`)).slice(0, 4);
  if (!lead) return null;

  return (
    <section className="dark bg-ink py-14 text-foreground sm:py-20">
      <Container>
        <div className="mb-10 grid items-end gap-x-10 gap-y-4 lg:grid-cols-12">
          <h2 className="headline text-5xl sm:text-6xl lg:col-span-7 lg:text-7xl">{d.title}</h2>
          <div className="lg:col-span-5">
            <p className="text-lg text-muted">{d.subtitle}</p>
            <Link href="/ground-reports" className="group mt-2 inline-flex items-center gap-1.5 py-1 font-semibold">
              <span className="link-line">{dict.common.viewAll}</span>
              <ArrowRight size={16} className="text-accent transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>

        <div className="grid gap-10 lg:grid-cols-12">
          <Link href={`/ground-report/${lead.slug}`} prefetch={false} className={rest.length > 0 ? "group block lg:col-span-7" : "group block lg:col-span-12"}>
            <div className="relative -mx-4 aspect-[3/2] overflow-hidden bg-surface sm:mx-0 sm:rounded-sm">
              <Image
                src={lead.image}
                alt={lead.headline}
                fill
                className="object-cover transition-transform duration-1000 group-hover:scale-[1.02]"
                sizes="(max-width: 1024px) 100vw, 720px"
              />
              <span className="slant absolute bottom-0 left-4 flex h-14 items-center gap-3 bg-marigold pl-6 pr-7 text-base font-bold text-ink sm:left-6">
                <Play size={18} className="fill-ink" />
                {dict.home.fromTheGround.watchButton}
                {lead.duration && <span className="font-medium tabular-nums">{lead.duration}</span>}
              </span>
            </div>
            <p className="mt-6 text-base font-semibold text-accent">{lead.location}</p>
            <h3 lang={textLang(lead.headline)} className="headline mt-2 text-[1.75rem] sm:text-4xl">
              <span className="link-line">{lead.headline}</span>
            </h3>
            <p className="mt-3 line-clamp-3 max-w-[62ch] text-lg text-muted">{lead.excerpt}</p>
            <p className="mt-3 text-[15px] text-muted">
              {lead.reporterName && <span className="mr-3 font-semibold text-foreground">{lead.reporterName}</span>}
              {formatDate(lead.publishedAt)}
            </p>
          </Link>

          {rest.length > 0 && (
            <ul className="divide-y divide-border border-t border-border lg:col-span-5 lg:self-start">
              {rest.map((r) => (
                <li key={r.slug}>
                  <Link href={`/ground-report/${r.slug}`} prefetch={false} className="group flex items-start gap-5 py-6">
                    <div className="relative aspect-[4/3] w-32 shrink-0 overflow-hidden rounded-sm bg-surface sm:w-44">
                      <Image src={r.image} alt="" fill className="object-cover transition-transform duration-500 group-hover:scale-105" sizes="176px" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold leading-snug text-accent">{r.location}</p>
                      <h3 lang={textLang(r.headline)} className="headline mt-1 line-clamp-4 text-xl sm:text-[1.375rem]">
                        <span className="link-line">{r.headline}</span>
                      </h3>
                      <p className="mt-2 text-sm text-muted">{formatDate(r.publishedAt)}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Container>
    </section>
  );
}
