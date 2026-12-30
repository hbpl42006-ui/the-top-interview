import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Container } from "@/components/ui/container";
import { GroundReportCard } from "@/components/cards/ground-report-card";
import { getAllGroundReports } from "@/lib/data/groundReports";
import { getLocale, getDictionary } from "@/lib/i18n";

export const metadata: Metadata = pageMetadata({
  title: "Ground Reports",
  description:
    "Ground reports from villages, towns and cities. The Top Interview goes to the location, talks to the people and shows what is happening.",
  path: "/ground-reports",
});

export default async function GroundReportsPage() {
  const reports = await getAllGroundReports();
  const dict = getDictionary(await getLocale());
  const d = dict.home.groundReportSection;

  return (
    <div className="py-8 sm:py-10">
      <Container>
        <span className="mb-2 block text-sm font-bold text-accent">
          {d.eyebrow}
        </span>
        <h1 className="headline page-title">{d.title}</h1>
        <p className="mt-2 max-w-2xl text-muted">{d.subtitle}</p>
        {reports.length === 0 && <p className="mt-8 py-16 text-center text-lg font-semibold text-muted">{dict.common.nothingYet}</p>}
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {reports.map((r) => (
            <GroundReportCard key={r.slug} report={r} />
          ))}
        </div>
      </Container>
    </div>
  );
}
