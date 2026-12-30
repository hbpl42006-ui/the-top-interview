"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Paperclip } from "lucide-react";
import { usePanel } from "@/components/admin/panel-context";
import { ConfirmDialog } from "@/components/admin/admin-modal";
import { StatusPill } from "@/components/admin/status-pill";
import { Button, EmptyState, Field, Notice, Select } from "@/components/admin/ui";
import { cms } from "@/lib/admin/client";
import { REJECT_REASONS, timeSince, type SubmissionRow } from "@/lib/admin/submissions";
import type { Named } from "@/lib/admin/types";
import { cn, textLang } from "@/lib/utils";

type BulkAction = "spam" | "reject" | "assign";
interface BulkResult { done: string[]; failed: { id: string; title: string; reason: string }[] }
const count = (n: number) => (n === 1 ? "1 submission" : `${n} submissions`);
const TITLES: Record<BulkAction, [title: string, button: string]> = {
  spam: ["Mark these as spam?", "Mark as spam"],
  reject: ["Reject these submissions?", "Reject"],
  assign: ["Give these to a reporter", "Assign"],
};
const TAG = "rounded-sm px-1.5 py-0.5 text-sm font-semibold";
const COLUMNS = "md:grid md:grid-cols-[minmax(0,1fr)_9rem_9rem_3rem_7.5rem_7.5rem] md:items-start md:gap-4";

