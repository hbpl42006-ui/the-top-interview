"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Mail, MessageCircle, Phone, PenLine } from "lucide-react";
import { MediaViewer } from "@/components/admin/submissions/media-viewer";
import { ReasonSelect } from "@/components/admin/submissions/submission-list";
import { StatusPill } from "@/components/admin/status-pill";
import { Button, buttonClass, Field, Notice, Panel, Select, Textarea } from "@/components/admin/ui";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { usePanel } from "@/components/admin/panel-context";
import { cms, CmsError } from "@/lib/admin/client";
import { REJECT_REASONS, SUBMISSION_TABS, type Submission } from "@/lib/admin/submissions";
import { istDateTime } from "@/lib/admin/time";
import type { Named } from "@/lib/admin/types";
import { textLang } from "@/lib/utils";

const statusLabel = (status: string) => SUBMISSION_TABS.find((tab) => tab.key === status)?.label ?? status;

export function SubmissionReview({ submission: initial, people, canReject }: { submission: Submission; people: Named[]; canReject: boolean }) {
  const router = useRouter();
  const { basePath } = usePanel();
  const [item, setItem] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<CmsError | null>(null);
  const [notice, setNotice] = useState("");
  const refreshedAt = useRef(0);

  /** Every change answers with the whole submission, so the page always shows what is saved. */
  async function run(path: string, method: string, body: unknown, done = ""): Promise<boolean> {
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      setItem(await cms<Submission>(`submissions/${item.id}${path}`, method, body));
      setNotice(done);
      return true;
    } catch (err) {
      setError(err as CmsError);
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** File links stop working after 10 minutes. Ask for new ones, but not again and again for a broken file. */
  async function renewLinks() {
    if (Date.now() - refreshedAt.current < 60000) return;
    refreshedAt.current = Date.now();
    const fresh = await cms<Submission>(`submissions/${item.id}`).catch(() => null);
    if (fresh) setItem(fresh);
  }

  async function createArticle(mediaIds: string[]) {
    setBusy(true);
    setError(null);
    try {
      const { id } = await cms<{ id: string }>(`submissions/${item.id}/article`, "POST", { mediaIds });
      router.push(`${basePath}/content/${id}`);
    } catch (err) {
      setError(err as CmsError);
      setBusy(false);
    }
  }

  return (
    <>
      <header className="sticky top-0 z-30 flex min-h-16 items-center gap-2 border-b border-border bg-surface px-2 py-2 sm:gap-3 sm:px-6">
        <Link href={`${basePath}/submissions`} aria-label="Back to submissions" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm transition hover:bg-surface-muted"><ArrowLeft size={21} /></Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-bold leading-tight">Submission #{item.ref}</h1>
          <p className="truncate text-sm leading-tight text-muted">{item.location}, {istDateTime(item.submittedAt)}</p>
        </div>
        <StatusPill status={item.status} />
        <div className="hidden sm:block"><ThemeToggle /></div>
      </header>

      <main id="main-content" className="min-w-0 flex-1 p-4 pb-28 sm:p-6 sm:pb-28 lg:pb-10">
        <div className="mb-4 space-y-3 empty:hidden">
          {error && <Notice>{error.message}</Notice>}
          {notice && <Notice tone="success">{notice}</Notice>}
          {item.replyWaiting && <Notice tone="success">The sender replied. Read the answer under Messages, then move this to Under review.</Notice>}
          {item.wasPublic && item.status !== "PUBLISHED" && <Notice tone="info">This was shown on the website before these checks existed. It is not public now. Check it like a new submission.</Notice>}
          {item.duplicateOf && <Notice tone="info">Possible duplicate of <Link href={`${basePath}/submissions/${item.duplicateOf.id}`} className="font-semibold underline underline-offset-4">#{item.duplicateOf.ref}</Link>.</Notice>}
          {item.isLikelySpam && item.status === "NEW" && (
            <Notice tone="info">
              This looks like spam: {item.flags.filter((flag) => flag.key !== "accusation").map((flag) => flag.label.toLowerCase()).join(", ")}.{" "}
              {canReject && <button type="button" disabled={busy} onClick={() => run("", "PATCH", { notSpam: true }, "Moved to New.")} className="font-semibold underline underline-offset-4">This is not spam</button>}
            </Notice>
          )}
        </div>

        <div className="grid min-w-0 items-start gap-6 lg:grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem]">
          <div className="min-w-0 space-y-6">
            <Panel title="What the reader wrote">
              <p lang={textLang(item.description)} className="whitespace-pre-line break-words text-lg leading-relaxed">{item.description}</p>
              <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 border-t border-border pt-4 text-[15px]">
                <dt className="text-muted">Place</dt><dd className="break-words">{item.location}</dd>
                <dt className="text-muted">Category</dt><dd>{item.category}</dd>
                <dt className="text-muted">Name on the website</dt><dd className="break-words">{item.creditName ? item.sender.name : "Citizen reporter (the sender did not agree to be named)"}</dd>
                <dt className="text-muted">Confirmed as true</dt><dd>{item.consentAt ? istDateTime(item.consentAt) : "Not asked at that time"}</dd>
              </dl>
            </Panel>
            <MediaViewer submission={item} onExpired={renewLinks} />
            <Messages item={item} />
          </div>

          <div className="min-w-0 space-y-6 lg:row-span-2">
            {item.status === "VERIFIED" && item.canVerify && !item.article && <CreateArticle item={item} busy={busy} onCreate={createArticle} />}
            {item.article && (
              <Panel title="Article" action={<StatusPill status={item.article.displayStatus} />}>
                <p className="break-words font-semibold">{item.article.title || "No title yet"}</p>
                {item.status !== "PUBLISHED" && <p className="mt-1 text-[15px] text-muted">This submission becomes Published when the article goes live.</p>}
                <Link href={`${basePath}/content/${item.article.id}`} className={buttonClass("secondary", "mt-3")}><PenLine size={18} aria-hidden /> Open the article</Link>
              </Panel>
            )}
            {item.nextStatuses.length > 0 && <StatusForm key={item.status} item={item} busy={busy} onSave={(body, done) => run("/status", "POST", body, done)} />}
            {!["NEW", "REJECTED"].includes(item.status) && <Checklist item={item} busy={busy} onChange={(key, value) => run("/checklist", "PATCH", { key, value })} />}
            <Sender item={item} />
            <Desk key={item.id} item={item} people={people} busy={busy} onSave={(body, done) => run("", "PATCH", body, done)} />
          </div>

          {/* On a phone the next step comes before the history. */}
          <div className="min-w-0"><History item={item} /></div>
        </div>
      </main>
    </>
  );
}

function StatusForm({ item, busy, onSave }: { item: Submission; busy: boolean; onSave: (body: unknown, done: string) => Promise<boolean> }) {
  const [to, setTo] = useState<string>(item.status === "VERIFIED" ? "" : item.nextStatuses[0]);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const asks = to === "NEEDS_INFO";
  const rejects = to === "REJECTED";
  const blocked = to === "VERIFIED" && item.missing.length > 0;
  return (
    <Panel title="Next step">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void onSave({ status: to, ...(rejects ? { reason } : {}), ...(asks || rejects ? { message } : {}) }, `Moved to ${statusLabel(to)}.`);
        }}
      >
        <Field label="Move to" htmlFor="next-status">
          <Select id="next-status" value={to} onChange={(event) => setTo(event.target.value)}>
            {item.status === "VERIFIED" && <option value="">Choose a status</option>}
            {item.nextStatuses.map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}
          </Select>
        </Field>
        {rejects && <Field label="Reason" htmlFor="reject-reason" required><ReasonSelect id="reject-reason" value={reason} onChange={setReason} /></Field>}
        {(asks || rejects) && (
          <Field label={asks ? "What do you need from the sender?" : "Note to the sender (optional)"} htmlFor="sender-message" required={asks} hint={asks ? "They also get a private link to answer and add photos." : "Leave this empty to say nothing to them."}>
            <Textarea id="sender-message" rows={4} maxLength={2000} lang={textLang(message)} value={message} onChange={(event) => setMessage(event.target.value)} />
          </Field>
        )}
        {blocked && <p className="text-[15px] text-muted">Finish the checklist below first. {item.missing.length === 1 ? "1 point is" : `${item.missing.length} points are`} left.</p>}
        <Button type="submit" disabled={busy || !to || blocked || (rejects && !reason) || (asks && message.trim().length < 5)} className="w-full">{asks ? "Ask the sender" : rejects ? "Reject" : to === "VERIFIED" ? "Mark as verified" : to === "UNDER_REVIEW" ? (item.status === "NEW" ? "Start the review" : "Move to Under review") : "Save"}</Button>
      </form>
    </Panel>
  );
}

