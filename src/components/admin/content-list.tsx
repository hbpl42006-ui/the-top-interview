"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImageOff } from "lucide-react";
import { ConfirmDialog } from "@/components/admin/admin-modal";
import { StatusPill } from "@/components/admin/status-pill";
import { Button, EmptyState, Notice, Select } from "@/components/admin/ui";
import { usePanel } from "@/components/admin/panel-context";
import { cms } from "@/lib/admin/client";
import { istDateTime } from "@/lib/admin/time";
import { STORY_TYPES, type Named, type StoryRow } from "@/lib/admin/types";

type BulkAction = "publish" | "unpublish" | "archive" | "category";
interface BulkResult { done: string[]; failed: { id: string; title: string; reason: string }[] }
const QUESTIONS: Record<BulkAction, { title: string; text: string; button: string }> = {
  publish: { title: "Publish these stories?", text: "They go on the website right away.", button: "Publish" },
  unpublish: { title: "Take these stories off the website?", text: "They become drafts again. Nothing is deleted.", button: "Unpublish" },
  archive: { title: "Archive these stories?", text: "They leave the website and move to Archived. You can bring them back.", button: "Archive" },
  category: { title: "Change the category?", text: "All chosen stories move to this category.", button: "Change category" },
};
const count = (n: number) => (n === 1 ? "1 story" : `${n} stories`);

export function ContentList({ rows, total, filtered, inTrash, categories, canPublish, canWrite }: { rows: StoryRow[]; total: number; filtered: boolean; inTrash: boolean; categories: Named[]; canPublish: boolean; canWrite: boolean }) {
  const router = useRouter();
  const { basePath } = usePanel();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [asking, setAsking] = useState<BulkAction | null>(null);
  const [categoryId, setCategoryId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<BulkResult | null>(null);
  const allSelected = rows.length > 0 && selected.size === rows.length;

  async function runBulk() {
    if (!asking) return;
    setBusy(true);
    setError("");
    try {
      setResult(await cms<BulkResult>("content/bulk", "POST", { ids: [...selected], action: asking, ...(asking === "category" ? { categoryId } : {}) }));
      setSelected(new Set());
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
    setAsking(null);
    setBusy(false);
  }

  async function restore(id: string) {
    setError("");
    try {
      await cms(`content/${id}/restore`, "POST");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (rows.length === 0) {
    if (inTrash) return <EmptyState title="The trash is empty" />;
    if (filtered) return <EmptyState title="No story matches">Try another word, or clear the filters.</EmptyState>;
    return (
      <EmptyState title="No stories yet">
        {canWrite ? <Link href={`${basePath}/content/new`} className="font-semibold text-accent underline underline-offset-4">Write the first one</Link> : "Stories show here once someone writes one."}
      </EmptyState>
    );
  }

  return (
    <div className="space-y-3">
      {error && <Notice>{error}</Notice>}
      {result && (
        <Notice tone={result.failed.length ? "info" : "success"}>
          {result.done.length > 0 && <p>Done for {count(result.done.length)}.</p>}
          {result.failed.length > 0 && (
            <>
              <p className="font-semibold">Not done for {count(result.failed.length)}:</p>
              <ul className="list-disc pl-5">{result.failed.map((row) => <li key={row.id}><Link href={`${basePath}/content/${row.id}`} className="font-semibold underline underline-offset-4">{row.title}</Link>: {row.reason}</li>)}</ul>
            </>
          )}
        </Notice>
      )}

      <div className="flex min-h-11 flex-wrap items-center gap-2">
        {canPublish && !inTrash && (
          <label className="mr-2 flex min-h-11 items-center gap-3 pl-3 text-[15px] font-semibold sm:pl-4">
            <input type="checkbox" checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(rows.map((row) => row.id)))} className="h-5 w-5 accent-brand" />
            {selected.size ? `${selected.size} chosen` : "Choose all"}
          </label>
        )}
        {selected.size > 0 ? (
          <>
            <Button variant="secondary" onClick={() => setAsking("publish")}>Publish</Button>
            <Button variant="secondary" onClick={() => setAsking("unpublish")}>Unpublish</Button>
            <Button variant="secondary" onClick={() => setAsking("archive")}>Archive</Button>
            <Button variant="secondary" onClick={() => setAsking("category")}>Change category</Button>
          </>
        ) : (
          <span className="text-[15px] text-muted">{count(total)}</span>
        )}
      </div>

      <ul className="divide-y divide-border rounded-md border border-border bg-surface">
        {rows.map((row) => (
          <li key={row.id} className="flex items-center gap-3 px-3 py-3 sm:gap-4 sm:px-4">
            {canPublish && !inTrash && (
              <input
                type="checkbox"
                aria-label={`Choose ${row.title || "Untitled"}`}
                checked={selected.has(row.id)}
                onChange={() => setSelected((old) => { const next = new Set(old); if (!next.delete(row.id)) next.add(row.id); return next; })}
                className="h-5 w-5 shrink-0 accent-brand"
              />
            )}
            {row.image ? (
              // eslint-disable-next-line @next/next/no-img-element -- any host is allowed in the admin
              <img src={row.image} alt="" loading="lazy" className="hidden aspect-video w-24 shrink-0 rounded-sm bg-surface-muted object-cover sm:block" />
            ) : (
              <span title="No image yet" className="hidden aspect-video w-24 shrink-0 items-center justify-center rounded-sm bg-surface-muted text-muted sm:flex"><ImageOff size={20} aria-label="No image yet" /></span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                {inTrash ? <p className="font-semibold">{row.title || "Untitled"}</p> : <Link href={`${basePath}/content/${row.id}`} className="line-clamp-2 break-words font-semibold leading-snug underline-offset-4 hover:underline">{row.title || row.titleHi || "Untitled"}</Link>}
                {!inTrash && <StatusPill status={row.displayStatus} />}
              </div>
              <p className="mt-1 text-[15px] text-muted">
                {[STORY_TYPES[row.type].label, row.category?.name, row.reporter?.name].filter(Boolean).join(", ")}
                <span className="block sm:inline sm:before:content-['_·_']">{row.status === "PUBLISHED" && row.publishedAt ? istDateTime(row.publishedAt) : `Edited ${istDateTime(row.updatedAt)}`}</span>
              </p>
            </div>
            {inTrash && row.canEdit && <Button variant="secondary" onClick={() => restore(row.id)}>Restore</Button>}
          </li>
        ))}
      </ul>

      <ConfirmDialog open={asking !== null} busy={busy || (asking === "category" && !categoryId)} title={asking ? QUESTIONS[asking].title : ""} confirmLabel={asking ? QUESTIONS[asking].button : ""} onConfirm={runBulk} onClose={() => setAsking(null)}>
        {asking && <p>{QUESTIONS[asking].text} You chose {count(selected.size)}.</p>}
        {asking === "category" && (
          <Select aria-label="New category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="mt-4">
            <option value="">Choose a category</option>
            {categories.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </Select>
        )}
      </ConfirmDialog>
    </div>
  );
}