export function SubmissionList({ rows, now, total, empty, people, canReject, canAssign }: { rows: SubmissionRow[]; now: number; total: number; empty: string; people: Named[]; canReject: boolean; canAssign: boolean }) {
  const router = useRouter();
  const { basePath } = usePanel();
  const list = useRef<HTMLUListElement>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [asking, setAsking] = useState<BulkAction | null>(null);
  const [reason, setReason] = useState("");
  const [person, setPerson] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<BulkResult | null>(null);

  useEffect(() => {
    // J and K move between rows. Enter opens the row, because the focus is on its link.
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector("dialog[open]")) return;
      if (event.target instanceof HTMLElement && event.target.matches("input:not([type=checkbox]), textarea, select")) return;
      const step = { j: 1, k: -1 }[event.key.toLowerCase()];
      if (!step) return;
      const links = [...(list.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])];
      const current = links.findIndex((link) => link.closest("li")?.contains(document.activeElement));
      const next = links[Math.min(links.length - 1, Math.max(0, current + step))];
      event.preventDefault();
      next?.focus();
      next?.scrollIntoView({ block: "nearest" });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function runBulk() {
    if (!asking) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      setResult(await cms<BulkResult>("submissions/bulk", "POST", { ids: [...selected], action: asking, reason, assignedToId: person }));
      setSelected(new Set());
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
    setAsking(null);
    setBusy(false);
  }

  const outcome = (
    <>
      {error && <Notice>{error}</Notice>}
      {result && (
        <Notice tone={result.failed.length ? "info" : "success"}>
          {result.done.length > 0 && <p>Done for {count(result.done.length)}.</p>}
          {result.failed.map((row) => <p key={row.id}>{row.title}: {row.reason}</p>)}
        </Notice>
      )}
    </>
  );
  if (rows.length === 0) return <div className="space-y-3">{outcome}<EmptyState title={empty} /></div>;

  const allSelected = selected.size === rows.length;
  return (
    <div className="space-y-3">
      {outcome}
      <div className="flex min-h-11 flex-wrap items-center gap-2">
        {canReject && (
          <label className="mr-2 flex min-h-11 items-center gap-3 pl-3 text-[15px] font-semibold sm:pl-4">
            <input type="checkbox" checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(rows.map((row) => row.id)))} className="h-5 w-5 accent-brand" />
            {selected.size ? `${selected.size} chosen` : "Choose all"}
          </label>
        )}
        {selected.size > 0 ? (
          <>
            <Button variant="secondary" onClick={() => setAsking("spam")}>Mark as spam</Button>
            <Button variant="secondary" onClick={() => setAsking("reject")}>Reject</Button>
            {canAssign && <Button variant="secondary" onClick={() => setAsking("assign")}>Assign to reporter</Button>}
          </>
        ) : (
          <span className="text-[15px] text-muted">{count(total)}<span className="hidden lg:inline">. Press J and K to move, Enter to open.</span></span>
        )}
      </div>

      <div className="rounded-md border border-border bg-surface">
        <div aria-hidden className={cn("hidden border-b border-border py-2.5 pr-4 text-sm font-semibold text-muted", canReject ? "pl-[3.25rem]" : "pl-4", COLUMNS)}>
          <span>Message</span><span>Place</span><span>Category</span><span>Files</span><span>Status</span><span>Received</span>
        </div>
        <ul ref={list} className="divide-y divide-border">
          {rows.map((row) => (
            <li key={row.id} className="flex items-start gap-3 px-3 py-3 transition focus-within:bg-surface-muted hover:bg-surface-muted/60 sm:gap-4 sm:px-4">
              {canReject && (
                <input
                  type="checkbox"
                  aria-label={`Choose submission ${row.ref}`}
                  checked={selected.has(row.id)}
                  onChange={() => setSelected((old) => { const next = new Set(old); if (!next.delete(row.id)) next.add(row.id); return next; })}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
                />
              )}
              <div className={cn("min-w-0 flex-1", COLUMNS)}>
                <div className="min-w-0">
                  <Link data-row href={`${basePath}/submissions/${row.id}`} lang={textLang(row.preview)} className="line-clamp-2 break-words font-semibold leading-snug underline-offset-4 hover:underline">{row.preview || "No text"}</Link>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-sm text-muted empty:hidden">
                    {row.replyWaiting && <span className={cn(TAG, "bg-green-600/10 text-green-800 dark:text-green-300")}>Sender replied</span>}
                    {row.duplicateOf && <span className={cn(TAG, "bg-marigold/20 text-foreground")}>Possible duplicate of #{row.duplicateOf.ref}</span>}
                    {row.wasPublic && row.status !== "PUBLISHED" && <span className={cn(TAG, "bg-marigold/20 text-foreground")}>Was public before checks</span>}
                    {row.flags.map((flag) => <span key={flag.key} className={cn(TAG, "bg-surface-muted")}>{flag.label}</span>)}
                    {row.assignedTo && <span>With {row.assignedTo.name}</span>}
                  </div>
                </div>
                <p className="mt-2 break-words text-[15px] text-muted md:mt-0">{row.location}<span className="md:hidden">, {row.category}</span></p>
                <p className="hidden break-words text-[15px] text-muted md:block">{row.category}</p>
                <div className="mt-2 flex flex-wrap items-center gap-3 md:contents">
                  <span className="inline-flex items-center gap-1 text-[15px] tabular-nums text-muted" title="Photos and videos"><Paperclip size={16} aria-hidden />{row.mediaCount}<span className="sr-only"> files</span></span>
                  <span><StatusPill status={row.status} /></span>
                  <time dateTime={row.submittedAt} className="text-[15px] text-muted">{timeSince(row.submittedAt, now)}</time>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <ConfirmDialog
        open={asking !== null}
        busy={busy || (asking === "reject" && !reason) || (asking === "assign" && !person)}
        title={asking ? TITLES[asking][0] : ""}
        confirmLabel={asking ? TITLES[asking][1] : ""}
        onConfirm={runBulk}
        onClose={() => setAsking(null)}
      >
        <p>You chose {count(selected.size)}.{asking !== "assign" && " They move to Rejected. Nothing is deleted now, but their photos and videos are deleted after 90 days."}</p>
        {asking === "reject" && <div className="mt-4 text-foreground"><Field label="Reason" htmlFor="bulk-reason"><ReasonSelect id="bulk-reason" value={reason} onChange={setReason} /></Field></div>}
        {asking === "assign" && (
          <div className="mt-4 text-foreground">
            <Field label="Reporter" htmlFor="bulk-person" hint="Reporters do not see the sender's phone number or email.">
              <Select id="bulk-person" value={person} onChange={(event) => setPerson(event.target.value)}>
                <option value="">Choose a person</option>
                {people.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
              </Select>
            </Field>
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}

export function ReasonSelect({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  return (
    <Select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">Choose a reason</option>
      {Object.entries(REJECT_REASONS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </Select>
  );
}
