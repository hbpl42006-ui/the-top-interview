import type { Metadata } from "next";
import Link from "next/link";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { InboxList, type InboxKind, type InboxItem } from "@/components/admin/inbox-list";
import { cmsGet, requireCapability } from "@/lib/admin/server";
import type { Page } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Submissions and Comments" };

const TABS: { kind: InboxKind; label: string }[] = [
  { kind: "submissions", label: "News from readers" },
  { kind: "comments", label: "Comments" },
  { kind: "contact", label: "Contact messages" },
];

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ tab?: string; show?: string; page?: string }> }) {
  await requireCapability("moderation");
  const params = await searchParams;
  const kind = TABS.find((tab) => tab.kind === params.tab)?.kind ?? "submissions";
  const all = params.show === "all";
  const page = Math.max(1, Number(params.page) || 1);
  const [waiting, data] = await Promise.all([
    Promise.all(TABS.map((tab) => cmsGet<Page<InboxItem>>(`${tab.kind}/?status=PENDING&pageSize=1`).then((result) => result.count))),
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
        <nav aria-label="Inbox" className="flex flex-wrap gap-2">
          {TABS.map((tab, i) => (
            <Link key={tab.kind} href={`/admin/inbox?tab=${tab.kind}`} aria-current={tab.kind === kind ? "page" : undefined} className={cn("flex min-h-11 items-center gap-2 rounded-sm border px-3 text-[15px] font-semibold transition", tab.kind === kind ? "border-foreground bg-foreground text-background" : "border-border bg-surface hover:bg-surface-muted")}>
              {tab.label}{waiting[i] > 0 && <span className="rounded-sm bg-brand px-1.5 text-sm text-white">{waiting[i]}</span>}
            </Link>
          ))}
        </nav>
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
