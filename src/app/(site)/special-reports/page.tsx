import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Image from "@/components/ui/safe-image";
import Link from "next/link";
import { Container } from "@/components/ui/container";
import { getAllSpecialReports } from "@/lib/data/specialReports";
import { formatDate } from "@/lib/utils";
import { getLocale, getDictionary } from "@/lib/i18n";

export const metadata: Metadata = pageMetadata({
  title: "Special Reports",
  description:
    "In-depth special reports and long-form investigations from The Top Interview.",
  path: "/special-reports",
});

export default async function SpecialReportsPage() {
  const specialReports = await getAllSpecialReports();
  const dict = getDictionary(await getLocale());
  const d = dict.listingPages.specialReports;
  return (
    <div className="dark bg-ink py-10 text-white sm:py-14">
      <Container>
        <span className="mb-2 block text-sm font-bold text-accent">
          {dict.home.specialReportSection.eyebrow}
        </span>
        <h1 className="headline page-title">{d.heading}</h1>
        <p className="mt-2 max-w-2xl text-white/70">{d.intro}</p>

        {specialReports.length === 0 && <p className="mt-8 py-16 text-center text-lg font-semibold text-white/70">{dict.common.nothingYet}</p>}
        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-2">
          {specialReports.map((r) => (
            <Link key={r.slug} href={`/special-report/${r.slug}`} className="group">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg">
                <Image src={r.image} alt={r.title} fill dark className="object-cover transition duration-500 group-hover:scale-105" sizes="(max-width: 1024px) 100vw, 50vw" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-6">
                  <p className="mb-2 text-sm font-semibold text-accent">{r.location}</p>
                  <h2 className="headline text-2xl">{r.title}</h2>
                  <p className="mt-2 hidden text-sm text-white/80 sm:block">{r.dek}</p>
                  <p className="mt-3 text-sm text-white/60">
                    {formatDate(r.publishedAt)}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </Container>
    </div>
  );
}
