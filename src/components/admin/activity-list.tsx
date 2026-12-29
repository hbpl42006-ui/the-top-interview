import Link from "next/link";
import { EmptyState } from "@/components/admin/ui";
import { istDateTime } from "@/lib/admin/time";
import type { AuditRow } from "@/lib/admin/types";

const KINDS: Record<string, string> = { User: "user", Reporter: "reporter", Category: "category", State: "state", Comment: "comment by", NewsSubmission: "", ContactSubmission: "message from", NewsletterSubscriber: "", Advertisement: "advertisement", TeamMember: "team member", Video: "video", PodcastEpisode: "episode" };

export function ActivityList({ rows }: { rows: AuditRow[] }) {
  if (rows.length === 0) return <EmptyState title="No activity yet">When someone edits or publishes, it shows here.</EmptyState>;
  return (
    <ul className="divide-y divide-border">
      {rows.map((row) => (
        <li key={row.id} className="py-3 first:pt-0 last:pb-0">
          <p className="break-words">
            <span className="font-semibold">{row.userName}</span> {row.action} {KINDS[row.objectType]}{" "}
            {row.objectType === "Content" && row.action !== "deleted" ? <Link href={`/admin/content/${row.objectId}`} className="font-semibold underline decoration-border underline-offset-4 hover:decoration-current">{row.objectTitle || "Untitled"}</Link> : row.objectType === "NewsSubmission" ? <Link href={`/admin/submissions/${row.objectId}`} className="font-semibold underline decoration-border underline-offset-4 hover:decoration-current">{row.objectTitle}</Link> : <span className="font-semibold">{row.objectTitle}</span>}
          </p>
          <p className="text-[15px] text-muted">{istDateTime(row.createdAt)}{row.detail && row.action === "scheduled" && `. ${row.detail}`}</p>
        </li>
      ))}
    </ul>
  );
}
