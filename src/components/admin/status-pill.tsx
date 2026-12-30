import { cn } from "@/lib/utils";
import { STATUS_LABELS } from "@/lib/admin/types";

const GREEN = "bg-green-600/10 text-green-800 dark:text-green-300";
const AMBER = "bg-amber-500/15 text-amber-800 dark:text-amber-300";
const BLUE = "bg-blue-500/10 text-blue-800 dark:text-blue-300";
const RED = "bg-brand/10 text-brand dark:text-brand-light";

const STYLES: Record<string, string> = {
  PUBLISHED: GREEN,
  APPROVED: GREEN,
  RESOLVED: GREEN,
  ACTIVE: GREEN,
  DRAFT: AMBER,
  PENDING: AMBER,
  IN_REVIEW: BLUE,
  REVIEWED: BLUE,
  SCHEDULED: "bg-violet-500/10 text-violet-800 dark:text-violet-300",
  NEW: AMBER,
  NEEDS_INFO: "bg-violet-500/10 text-violet-800 dark:text-violet-300",
  UNDER_REVIEW: BLUE,
  VERIFIED: GREEN,
  REJECTED: RED,
  LOCKED: RED,
  SPAM: RED,
};

const LABELS: Record<string, string> = { ...STATUS_LABELS, PENDING: "Waiting", UNPUBLISHED: "Hidden", ACTIVE: "Active", INACTIVE: "Off", LOCKED: "Locked", NEEDS_INFO: "Needs info", UNDER_REVIEW: "Under review" };

export function StatusPill({ status }: { status: string }) {
  const label = LABELS[status] ?? status.charAt(0) + status.slice(1).toLowerCase();
  return (
    <span className={cn("inline-flex shrink-0 items-center whitespace-nowrap rounded-sm px-2 py-0.5 text-sm font-semibold", STYLES[status] ?? "bg-surface-muted text-muted")}>
      {label}
    </span>
  );
}
