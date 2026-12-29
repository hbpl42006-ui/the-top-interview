"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/admin/admin-modal";
import { IconButton } from "@/components/admin/resource-manager";
import { EmptyState, Notice } from "@/components/admin/ui";
import { cms } from "@/lib/admin/client";

interface Row { id: string; title: string; subtitle: string }

export function ResourceListDelete({ endpoint, rows, emptyTitle, emptyText, question }: { endpoint: string; rows: Row[]; emptyTitle: string; emptyText: string; question: string }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    setError("");
    try {
      await cms(`${endpoint}/${deleting.id}`, "DELETE");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
    setDeleting(null);
    setBusy(false);
  }

  if (rows.length === 0) return <EmptyState title={emptyTitle}>{emptyText}</EmptyState>;
  return (
    <>
      {error && <Notice>{error}</Notice>}
      <ul className="divide-y divide-border rounded-md border border-border bg-surface">
        {rows.map((row) => (
          <li key={row.id} className="flex items-center gap-3 px-4 py-2">
            <div className="min-w-0 flex-1"><p className="break-all font-semibold">{row.title}</p><p className="text-[15px] text-muted">{row.subtitle}</p></div>
            <IconButton label={`Remove ${row.title}`} onClick={() => setDeleting(row)}><Trash2 size={17} /></IconButton>
          </li>
        ))}
      </ul>
      <ConfirmDialog open={deleting !== null} busy={busy} title={question} confirmLabel="Remove" onConfirm={remove} onClose={() => setDeleting(null)}><strong className="text-foreground">{deleting?.title}</strong></ConfirmDialog>
    </>
  );
}
