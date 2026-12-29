import type { Metadata } from "next";
import Link from "next/link";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { InboxTabs } from "@/components/admin/inbox-tabs";
import { SubmissionList } from "@/components/admin/submissions/submission-list";
import { buttonClass, Input } from "@/components/admin/ui";
import { can } from "@/lib/admin/roles";
import { cmsGet, requireCapability } from "@/lib/admin/server";
import { SUBMISSION_TABS, type SubmissionCounts, type SubmissionRow } from "@/lib/admin/submissions";
import type { Named, Page } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "News from readers" };

const PAGE_SIZE = 25;

export default async function SubmissionsPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; page?: string }> }) {
  const { role } = await requireCapability("submissions");
  const params = await searchParams;
  const seesAll = can(role, "submissions.all");
  const canVerify = can(role, "submissions.verify");
  // A reporter's few submissions can be in any step, so they start with everything.
  const tab = SUBMISSION_TABS.find((item) => item.key === params.tab) ?? SUBMISSION_TABS.find((item) => item.key === (seesAll ? "NEW" : "ALL"))!;
  const search = typeof params.q === "string" ? params.q.trim() : "";
  const page = Math.max(1, Number(params.page) || 1);
  const waitingFor = (kind: string) => cmsGet<Page<unknown>>(`${kind}/?status=PENDING&pageSize=1`).then((result) => result.count);

  const [counts, data, people, comments, contact] = await Promise.all([
    cmsGet<SubmissionCounts>("submissions/counts/"),
    cmsGet<Page<SubmissionRow>>(`submissions/?${new URLSearchParams({ tab: tab.key, q: search, page: String(page), pageSize: String(PAGE_SIZE) })}`).catch((error) => {
      if (error.status === 404) return { count: 0, results: [] };
      throw error;
    }),
    canVerify ? cmsGet<Named[]>("submissions/assignees/") : [],
    can(role, "moderation") ? waitingFor("comments") : 0,
    can(role, "moderation") ? waitingFor("contact") : 0,
  ]);
  const link = (extra: Record<string, string>) => `/admin/submissions?${new URLSearchParams({ tab: tab.key, ...(search ? { q: search } : {}), ...extra })}`;
  const pages = Math.max(1, Math.ceil(data.count / PAGE_SIZE));

  return (
    <>
      <AdminTopbar title={seesAll ? "Submissions and Comments" : "Submissions for you"} />
      <AdminMain>
        {can(role, "moderation") && <InboxTabs active="submissions" waiting={{ submissions: counts.NEW, comments, contact }} />}
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <nav aria-label="Status" className="-mx-4 flex gap-5 overflow-x-auto border-b border-border px-4 sm:mx-0 sm:px-0">
            {SUBMISSION_TABS.map((item) => (
              <Link key={item.key} href={`/admin/submissions?tab=${item.key}`} aria-current={item.key === tab.key ? "page" : undefined} className={cn("relative flex min-h-11 shrink-0 items-center gap-1.5 text-[15px] font-semibold transition", item.key === tab.key ? "text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-marigold" : "text-muted hover:text-foreground")}>
                {item.label}<span className="font-normal tabular-nums text-muted">{counts[item.key]}</span>
              </Link>
            ))}
          </nav>
          <form action="/admin/submissions" className="flex gap-2 xl:w-80">
            <input type="hidden" name="tab" value={tab.key} />
            <Input type="search" name="q" aria-label="Search submissions" defaultValue={search} placeholder="Text, city or number" />
            <button type="submit" className={buttonClass("secondary")}>Search</button>
          </form>
        </div>
        <SubmissionList
          key={JSON.stringify([tab.key, search, page])}
          rows={data.results}
          now={requestTime()}
          total={data.count}
          empty={search ? "No submission matches. Try another word." : tab.empty}
          people={people}
          canReject={seesAll}
          canAssign={canVerify}
        />
        {pages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-between gap-3">
            {page > 1 ? <Link href={link({ page: String(page - 1) })} className={buttonClass("secondary")}>Previous</Link> : <span />}
            <span className="text-[15px] text-muted">Page {page} of {pages}</span>
            {page < pages ? <Link href={link({ page: String(page + 1) })} className={buttonClass("secondary")}>Next</Link> : <span />}
          </nav>
        )}
      </AdminMain>
    </>
  );
}

/** Sent to the list so the server and the browser show the same "2 hours ago". */
function requestTime() {
  return Date.now();
}
