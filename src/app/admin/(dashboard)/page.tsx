import Link from "next/link";
import type { ReactNode } from "react";
import { PenLine } from "lucide-react";
import { ActivityList } from "@/components/admin/activity-list";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { StatusPill } from "@/components/admin/status-pill";
import { buttonClass, EmptyState, Panel } from "@/components/admin/ui";
import { can } from "@/lib/admin/roles";
import { cmsGet, requireStaff } from "@/lib/admin/server";
import { istDateTime, istDayStart, istTime, istToday } from "@/lib/admin/time";
import { STORY_TYPES, type AuditRow, type StoryRow } from "@/lib/admin/types";

interface Group { count: number; items: StoryRow[] }
interface Dashboard {
  content?: Record<"inReview" | "drafts" | "scheduledToday" | "needsImage", Group>;
  activity?: AuditRow[];
  inbox?: { comments: number; contact: number };
  submissions?: number;
  analytics?:
    | { connected: false }
    | { connected: true; views: number; dailyVisitors: number; topPages: { path: string; views: number }[]; topReferrers: { referrer: string; views: number }[] };
}

export default async function DashboardPage() {
  const { user, role } = await requireStaff();
  const data = await cmsGet<Dashboard>(`dashboard/?dayStart=${encodeURIComponent(istDayStart(istToday()))}`);
  const canWrite = can(role, "content.write");
  const publishes = can(role, "content.publish");

  return (
    <>
      <AdminTopbar title="Dashboard" />
      <AdminMain>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="headline text-3xl sm:text-4xl">Hello, {user.name?.split(" ")[0]}</p>
          {canWrite && (
            <Link href="/admin/content/new" className={buttonClass("primary", "min-h-12 w-full px-6 text-base sm:w-auto")}>
              <PenLine size={19} aria-hidden /> Start writing
            </Link>
          )}
        </div>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-6">
            {data.content && (
              <>
                <StoryGroup title={publishes ? "Waiting for your review" : "Sent for review"} group={data.content.inReview} href="/admin/content?status=IN_REVIEW" empty="No story is waiting for review." />
                <StoryGroup title="Drafts" group={data.content.drafts} href="/admin/content?status=DRAFT" empty="No drafts. Press “Start writing” to begin a story." />
                <StoryGroup title="Going live today" group={data.content.scheduledToday} href="/admin/content?status=SCHEDULED" empty="Nothing is scheduled for today." time />
                <StoryGroup title="Needs a real image" group={data.content.needsImage} href="/admin/content?needsImage=true" empty="Every story has its own image." />
              </>
            )}
            {data.submissions !== undefined && <InboxPanel submissions={data.submissions} inbox={data.inbox} />}
          </div>
          <div className="min-w-0 space-y-6">
            {data.analytics && <AnalyticsPanel analytics={data.analytics} canSetUp={can(role, "settings")} />}
            {data.activity && <Panel title="Recent activity"><ActivityList rows={data.activity} /></Panel>}
          </div>
        </div>
      </AdminMain>
    </>
  );
}

function StoryGroup({ title, group, href, empty, time = false }: { title: string; group: Group; href: string; empty: string; time?: boolean }) {
  return (
    <Panel title={group.count ? `${title} (${group.count})` : title} action={group.count > 0 && <SeeAll href={href} />}>
      {group.count === 0 ? (
        <p className="text-muted">{empty}</p>
      ) : (
        <ul className="-mb-2 divide-y divide-border">
          {group.items.map((story) => (
            <li key={story.id}>
              <Link href={`/admin/content/${story.id}`} className="group flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="line-clamp-2 font-semibold group-hover:underline group-hover:underline-offset-4">{story.title || story.titleHi || "Untitled"}</span>
                  <span className="block text-[15px] text-muted">
                    {[STORY_TYPES[story.type].label, story.reporter?.name, time && story.publishedAt ? istTime(story.publishedAt) : istDateTime(story.updatedAt)].filter(Boolean).join(", ")}
                  </span>
                </span>
                {!time && <StatusPill status={story.displayStatus} />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function SeeAll({ href, children = "See all" }: { href: string; children?: ReactNode }) {
  return <Link href={href} className="shrink-0 text-[15px] font-semibold text-accent underline-offset-4 hover:underline">{children}</Link>;
}

function InboxPanel({ submissions, inbox }: { submissions: number; inbox: Dashboard["inbox"] }) {
  const rows = [
    { count: submissions, label: inbox ? "News sent by readers" : "News from readers for you to check", href: "/admin/submissions" },
    { count: inbox?.comments ?? 0, label: "Comments to approve", href: "/admin/inbox?tab=comments" },
    { count: inbox?.contact ?? 0, label: "Contact messages", href: "/admin/inbox?tab=contact" },
  ].filter((row) => row.count > 0);
  return (
    <Panel title="From readers">
      {rows.length === 0 ? (
        <p className="text-muted">{inbox ? "Nothing new. Comments and news from readers show here." : "Nothing new. When an editor gives you a submission, it shows here."}</p>
      ) : (
        <ul className="-mb-2 divide-y divide-border">
          {rows.map((row) => (
            <li key={row.href}>
              <Link href={row.href} className="flex items-center justify-between gap-3 py-3 font-semibold underline-offset-4 hover:underline">
                {row.label}<span className="text-xl tabular-nums">{row.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function AnalyticsPanel({ analytics, canSetUp }: { analytics: NonNullable<Dashboard["analytics"]>; canSetUp: boolean }) {
  if (!analytics.connected) {
    return (
      <Panel title="Visitors">
        <EmptyState title="Analytics not connected">
          Visitor numbers show here once counting is on.{" "}
          {canSetUp ? <Link href="/admin/settings/analytics" className="font-semibold text-accent underline underline-offset-4">Set it up</Link> : "Ask an admin to turn it on."}
        </EmptyState>
      </Panel>
    );
  }
  return (
    <Panel title="Visitors, last 7 days">
      <p className="text-4xl font-bold tabular-nums">{analytics.views.toLocaleString("en-IN")}</p>
      <p className="text-[15px] text-muted">page views. Visitors, counted once a day: {analytics.dailyVisitors.toLocaleString("en-IN")}</p>
      <CountList title="Most read pages" rows={analytics.topPages.map((row) => ({ label: row.path === "/" ? "Home page" : row.path, views: row.views }))} />
      <CountList title="Came from" rows={analytics.topReferrers.map((row) => ({ label: row.referrer, views: row.views }))} />
    </Panel>
  );
}

function CountList({ title, rows }: { title: string; rows: { label: string; views: number }[] }) {
  if (rows.length === 0) return null;
  return (
    <>
      <h3 className="mt-4 border-t border-border pt-3 font-semibold">{title}</h3>
      <ul className="mt-1 text-[15px]">
        {rows.map((row) => <li key={row.label} className="flex justify-between gap-3 py-1"><span className="min-w-0 truncate">{row.label}</span><span className="tabular-nums text-muted">{row.views}</span></li>)}
      </ul>
    </>
  );
}