function Checklist({ item, busy, onChange }: { item: Submission; busy: boolean; onChange: (key: string, value: boolean | string) => void }) {
  const open = item.status === "UNDER_REVIEW";
  const named = item.checklist.namesSomeone;
  const row = (check: Submission["checklist"]["items"][number]) => (
    <li key={check.key}>
      <label className="flex items-start gap-3 py-2">
        <input type="checkbox" checked={check.done} disabled={!open || busy || !check.canTick} onChange={(event) => onChange(check.key, event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand" />
        <span className="min-w-0">
          <span className="block font-semibold leading-snug">{check.label}</span>
          {check.hint && <span className="block text-sm text-muted">{check.hint}</span>}
          {check.done && check.at ? <span className="block text-sm text-muted">{check.by}, {istDateTime(check.at)}</span> : !check.canTick && !check.hint && <span className="block text-sm text-muted">Only an editor can tick this</span>}
        </span>
      </label>
    </li>
  );
  return (
    <Panel title="Checks before publishing">
      {!open && <p className="mb-2 text-[15px] text-muted">{item.status === "NEEDS_INFO" ? "Move this back to Under review to change the checks." : "The checks are locked now. Move this back to Under review to change them."}</p>}
      <ul>{item.checklist.items.filter((check) => !check.ifNamed).map(row)}</ul>
      <fieldset className="mt-2 border-t border-border pt-4">
        <legend className="sr-only">Accusation</legend>
        <p className="font-semibold leading-snug">Does it accuse a named person or an organisation?</p>
        {item.flags.some((flag) => flag.key === "accusation") && <p className="mt-1 text-sm text-muted">The text has words that are often part of an accusation. Read it with care.</p>}
        <div className="mt-1 flex gap-6">
          {(["yes", "no"] as const).map((value) => (
            <label key={value} className="flex min-h-11 items-center gap-2.5"><input type="radio" name="names-someone" checked={named === value} disabled={!open || busy} onChange={() => onChange("namesSomeone", value)} className="h-5 w-5 accent-brand" /> {value === "yes" ? "Yes" : "No"}</label>
          ))}
        </div>
        {named === "yes" && <ul>{item.checklist.items.filter((check) => check.ifNamed).map(row)}</ul>}
      </fieldset>
      <p className="mt-3 border-t border-border pt-3 text-sm text-muted">This is an editorial review, not legal advice. Ask a lawyer when a story could harm someone&apos;s reputation.</p>
    </Panel>
  );
}

function CreateArticle({ item, busy, onCreate }: { item: Submission; busy: boolean; onCreate: (mediaIds: string[]) => void }) {
  const usable = item.media.filter((file) => file.canUse);
  const [chosen, setChosen] = useState(() => new Set(usable.map((file) => file.id)));
  return (
    <Panel title="Create the article">
      <p className="text-[15px] text-muted">You write the title and the story. The reader&apos;s text shows beside the editor. Nothing is public until you publish the article.</p>
      {usable.length > 0 ? (
        <fieldset className="mt-4">
          <legend className="text-[15px] font-semibold">Photos and videos to use</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {usable.map((file, i) => (
              <label key={file.id} className="relative block aspect-square overflow-hidden rounded-sm bg-black has-checked:outline-2 has-checked:outline-offset-2 has-checked:outline-accent">
                {/* eslint-disable-next-line @next/next/no-img-element -- a private link that works for 10 minutes */}
                {file.isVideo ? <video src={file.previewUrl ?? undefined} preload="metadata" muted className="h-full w-full object-cover" /> : <img src={file.previewUrl ?? undefined} alt="" className="h-full w-full object-cover" />}
                <input type="checkbox" aria-label={`Use file ${i + 1}`} checked={chosen.has(file.id)} onChange={() => setChosen((old) => { const next = new Set(old); if (!next.delete(file.id)) next.add(file.id); return next; })} className="absolute left-2 top-2 h-5 w-5 accent-brand" />
              </label>
            ))}
          </div>
          <p className="mt-2 text-sm text-muted">The copies do not contain the camera&apos;s date, place or model.</p>
        </fieldset>
      ) : <p className="mt-3 text-[15px]">There is no file that can be used directly. You can add a photo in the editor.</p>}
      <Button className="mt-4 w-full" disabled={busy} onClick={() => onCreate([...chosen])}>Create article from submission</Button>
    </Panel>
  );
}

function Sender({ item }: { item: Submission }) {
  const { sender } = item;
  if (sender.contact === null) return <Panel title="Sender"><p className="break-words font-semibold">{sender.name}</p><p className="mt-1 text-[15px] text-muted">Only editors see contact details. Choose Needs info under Next step to ask the sender something.</p></Panel>;
  return (
    <Panel title="Sender">
      <p className="break-words font-semibold">{sender.name}</p>
      <p className="break-words text-[15px] text-muted">{sender.contact}</p>
      <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
        {sender.phone && <a href={`tel:${sender.phone}`} className={buttonClass("secondary")}><Phone size={18} aria-hidden /> Call</a>}
        {sender.whatsapp && <a href={sender.whatsapp} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}><MessageCircle size={18} aria-hidden /> WhatsApp</a>}
        {sender.email && <a href={`mailto:${sender.email}`} className={buttonClass("secondary")}><Mail size={18} aria-hidden /> Email</a>}
      </div>
      <p className="mt-3 text-sm text-muted">Private. Never put this in a story{item.creditName ? ", except the name, which the sender agreed to." : "."}</p>
    </Panel>
  );
}

function Desk({ item, people, busy, onSave }: { item: Submission; people: Named[]; busy: boolean; onSave: (body: unknown, done: string) => void }) {
  const [note, setNote] = useState(item.editorNote);
  return (
    <Panel title="For the team">
      <div className="space-y-4">
        {item.canVerify ? (
          <Field label="Reporter" htmlFor="assigned-to" hint="A reporter sees this submission, but not the contact details.">
            <Select id="assigned-to" value={item.assignedTo?.id ?? ""} disabled={busy} onChange={(event) => onSave({ assignedToId: event.target.value }, event.target.value ? "Assigned." : "Not assigned to anyone now.")}>
              <option value="">Nobody</option>
              {(item.assignedTo && !people.some((row) => row.id === item.assignedTo?.id) ? [item.assignedTo, ...people] : people).map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </Select>
          </Field>
        ) : item.assignedTo && <p className="text-[15px]">With {item.assignedTo.name}</p>}
        <Field label="Notes" htmlFor="editor-note" hint="Only the team sees this.">
          <Textarea id="editor-note" rows={3} maxLength={5000} lang={textLang(note)} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
        <Button variant="secondary" disabled={busy || note === item.editorNote} onClick={() => onSave({ editorNote: note }, "Note saved.")}>Save note</Button>
        {item.canVerify && (
          <label className="flex min-h-12 items-start gap-3 border-t border-border pt-4">
            <input type="checkbox" checked={item.keepForLegal} disabled={busy} onChange={(event) => onSave({ keepForLegal: event.target.checked }, "Saved.")} className="mt-0.5 h-5 w-5 shrink-0 accent-brand" />
            <span className="font-semibold leading-snug">Keep the files for legal reasons<span className="block text-sm font-normal text-muted">Otherwise they are deleted 90 days after a submission is rejected.</span></span>
          </label>
        )}
      </div>
    </Panel>
  );
}

function Messages({ item }: { item: Submission }) {
  if (item.messages.length === 0) return null;
  return (
    <Panel title="Messages">
      <ul className="space-y-3">
        {item.messages.map((message) => (
          <li key={message.id} className="rounded-sm border border-border p-3">
            <p className="text-sm text-muted">{message.fromSender ? "From the sender" : `From ${message.by}`}, {istDateTime(message.createdAt)}</p>
            <p lang={textLang(message.text)} className="mt-1 whitespace-pre-line break-words">{message.text}</p>
            {!message.fromSender && (
              message.emailed ? <p className="mt-2 text-sm text-muted">Sent by email.</p>
                : message.whatsapp ? <div className="mt-3 flex flex-wrap items-center gap-3"><a href={message.whatsapp} target="_blank" rel="noopener noreferrer" className={buttonClass("primary")}><MessageCircle size={18} aria-hidden /> Send on WhatsApp</a><span className="text-sm text-muted">Not sent yet. WhatsApp opens with the text ready.</span></div>
                  : <p className="mt-2 text-sm font-semibold">{item.canVerify ? "Not sent. Contact the sender yourself." : "Not sent yet. An editor has to send it."}</p>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function History({ item }: { item: Submission }) {
  return (
    <Panel title="History">
      <ul className="divide-y divide-border">
        {item.history.map((row) => (
          <li key={row.id} className="py-2.5">
            <p className="break-words text-[15px]"><span className="font-semibold">{row.userName}</span> {row.action} this submission{row.detail && <span className="text-muted">. {row.detail}</span>}</p>
            <p className="text-sm text-muted">{istDateTime(row.createdAt)}</p>
          </li>
        ))}
        <li className="py-2.5"><p className="text-[15px]">Received from the website{item.rejectReason && item.history.length === 0 && `. Rejected: ${REJECT_REASONS[item.rejectReason]}`}</p><p className="text-sm text-muted">{istDateTime(item.submittedAt)}</p></li>
      </ul>
    </Panel>
  );
}
