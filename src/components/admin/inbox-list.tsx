"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/admin/admin-modal";
import { StatusPill } from "@/components/admin/status-pill";
import { Button, EmptyState, Notice } from "@/components/admin/ui";
import { cms } from "@/lib/admin/client";
import { istDateTime } from "@/lib/admin/time";

export type InboxKind = "submissions" | "comments" | "contact";

export interface InboxItem {
  id: string;
  name: string;
  status: string;
  message?: string;
  description?: string;
  contact?: string;
  email?: string;
  department?: string;
  location?: string;
  category?: string;
  mediaUrl?: string | null;
  source?: string;
  createdAt?: string;
  submittedAt?: string;
  story?: { id: string; title: string } | null;
}

const ACTIONS: Record<InboxKind, { status: string; label: string }[]> = {
  comments: [{ status: "APPROVED", label: "Approve" }, { status: "REJECTED", label: "Reject" }],
  submissions: [{ status: "REVIEWED", label: "Mark as read" }, { status: "PUBLISHED", label: "Show on website" }, { status: "REJECTED", label: "Reject" }],
  contact: [{ status: "RESOLVED", label: "Mark as done" }, { status: "SPAM", label: "Spam" }],
};

export function InboxList({ kind, items }: { kind: InboxKind; items: InboxItem[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<InboxItem | null>(null);

  async function run(item: InboxItem, status?: string) {
    setBusy(item.id);
    setError("");
    try {
      await (status ? cms(`${kind}/${item.id}`, "PATCH", { status }) : cms(`${kind}/${item.id}`, "DELETE"));
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
    setDeleting(null);
    setBusy("");
  }

  if (items.length === 0) return <EmptyState title="All done">Nothing is waiting here.</EmptyState>;

  return (
    <div className="space-y-3">
      {error && <Notice>{error}</Notice>}
      {items.map((item) => (
        <article key={item.id} className="rounded-md border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="font-bold">{item.name}</h2>
            <StatusPill status={item.status} />
            <span className="text-[15px] text-muted">{istDateTime(item.createdAt ?? item.submittedAt ?? "")}</span>
          </div>
          <p className="mt-1 break-words text-[15px] text-muted">
            {[item.contact, item.email, item.location, item.category, item.department].filter(Boolean).join(", ")}
            {item.story && <>On: {item.story.title}</>}
          </p>
          <p className="mt-3 whitespace-pre-line break-words">{item.message ?? item.description}</p>
          {item.mediaUrl && /^https?:/.test(item.mediaUrl) && (
            <a href={item.mediaUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-semibold text-accent underline underline-offset-4">Open the attached photo or video</a>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {ACTIONS[kind]
              .filter((action) => action.status !== item.status && !(action.status === "PUBLISHED" && item.source === "NEWS_TIP"))
              .map((action, i) => (
                <Button key={action.status} variant={i === 0 ? "primary" : "secondary"} disabled={busy === item.id} onClick={() => run(item, action.status)}>{action.label}</Button>
              ))}
            <Button variant="ghost" disabled={busy === item.id} onClick={() => setDeleting(item)}>Delete</Button>
          </div>
        </article>
      ))}
      <ConfirmDialog open={deleting !== null} busy={Boolean(busy)} title="Delete this message?" confirmLabel="Delete" onConfirm={() => deleting && run(deleting)} onClose={() => setDeleting(null)}>
        The message from {deleting?.name} will be removed for good.
      </ConfirmDialog>
    </div>
  );
}
