import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { InboxList, type InboxKind, type InboxItem } from "@/components/admin/inbox-list";
import { InboxTabs } from "@/components/admin/inbox-tabs";
import { cmsGet, requireCapability } from "@/lib/admin/server";
import type { SubmissionCounts } from "@/lib/admin/submissions";
import type { Page } from "@/lib/admin/types";

export const metadata: Metadata = { title: "Submissions and Comments" };

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ tab?: string; show?: string; page?: string }> }) {
  await requireCapability("moderation");
  const params = await searchParams;
  if (params.tab !== "comments" && params.tab !== "contact") redirect("/admin/submissions");
  const kind: InboxKind = params.tab;
  const waitingFor = (tab: InboxKind) => cmsGet<Page<InboxItem>>(`${tab}/?status=PENDING&pageSize=1`).then((result) => result.count);
  const all = params.show === "all";
  const page = Math.max(1, Number(params.page) || 1);
  const [submissions, comments, contact, data] = await Promise.all([
    cmsGet<SubmissionCounts>("submissions/counts/"),
    waitingFor("comments"),
    waitingFor("contact"),
    cmsGet<Page<InboxItem>>(`${kind}/?pageSize=25&page=${page}${all ? "" : "&status=PENDING"}`).catch((error) => {
      // The last item of the last page was just handled.
      if (error.status === 404) return { count: 0, results: [] };
      throw error;
    }),
  ]);
  const link = (extra: Record<string, string>) => `/admin/inbox?${new URLSearchParams({ tab: kind, ...(all ? { show: "all" } : {}), ...extra })}`;

  return (
    <>
      <AdminTopbar title="Submissions and Comments" />
      <AdminMain>
        <InboxTabs active={kind} waiting={{ submissions: submissions.NEW, comments, contact }} />
        <p className="text-[15px] text-muted">
          {all ? "Showing everything. " : "Showing only what is waiting for you. "}
          <Link href={all ? `/admin/inbox?tab=${kind}` : `/admin/inbox?tab=${kind}&show=all`} className="font-semibold text-accent underline underline-offset-4">{all ? "Show only waiting" : "Show everything"}</Link>
        </p>
        <InboxList key={kind} kind={kind} items={data.results} />
        {data.count > 25 && (
          <div className="flex justify-between text-[15px] font-semibold">
            {page > 1 ? <Link href={link({ page: String(page - 1) })}>Newer</Link> : <span />}
            {page * 25 < data.count && <Link href={link({ page: String(page + 1) })}>Older</Link>}
          </div>
        )}
      </AdminMain>
    </>
  );
}
