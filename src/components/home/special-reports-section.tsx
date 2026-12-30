import Image from "@/components/ui/safe-image";
import Link from "next/link";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { formatDate, textLang } from "@/lib/utils";
import { getAllSpecialReports } from "@/lib/data/specialReports";
import { getLocale, getDictionary } from "@/lib/i18n";

export async function SpecialReportsSection() {
  const dict = getDictionary(await getLocale());
  const specialReports = await getAllSpecialReports();
  const [main, ...rest] = specialReports;
  if (!main) return null;

  return (
    <section className="bg-surface py-12 sm:py-16">
      <Container>
        <SectionHeading title={dict.home.specialReportSection.title} href="/special-reports" hrefLabel={dict.common.allReports} />
        <Link href={`/special-report/${main.slug}`} prefetch={false} className="group grid items-center gap-x-10 gap-y-6 lg:grid-cols-12">
          <div className="relative aspect-[3/2] w-full overflow-hidden rounded-sm bg-surface-muted lg:col-span-7">
            <Image
              src={main.image}
              alt={main.title}
              fill
              className="object-cover transition-transform duration-1000 group-hover:scale-[1.02]"
              sizes="(max-width: 1024px) 100vw, 720px"
            />
          </div>
          <div className="lg:col-span-5">
            <p className="font-semibold text-accent">{main.location}</p>
            <h3 lang={textLang(main.title)} className="headline mt-2 text-3xl sm:text-[2.75rem]">
              <span className="link-line">{main.title}</span>
            </h3>
            <p className="mt-4 text-lg text-muted">{main.dek}</p>
            <p className="mt-4 text-[15px] text-muted">{formatDate(main.publishedAt)}</p>
          </div>
        </Link>
        {rest.length > 0 && (
          <div className="mt-10 grid gap-x-10 border-t border-border sm:grid-cols-2">
            {rest.slice(0, 4).map((r) => (
              <Link key={r.slug} href={`/special-report/${r.slug}`} prefetch={false} className="group flex items-start gap-5 border-b border-border py-6 sm:border-b-0">
                <div className="relative aspect-[4/3] w-32 shrink-0 overflow-hidden rounded-sm bg-surface-muted sm:w-40">
                  <Image src={r.image} alt="" fill className="object-cover transition-transform duration-500 group-hover:scale-105" sizes="160px" />
                </div>
                <div className="min-w-0">
                  <h4 lang={textLang(r.title)} className="headline line-clamp-4 text-[1.375rem]">
                    <span className="link-line">{r.title}</span>
                  </h4>
                  <p className="mt-2 text-sm text-muted">{formatDate(r.publishedAt)}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Container>
    </section>
  );
}
