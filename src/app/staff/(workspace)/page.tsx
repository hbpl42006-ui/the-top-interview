import Link from "next/link";
import { ArrowRight, Inbox, PenLine } from "lucide-react";
import { StatusPill } from "@/components/admin/status-pill";
import { EmptyState, Panel } from "@/components/admin/ui";
import { StaffMain, StaffTopbar } from "@/components/staff/staff-topbar";
import { can } from "@/lib/admin/roles";
import { requireStaff, staffGet } from "@/lib/admin/server";
import { istDateTime } from "@/lib/admin/time";
import { STORY_TYPES, type StoryType } from "@/lib/admin/types";

interface QueueItem {
  id: string;
  type: StoryType;
  title: string;
  displayStatus: string;
  updatedAt: string;
  reporter: string;
}

interface StaffDashboard {
  tiles?: {
    drafts: number;
    inReview: number;
    scheduledToday: number;
    publishedThisWeek: number;
    weekStart: string;
  };
  queue?: {
    count: number;
    items: QueueItem[];
  };
  submissions?: number;
}

export default async function StaffDashboardPage() {
  const { user, role } = await requireStaff();
  const data = await staffGet<StaffDashboard>("dashboard/");
  const canWrite = can(role, "content.write");
  const canPublish = can(role, "content.publish");
  const canReviewSubs = can(role, "submissions");

  const tiles = [
    {
      label: "My drafts",
      value: data.tiles?.drafts ?? 0,
      caption: "Saved and not yet sent",
      href: "/staff/content?status=DRAFT",
    },
    {
      label: "Need review",
      value: data.tiles?.inReview ?? 0,
      caption: canPublish ? "Stories waiting for an editor" : "Stories sent for review",
      href: "/staff/content?status=IN_REVIEW",
    },
    {
      label: "Scheduled today",
      value: data.tiles?.scheduledToday ?? 0,
      caption: "Queued to publish today",
      href: "/staff/content?status=SCHEDULED",
    },
    {
      label: "Published this week",
      value: data.tiles?.publishedThisWeek ?? 0,
      caption: "Live since Monday",
      href: "/staff/content?status=PUBLISHED",
    },
  ];

  const shortcuts = [
    {
      step: "01",
      title: "Write and save a draft",
      hint: "Start a news story, ground report, or interview.",
      href: canWrite ? "/staff/content/new" : "/staff/content",
    },
    {
      step: "02",
      title: "Attach and check media",
      hint: "Upload photos safely and add clear alt text.",
      href: can(role, "library") ? "/staff/media" : "/staff/content",
    },
    {
      step: "03",
      title: canPublish ? "Review and publish" : "Submit for review",
      hint: canPublish
        ? "Verify drafts and send finished stories live."
        : "Send your completed draft to an editor.",
      href: canPublish ? "/staff/content?status=IN_REVIEW" : "/staff/content?status=DRAFT",
    },
  ];

  const queueItems = data.queue?.items ?? [];

  return (
    <>
      <StaffTopbar title="Dashboard" />
      <StaffMain>
        {/* Hero Banner (HBPL staff workspace style) */}
        <section className="dark rounded-md bg-ink p-6 text-white sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-marigold">
            The Top Interview Staff
          </p>
          <h2 className="headline mt-2 text-3xl text-white sm:text-4xl">
            Staff workspace
          </h2>
          <p className="mt-2 max-w-2xl text-[15px] text-white/75 sm:text-base">
            Welcome back, {user.name?.split(" ")[0] || "team"}. Draft stories, manage checked media, and handle reader submissions in one place.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {canWrite && (
              <Link
                href="/staff/content/new"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-sm bg-marigold px-5 text-[15px] font-bold text-ink transition hover:brightness-95"
              >
                <PenLine size={18} aria-hidden />
                Write a story
              </Link>
            )}
            {canReviewSubs && (
              <Link
                href="/staff/submissions"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-sm border border-white/30 px-5 text-[15px] font-semibold text-white transition hover:bg-white/10"
              >
                <Inbox size={18} aria-hidden />
                Review submissions
                {typeof data.submissions === "number" && data.submissions > 0 && (
                  <span className="ml-1 rounded-sm bg-white/15 px-1.5 py-0.5 text-xs font-bold tabular-nums">
                    {data.submissions}
                  </span>
                )}
              </Link>
            )}
          </div>
        </section>

        {/* Four stat tiles */}
        <section aria-label="Workspace summary" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {tiles.map((tile) => (
            <Link
              key={tile.label}
              href={tile.href}
              className="group rounded-md border border-border bg-surface p-4 transition hover:border-marigold sm:p-5"
            >
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                {tile.label}
              </p>
              <p className="mt-2 text-3xl font-bold tabular-nums text-foreground sm:text-4xl">
                {tile.value}
              </p>
              <p className="mt-1 text-sm text-muted group-hover:text-foreground">
                {tile.caption}
              </p>
            </Link>
          ))}
        </section>

        {/* Review queue & Workflow shortcuts */}
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <Panel
            title={data.queue?.count ? `Review queue (${data.queue.count})` : "Review queue"}
            action={
              (data.queue?.count ?? 0) > 0 && (
                <Link
                  href={canPublish ? "/staff/content?status=IN_REVIEW" : "/staff/content"}
                  className="shrink-0 text-[15px] font-semibold text-accent underline-offset-4 hover:underline"
                >
                  See all
                </Link>
              )
            }
          >
            {queueItems.length === 0 ? (
              <EmptyState title="Queue is clear">
                {canPublish
                  ? "No stories are waiting for review right now."
                  : "No drafts or pending stories yet. Press Write a story to begin."}
              </EmptyState>
            ) : (
              <ul className="-mb-2 divide-y divide-border">
                {queueItems.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/staff/content/${item.id}`}
                      className="group flex flex-wrap items-start justify-between gap-3 py-3.5 transition hover:opacity-90 sm:flex-nowrap sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 break-words font-semibold text-foreground group-hover:underline group-hover:underline-offset-4">
                          {item.title || "Untitled"}
                        </p>
                        <p className="mt-0.5 text-sm text-muted">
                          {[item.reporter || "Unassigned", STORY_TYPES[item.type]?.label ?? item.type, istDateTime(item.updatedAt)]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <StatusPill status={item.displayStatus} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Workflow shortcuts">
            <ol className="divide-y divide-border">
              {shortcuts.map((item) => (
                <li key={item.step}>
                  <Link
                    href={item.href}
                    className="group flex items-start gap-4 py-3.5 transition first:pt-1 last:pb-1"
                  >
                    <span className="mt-0.5 shrink-0 font-serif text-lg font-bold tabular-nums text-accent">
                      {item.step}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-foreground group-hover:underline group-hover:underline-offset-4">
                        {item.title}
                      </span>
                      <span className="block text-sm text-muted">{item.hint}</span>
                    </span>
                    <ArrowRight
                      size={18}
                      aria-hidden
                      className="mt-1 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-accent"
                    />
                  </Link>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </StaffMain>
    </>
  );
}
