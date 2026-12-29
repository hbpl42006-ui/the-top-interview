import type { Metadata } from "next";
import Link from "next/link";
import { PenLine } from "lucide-react";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { ContentFilters } from "@/components/admin/content-filters";
import { ContentList } from "@/components/admin/content-list";
import { buttonClass } from "@/components/admin/ui";
import { can } from "@/lib/admin/roles";
import { cmsGet, cmsList, requireCapability } from "@/lib/admin/server";
import { istDayStart } from "@/lib/admin/time";
import type { Named, Page, StoryRow } from "@/lib/admin/types";

export const metadata: Metadata = { title: "Content" };

const PAGE_SIZE = 25;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export default async function ContentPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { role } = await requireCapability("content.view", "content.write");
  const raw = await searchParams;
  const filters: Record<string, string> = {};
  for (const key of ["q", "type", "status", "category", "reporter", "from", "to", "needsImage"]) {
    if (typeof raw[key] === "string" && raw[key]) filters[key] = raw[key];
  }
  const page = Math.max(1, Number(raw.page) || 1);

  const query = new URLSearchParams({ pageSize: String(PAGE_SIZE), page: String(page) });
  for (const [key, value] of Object.entries(filters)) {
    if (key === "from") { if (DATE.test(value)) query.set("from", istDayStart(value)); }
    // "to" includes the whole chosen day.
    else if (key === "to") { if (DATE.test(value)) query.set("to", new Date(new Date(istDayStart(value)).getTime() + 86400000).toISOString()); }
    else query.set(key, value);
  }

  const seesAll = can(role, "content.view");
  const [data, categories, reporters] = await Promise.all([
    cmsGet<Page<StoryRow>>(`content/?${query}`).catch((error) => {
      if (error.status === 404) return { count: 0, results: [] };
      throw error;
    }),
    can(role, "taxonomy", "content.write") ? cmsList<Named>("categories/") : [],
    seesAll ? cmsList<Named>("reporters/") : [],
  ]);
  const pages = Math.max(1, Math.ceil(data.count / PAGE_SIZE));
  const pageLink = (number: number) => `/admin/content?${new URLSearchParams({ ...filters, page: String(number) })}`;

  return (
    <>
      <AdminTopbar
        title={seesAll ? "Content" : "My stories"}
        action={can(role, "content.write") && (
          <Link href="/admin/content/new" className={buttonClass("primary", "hidden sm:inline-flex")}><PenLine size={18} aria-hidden /> New story</Link>
        )}
      />
      <AdminMain>
        <ContentFilters filters={filters} categories={categories} reporters={reporters} />
        <ContentList
          key={JSON.stringify([filters, page])}
          rows={data.results}
          total={data.count}
          filtered={Object.keys(filters).length > 0}
          inTrash={filters.status === "TRASH"}
          categories={categories}
          canPublish={can(role, "content.publish")}
          canWrite={can(role, "content.write")}
        />
        {pages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-between gap-3">
            {page > 1 ? <Link href={pageLink(page - 1)} className={buttonClass("secondary")}>Previous</Link> : <span />}
            <span className="text-[15px] text-muted">Page {page} of {pages}</span>
            {page < pages ? <Link href={pageLink(page + 1)} className={buttonClass("secondary")}>Next</Link> : <span />}
          </nav>
        )}
      </AdminMain>
    </>
  );
}
