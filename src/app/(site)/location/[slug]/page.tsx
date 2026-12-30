import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { Container } from "@/components/ui/container";
import { NewsCard } from "@/components/cards/news-card";
import { GroundReportCard } from "@/components/cards/ground-report-card";
import { MapEmbed } from "@/components/article/map-embed";
import { getStateBySlug } from "@/lib/data/locations";
import { getArticlesByPlace, getArticlesByState } from "@/lib/data/news";
import { getAllGroundReports, getGroundReportsByState } from "@/lib/data/groundReports";
import { areaBySlug, areasIn, type Area } from "@/lib/areas";
import { getAllStates } from "@/lib/data/locations";
import { getDictionary, getLocale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

// Location data is served by Django and is not required during the frontend
// build. Resolve it at request time so builds do not depend on a live API.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const area = await getArea(slug);
  if (area) return pageMetadata({ title: `${area.hi} न्यूज़ | ${area.en} News`, description: `${area.hi} की ताज़ा खबरें। Latest news and ground reports from ${area.en} on The Top Interview.`, path: `/location/${area.slug}` });
  const state = await getStateBySlug(slug);
  if (!state) return {};
  return pageMetadata({ title: `Latest News from ${state.name}`, description: `Read the latest news, local updates, interviews and ground reports from ${state.name} on The Top Interview.`, path: `/location/${state.slug}` });
}

export default async function LocationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const area = await getArea(slug);
  if (area) return <AreaPage area={area} />;
  const state = await getStateBySlug(slug);
  if (!state) notFound();

  const [articles, reports] = await Promise.all([
    getArticlesByState(state.name),
    getGroundReportsByState(state.name),
  ]);

  return (
    <div className="py-8 sm:py-10">
      <Container>
        <span className="mb-2 flex items-center gap-2 text-sm font-bold text-accent">
          <MapPin size={14} /> Reporting Footprint
        </span>
        <h1 className="headline page-title">{state.name}</h1>
        <p className="mt-2 flex flex-wrap gap-2 text-sm text-muted">
          {state.cities.map((c) => (
            <span key={c} className="rounded-full border border-border px-2.5 py-1">
              {c}
            </span>
          ))}
        </p>

        <div className="mt-6">
          <MapEmbed query={state.name} />
        </div>

        {reports.length > 0 && (
          <div className="mt-10">
            <h2 className="mb-5 headline text-2xl">Ground Reports</h2>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {reports.map((r) => (
                <GroundReportCard key={r.slug} report={r} />
              ))}
            </div>
          </div>
        )}

        {articles.length > 0 && (
          <div className="mt-10">
            <h2 className="mb-5 headline text-2xl">Local News</h2>
            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {articles.map((a) => (
                <NewsCard key={a.slug} article={a} />
              ))}
            </div>
          </div>
        )}
        {articles.length + reports.length === 0 && <p className="mt-10 text-muted">No stories published from {state.name} yet.</p>}
      </Container>
    </div>
  );
}

/** A place of the district, once it exists in the admin panel. */
async function getArea(slug: string): Promise<Area | undefined> {
  const area = areaBySlug(slug);
  if (!area) return undefined;
  return areasIn((await getAllStates()).flatMap((state) => state.cities)).includes(area) ? area : undefined;
}

async function AreaPage({ area }: { area: Area }) {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const [articles, allReports] = await Promise.all([getArticlesByPlace(area.en), getAllGroundReports()]);
  const reports = allReports.filter((report) => report.city === area.en);

  return (
    <div className="py-8 sm:py-10">
      <Container>
        <h1 lang={locale} className="headline page-title">{area[locale]}</h1>
        {articles.length + reports.length === 0 && <p className="mt-8 text-lg text-muted">{dict.common.nothingYet}</p>}
        <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((a) => <NewsCard key={a.slug} article={a} />)}
          {reports.map((r) => <GroundReportCard key={r.slug} report={r} />)}
        </div>
      </Container>
    </div>
  );
}
