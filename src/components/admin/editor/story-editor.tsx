"use client";

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Circle, Eye } from "lucide-react";
import { ConfirmDialog } from "@/components/admin/admin-modal";
import { LocationPicker, TagInput } from "@/components/admin/editor/pickers";
import { RichText } from "@/components/admin/editor/rich-text";
import { publishChecks, type Check as PublishCheck } from "@/components/admin/editor/story-form";
import { SubmissionReference } from "@/components/admin/editor/submission-reference";
import { TypeFields } from "@/components/admin/editor/type-fields";
import { useStory } from "@/components/admin/editor/use-story";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { StatusPill } from "@/components/admin/status-pill";
import { Button, Field, Input, Notice, Panel, Select, Textarea } from "@/components/admin/ui";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { usePanel } from "@/components/admin/panel-context";
import { cms } from "@/lib/admin/client";
import type { EditorOptions } from "@/lib/admin/editor-options";
import { can } from "@/lib/admin/roles";
import { fromLocalInput, istDateTime, istTime, toLocalInput } from "@/lib/admin/time";
import { STORY_TYPES, type Story, type StoryType } from "@/lib/admin/types";
import type { UserRole } from "@/types/domain";
import { cn, textLang } from "@/lib/utils";

const MAX_DESCRIPTION = 160;

export function StoryEditor({ type, story: initial, role, options }: { type: StoryType; story: Story | null; role: UserRole; options: EditorOptions }) {
  const router = useRouter();
  const { basePath } = usePanel();
  const [canEditNow, setCanEditNow] = useState(initial ? initial.canEdit && !initial.deletedAt : true);
  const state = useStory(type, initial, canEditNow);
  const { story, form, update, dirty, saving, savedAt, error, conflict, save, changeStatus } = state;
  const canPublish = can(role, "content.publish");
  const info = STORY_TYPES[type];

  const [scheduling, setScheduling] = useState(initial?.displayStatus === "SCHEDULED");
  const [when, setWhen] = useState(initial?.displayStatus === "SCHEDULED" && initial.publishedAt ? toLocalInput(initial.publishedAt) : "");
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");
  const [showMissing, setShowMissing] = useState(false);
  const [asking, setAsking] = useState<"unpublish" | "archive" | "delete" | "changes" | null>(null);
  const [reviewNoteInput, setReviewNoteInput] = useState("");

  const checks = publishChecks(type, form, !canPublish && Boolean(options.me.reporter));
  const missing = checks.filter((check) => check.required && !check.done);
  const status = story?.displayStatus ?? "DRAFT";
  const isPublic = story?.status === "PUBLISHED";
  const errorFor = (key: string) => {
    const fromServer = error?.data[key];
    if (Array.isArray(fromServer)) return String(fromServer[0]);
    return showMissing && missing.some((check) => check.key === key) ? "Needed before publishing" : undefined;
  };

  function begin() {
    setNotice("");
    setProblem("");
  }

  async function saveNow() {
    begin();
    if (!canEditNow) return;
    if (isPublic && missing.length > 0) return stopFor(missing);
    const wasDirty = dirty;
    const saved = await save();
    if (saved && isPublic && wasDirty) setNotice("Updated. The website shows the new version.");
  }

  function stopFor(items: PublishCheck[]) {
    setShowMissing(true);
    setProblem(`Before publishing, add: ${items.map((item) => item.label.toLowerCase()).join(", ")}.`);
    const field = document.querySelector<HTMLElement>(`[data-field="${items[0].key}"]`);
    field?.scrollIntoView({ block: "center", behavior: "smooth" });
    field?.querySelector<HTMLElement>("input, textarea, select, [contenteditable]")?.focus({ preventScroll: true });
  }

  async function publish() {
    begin();
    if (!canEditNow || saving) return;
    if (!canPublish) return submitForReview();
    if (missing.length > 0) return stopFor(missing);
    let date: string | null = null;
    if (scheduling) {
      date = fromLocalInput(when);
      if (!date) return setProblem("Choose the date and time to publish.");
      if (new Date(date) <= new Date()) return setProblem("That time has already passed. Choose a later time, or publish now.");
    }
    const next = await changeStatus("publish", date);
    if (!next) return;
    setShowMissing(false);
    setNotice(next.displayStatus === "SCHEDULED" && next.publishedAt ? `Scheduled. It goes live by itself on ${istDateTime(next.publishedAt)}.` : "Published. It is on the website now.");
  }

  async function submitForReview() {
    if (!form.title.trim()) return setProblem("Add a title before sending this for review.");
    const next = await changeStatus("submit");
    if (next) setNotice("Sent for review. An editor will check it. You can still make changes.");
  }

  async function step(action: "withdraw" | "unpublish" | "archive", message: string, note?: string) {
    begin();
    const next = await changeStatus(action, undefined, note);
    setAsking(null);
    setReviewNoteInput("");
    if (!next) return;
    setNotice(message);
    setCanEditNow(next.canEdit);
  }

  async function remove() {
    begin();
    try {
      if (story) await cms(`content/${story.id}`, "DELETE");
      router.push(`${basePath}/content`);
    } catch (err) {
      setProblem((err as Error).message);
      setAsking(null);
    }
  }

  async function preview() {
    begin();
    // Open the tab now: browsers block tabs that open after waiting.
    const tab = window.open("", "_blank");
    try {
      if (status === "PUBLISHED" && !dirty && story && tab) {
        tab.location.href = `/${info.path}/${encodeURIComponent(story.slug)}`;
        return;
      }
      if (isPublic && dirty) setNotice("The preview shows the saved version. Your new changes are not in it yet.");
      // A published story keeps unsaved edits here; only drafts save on their own.
      const saved = isPublic || !canEditNow ? story : await save();
      if (!saved) throw new Error(story || dirty ? "Could not open the preview because the story is not saved." : "Write something first, then preview it.");
      const { token } = await cms<{ token: string }>(`content/${saved.id}/preview-token`);
      const url = `/${info.path}/${encodeURIComponent(saved.slug)}?preview=${encodeURIComponent(token)}`;
      if (tab) tab.location.href = url;
      else setProblem("Your browser blocked the preview tab. Allow pop-ups for this site and try again.");
    } catch (err) {
      tab?.close();
      setProblem((err as Error).message);
    }
  }

  const onShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    if (document.querySelector("dialog[open]")) return;
    if (event.key.toLowerCase() === "s") {
      event.preventDefault();
      void saveNow();
    } else if (event.key === "Enter") {
      event.preventDefault();
      void publish();
    }
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onShortcut(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const saveText = saving
    ? "Saving..."
    : error && dirty
      ? "Not saved"
      : dirty
        ? isPublic ? "Changes not on the website yet" : "Not saved yet"
        : savedAt ? `Saved at ${istTime(savedAt)}` : story ? `Last edited ${istDateTime(story.updatedAt)}` : "Saves by itself";

  const mainButton = !canPublish
    ? story?.status === "IN_REVIEW" ? null : <Button onClick={publish} disabled={saving}>Send for review</Button>
    : isPublic && status === "PUBLISHED"
      ? <Button onClick={saveNow} disabled={saving || !dirty}>Update</Button>
      : <Button onClick={publish} disabled={saving}>{scheduling ? "Schedule" : "Publish"}</Button>;

  return (
    <>
      <header className="sticky top-0 z-30 flex min-h-16 items-center gap-2 border-b border-border bg-surface px-2 py-2 sm:gap-3 sm:px-6">
        <Link href={`${basePath}/content`} aria-label="Back to content" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm transition hover:bg-surface-muted"><ArrowLeft size={21} /></Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-bold leading-tight">{info.label}</h1>
          <p aria-live="polite" className={cn("truncate text-sm leading-tight text-muted", error && dirty && "font-semibold text-brand dark:text-brand-light")}>{canEditNow ? saveText : "View only"}</p>
        </div>
        <span className="hidden sm:block"><StatusPill status={status} /></span>
        <div className="hidden sm:block"><ThemeToggle /></div>
        <Button variant="secondary" onClick={preview} aria-label="Preview" className="px-3 sm:px-4"><Eye size={18} aria-hidden /><span className="hidden sm:inline">Preview</span></Button>
        {canEditNow && mainButton}
      </header>

      <main id="main-content" className="min-w-0 flex-1 p-4 pb-28 sm:p-6 sm:pb-28 lg:pb-10">
        <div className="mb-4 space-y-3 empty:hidden">
          {story?.deletedAt && <Notice tone="info">This story is in the trash. Restore it from Content, under Trash, to edit it.</Notice>}
          {story?.reviewNote && story.status === "DRAFT" && (
            <Notice tone="info">
              <strong>Changes requested by editor:</strong> {story.reviewNote}
            </Notice>
          )}
          {!canEditNow && !story?.deletedAt && <Notice tone="info">{can(role, "content.write") ? "You can read this story but not change it. Ask an editor for changes to a published story." : "You can look at this story but not change it."}</Notice>}
          {error && !(error.status === 400 && Object.keys(error.data).some((key) => errorFor(key) && document.querySelector(`[data-field="${key}"]`))) && (
            <Notice>
              {error.message}{" "}
              {conflict && <button type="button" className="font-semibold underline underline-offset-4" onClick={() => window.location.reload()}>Reload the story</button>}
              {conflict && <span className="block text-muted">Copy anything you just wrote before you reload.</span>}
            </Notice>
          )}
          {problem && <Notice>{problem}</Notice>}
          {notice && <Notice tone="success">{notice}{isPublic && status === "PUBLISHED" && story && <> <a href={`/${info.path}/${story.slug}`} target="_blank" className="font-semibold underline underline-offset-4">Open it</a></>}</Notice>}
        </div>

        <fieldset disabled={!canEditNow} className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-5">
            <Anchor name="title">
              <Field label="Title" htmlFor="story-title" error={errorFor("title")}>
                <GrowingTitle id="story-title" value={form.title} onChange={(title) => update({ title })} />
              </Field>
            </Anchor>
            <Anchor name="excerpt">
              <Field label="Short summary" htmlFor="story-excerpt" error={errorFor("excerpt")} hint="One or two sentences. Shown under the title in lists.">
                <Textarea id="story-excerpt" rows={2} lang={textLang(form.excerpt)} value={form.excerpt} onChange={(event) => update({ excerpt: event.target.value })} />
              </Field>
            </Anchor>
            {type === "INTERVIEW" && <Anchor name="guestName"><Panel title="Guest and video"><TypeFields type={type} extra={form.extra} canFactCheck={canPublish} onChange={(changes) => update({ extra: { ...form.extra, ...changes } })} /></Panel></Anchor>}
            <Anchor name="body">
              <p className="mb-1.5 text-[15px] font-semibold">Story</p>
              <RichText initial={form.body} editable={canEditNow} folder={info.upload} onChange={(body) => update({ body })} />
              {errorFor("body") && <p role="alert" className="mt-1.5 text-sm font-medium text-brand dark:text-brand-light">{errorFor("body")}</p>}
            </Anchor>
            {type !== "INTERVIEW" && <Fold title={type === "SPECIAL_REPORT" ? "Chapters and timeline" : type === "NEWS" ? "Extras: key points, quote, video" : "Video and map"} open={type !== "NEWS"}><TypeFields type={type} extra={form.extra} canFactCheck={canPublish} onChange={(changes) => update({ extra: { ...form.extra, ...changes } })} /></Fold>}
            <Fold title="Google and sharing" open={Boolean(errorFor("slug"))}>
              <SearchFields state={state} type={type} error={errorFor("slug")} />
            </Fold>
          </div>

          <div className="min-w-0 space-y-5 lg:sticky lg:top-20">
            {story?.submissionId && <SubmissionReference id={story.submissionId} />}
            <Panel title="Publish" action={<StatusPill status={status} />}>
              <ul className="space-y-1.5">
                {checks.map((check) => (
                  <li key={check.key} className="flex items-start gap-2 text-[15px]">
                    {check.done ? <Check size={18} aria-label="Done" className="mt-0.5 shrink-0 text-green-700 dark:text-green-400" /> : <Circle size={18} aria-label="Not done" className={cn("mt-0.5 shrink-0", check.required && showMissing ? "text-brand dark:text-brand-light" : "text-muted")} />}
                    <span className={cn(check.done && "text-muted", !check.done && check.required && "font-semibold")}>{check.label}{!check.required && !check.done && <span className="text-muted"> (good to have)</span>}</span>
                  </li>
                ))}
              </ul>

              {canPublish && !(isPublic && status === "PUBLISHED") && (
                <fieldset className="mt-4 border-t border-border pt-4">
                  <legend className="sr-only">When to publish</legend>
                  <label className="flex min-h-10 items-center gap-2.5"><input type="radio" name="when" checked={!scheduling} onChange={() => setScheduling(false)} className="h-5 w-5 accent-brand" /> Right away</label>
                  <label className="flex min-h-10 items-center gap-2.5"><input type="radio" name="when" checked={scheduling} onChange={() => setScheduling(true)} className="h-5 w-5 accent-brand" /> At a set time</label>
                  {scheduling && <div className="mt-2"><Input type="datetime-local" aria-label="Publish date and time" value={when} onChange={(event) => setWhen(event.target.value)} /><p className="mt-1 text-sm text-muted">Indian time</p></div>}
                </fieldset>
              )}
              {story?.publishedAt && isPublic && <p className="mt-4 border-t border-border pt-3 text-[15px] text-muted">{status === "SCHEDULED" ? "Goes live" : "Published"} {istDateTime(story.publishedAt)}</p>}

              {canEditNow && (
                <div className="mt-4 flex flex-wrap gap-2 [&>button]:flex-1">
                  {mainButton}
                  {!isPublic && <Button variant="secondary" onClick={saveNow} disabled={saving || !dirty}>Save draft</Button>}
                </div>
              )}
              {canEditNow && story && (
                <div className="mt-3 flex flex-wrap gap-x-4 border-t border-border pt-2 text-[15px] font-semibold text-muted [&>button]:min-h-10 [&>button:hover]:text-foreground">
                  {story.status === "IN_REVIEW" && <button type="button" onClick={() => (canPublish ? setAsking("changes") : step("withdraw", "Back to draft."))}>{canPublish ? "Request changes" : "Back to draft"}</button>}
                  {canPublish && isPublic && <button type="button" onClick={() => setAsking("unpublish")}>{status === "SCHEDULED" ? "Cancel schedule" : "Take off website"}</button>}
                  {canPublish && story.status !== "ARCHIVED" && <button type="button" onClick={() => setAsking("archive")}>Archive</button>}
                  <button type="button" onClick={() => setAsking("delete")}>Delete</button>
                </div>
              )}
              <p className="mt-3 hidden text-sm text-muted lg:block">Ctrl+S saves. Ctrl+Enter {canPublish ? "publishes" : "sends for review"}.</p>
            </Panel>

            <Panel title="Cover image">
              <div className="space-y-4">
                <Anchor name="image">
                  <ImageUploadField name="image" label="Image" context={info.upload} value={form.image} disabled={!canEditNow} onChange={(image) => update({ image })} />
                  {errorFor("image") && <p role="alert" className="mt-1.5 text-sm font-medium text-brand dark:text-brand-light">{errorFor("image")}</p>}
                </Anchor>
                <Anchor name="imageAlt">
                  <Field label="Image description" htmlFor="story-alt" error={errorFor("imageAlt") ?? (form.image && !form.imageAlt.trim() ? "Say in a few words what the photo shows" : undefined)} hint="For readers who cannot see the photo, and for Google">
                    <Input id="story-alt" maxLength={300} value={form.imageAlt} onChange={(event) => update({ imageAlt: event.target.value })} />
                  </Field>
                </Anchor>
                {type !== "INTERVIEW" && (
                  <>
                    <Toggle label="File photo (फाइल फोटो)" hint="For an old or symbolic photo. Readers see this under the photo." checked={form.extra.filePhoto ?? false} onChange={(filePhoto) => update({ extra: { ...form.extra, filePhoto } })} />
                    <Field label="Photo caption (optional)" htmlFor="story-caption" hint="Shown under the photo on the story page">
                      <Textarea id="story-caption" rows={2} maxLength={300} lang={textLang(form.extra.imageCaption ?? "")} value={form.extra.imageCaption ?? ""} onChange={(event) => update({ extra: { ...form.extra, imageCaption: event.target.value } })} />
                    </Field>
                    <Field label="Photo by (optional)" htmlFor="story-credit" hint="The photographer or source. Photos from Wikimedia need the name and the licence.">
                      <Input id="story-credit" maxLength={200} value={form.extra.imageCredit ?? ""} onChange={(event) => update({ extra: { ...form.extra, imageCredit: event.target.value } })} />
                    </Field>
                  </>
                )}
              </div>
            </Panel>

            <Panel title="Details">
              <div className="space-y-4">
                <Anchor name="category">
                  <Field label="Category" htmlFor="story-category" error={errorFor("category")}>
                    <Select id="story-category" value={form.categoryId} onChange={(event) => update({ categoryId: event.target.value })}>
                      <option value="">Choose a category</option>
                      {withCurrent(options.categories, story?.category).map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
                    </Select>
                  </Field>
                </Anchor>
                <Field label="Location" htmlFor="story-location">
                  {canEditNow ? <LocationPicker id="story-location" states={options.states} value={form.locationIds} onChange={(locationIds) => update({ locationIds })} /> : <p>{story?.locations.map((place) => place.name).join(", ") || "Not set"}</p>}
                </Field>
                {canPublish ? (
                  <Field label="Reporter" htmlFor="story-reporter">
                    <Select id="story-reporter" value={form.reporterId} onChange={(event) => update({ reporterId: event.target.value })}>
                      <option value="">Not set</option>
                      {options.reporters.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
                    </Select>
                  </Field>
                ) : (
                  <Field label="Reporter"><p>{story?.reporter?.name ?? options.me.reporter?.name ?? "Your login is not linked to a reporter page yet. Ask an admin."}</p></Field>
                )}
                <Field label="Tags" htmlFor="story-tags"><TagInput id="story-tags" value={form.tagNames} onChange={(tagNames) => update({ tagNames })} /></Field>
                {canPublish && type === "NEWS" && (
                  <div className="border-t border-border pt-2">
                    <Toggle label="Show in hero (हीरो में लगाएँ)" hint="The big story at the top of the home page" checked={form.isFeatured} onChange={(isFeatured) => update({ isFeatured, extra: { ...form.extra, ...heroTimes(isFeatured && status === "PUBLISHED") } })} />
                    {form.isFeatured && (
                      <div className="mb-3 space-y-3 pl-8">
                        <HeroTime id="hero-from" label="From" value={form.extra.heroFrom} onChange={(heroFrom) => update({ extra: { ...form.extra, heroFrom } })} />
                        <HeroTime id="hero-until" label="Until" value={form.extra.heroUntil} onChange={(heroUntil) => update({ extra: { ...form.extra, heroUntil } })} />
                        <p className="text-sm text-muted">Indian time. If empty, it starts when the story is published and stays for 12 hours. If two stories are in the hero, the one that started last is the big one.</p>
                      </div>
                    )}
                    <Toggle label="Breaking news (ब्रेकिंग)" hint={form.isBreaking && status === "PUBLISHED" && story?.isBreaking && story.breakingUntil ? `One line at the top. Goes away by itself: ${istDateTime(story.breakingUntil)}` : "One line at the top. Goes away by itself after 6 hours"} checked={form.isBreaking} onChange={(isBreaking) => update({ isBreaking })} />
                  </div>
                )}
              </div>
            </Panel>
          </div>
        </fieldset>
      </main>

      <ConfirmDialog open={asking === "unpublish"} busy={saving} title={status === "SCHEDULED" ? "Cancel the schedule?" : "Take this off the website?"} confirmLabel="Yes, make it a draft" onConfirm={() => step("unpublish", "It is a draft again and not on the website.")} onClose={() => setAsking(null)}>It becomes a draft again. Nothing is deleted.</ConfirmDialog>
      <ConfirmDialog open={asking === "archive"} busy={saving} title="Archive this story?" confirmLabel="Archive" onConfirm={() => step("archive", "Archived. You can publish it again any time.")} onClose={() => setAsking(null)}>It leaves the website and moves to Archived.</ConfirmDialog>
      <ConfirmDialog open={asking === "delete"} busy={saving} title="Delete this story?" confirmLabel="Move to trash" onConfirm={remove} onClose={() => setAsking(null)}>It moves to the trash{isPublic ? " and leaves the website" : ""}. An editor can restore it.</ConfirmDialog>
      <ConfirmDialog open={asking === "changes"} busy={saving} title="Send back for changes?" confirmLabel="Send back" onConfirm={() => step("withdraw", "Sent back to the reporter with your note.", reviewNoteInput.trim())} onClose={() => setAsking(null)}>
        <p className="mb-3">The story moves back to Draft with status Needs info.</p>
        <Field label="Note for the reporter" htmlFor="review-note-input" hint="Optional. Leave empty to move back without a note.">
          <Textarea id="review-note-input" rows={3} maxLength={2000} value={reviewNoteInput} onChange={(e) => setReviewNoteInput(e.target.value)} />
        </Field>
      </ConfirmDialog>
    </>
  );
}

/** Marks a field so the publish check can scroll to it. */
function Anchor({ name, children }: { name: string; children: ReactNode }) {
  return <div data-field={name} className="min-w-0 scroll-mt-20">{children}</div>;
}

function Fold({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group rounded-md border border-border bg-surface">
      <summary className="cursor-pointer px-4 py-3.5 text-lg font-bold sm:px-5">{title}</summary>
      <div className="border-t border-border p-4 sm:p-5">{children}</div>
    </details>
  );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex min-h-12 items-center gap-3">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="h-5 w-5 shrink-0 accent-brand" />
      <span className="text-[15px] font-semibold leading-tight">{label}<span className="block text-sm font-normal text-muted">{hint}</span></span>
    </label>
  );
}

const HERO_HOURS = 12;

/** On a story that is already public the turn starts now. On a draft the times stay empty and count from publishing. */
function heroTimes(startNow: boolean): { heroFrom: string; heroUntil: string } {
  if (!startNow) return { heroFrom: "", heroUntil: "" };
  const now = Date.now();
  return { heroFrom: new Date(now).toISOString(), heroUntil: new Date(now + HERO_HOURS * 3600_000).toISOString() };
}

function HeroTime({ id, label, value, onChange }: { id: string; label: string; value?: string; onChange: (iso: string) => void }) {
  return (
    <Field label={label} htmlFor={id}>
      <Input id={id} type="datetime-local" value={value ? toLocalInput(value) : ""} onChange={(event) => onChange(event.target.value ? fromLocalInput(event.target.value) ?? "" : "")} />
    </Field>
  );
}

function withCurrent<T extends { id: string }>(rows: T[], current: T | null | undefined): T[] {
  return current && !rows.some((row) => row.id === current.id) ? [current, ...rows] : rows;
}

/** A title box that grows with its text, so long Hindi titles are never cut. */
function GrowingTitle({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!box.current) return;
    box.current.style.height = "auto";
    box.current.style.height = `${box.current.scrollHeight + 2}px`;
  }, [value]);
  return (
    <textarea
      ref={box}
      id={id}
      rows={1}
      maxLength={300}
      lang={textLang(value)}
      value={value}
      placeholder="Write the title"
      // A title is one line; Enter would only add an invisible break.
      onChange={(event) => onChange(event.target.value.replace(/\n/g, " "))}
      onKeyDown={(event) => event.key === "Enter" && !event.nativeEvent.isComposing && event.preventDefault()}
      className="headline block w-full resize-none overflow-hidden rounded-sm border border-border bg-background px-3 py-2.5 text-2xl outline-none focus:border-accent sm:text-3xl"
    />
  );
}

function SearchFields({ state, type, error }: { state: ReturnType<typeof useStory>; type: StoryType; error?: string }) {
  const { form, update, story, slugIsAutomatic, setSlugIsAutomatic } = state;
  const [slugCheck, setSlugCheck] = useState<{ slug: string; available: boolean } | null>(null);
  const typedSlug = slugIsAutomatic ? "" : form.slug;

  useEffect(() => {
    if (!typedSlug || typedSlug === story?.slug) return;
    const timer = setTimeout(() => {
      const query = new URLSearchParams({ type, slug: typedSlug, ...(story ? { id: story.id } : {}) });
      cms<{ slug: string; available: boolean }>(`content/slug?${query}`).then(setSlugCheck).catch(() => undefined);
    }, 400);
    return () => clearTimeout(timer);
  }, [typedSlug, type, story]);

  const checked = slugCheck && typedSlug && typedSlug !== story?.slug ? slugCheck : null;
  const path = `thetopinterview.com/${STORY_TYPES[type].path}/`;
  return (
    <div className="space-y-4">
      <Field label="Hindi title (optional)" htmlFor="story-title-hi" hint="If the title above is in English, add the Hindi one so people find it both ways">
        <Input id="story-title-hi" lang="hi" value={form.titleHi} onChange={(event) => update({ titleHi: event.target.value })} />
      </Field>
      <Field label="Description for Google" htmlFor="story-meta" hint={`${form.metaDescription.length} of ${MAX_DESCRIPTION} letters. If empty, the short summary is used.`}>
        <Textarea id="story-meta" rows={2} maxLength={320} value={form.metaDescription} onChange={(event) => update({ metaDescription: event.target.value })} />
      </Field>
      <Field label="Title for Google (optional)" htmlFor="story-meta-title" hint="If empty, the story title is used"><Input id="story-meta-title" maxLength={200} value={form.metaTitle} onChange={(event) => update({ metaTitle: event.target.value })} /></Field>
      <div data-field="slug">
        <Field
          label="Web address"
          htmlFor="story-slug"
          error={error ?? (checked && !checked.available ? "Another story already uses this address." : undefined)}
          hint={<span className="break-all">{path}{checked?.slug || form.slug || "made-from-the-title"}{story?.publishedAt && ". If you change it, old links to this story stop working."}</span>}
        >
          <Input id="story-slug" value={form.slug} placeholder="Made from the title" onChange={(event) => { setSlugIsAutomatic(false); update({ slug: event.target.value }); }} />
        </Field>
      </div>
      <ImageUploadField name="og-image" label="Image for WhatsApp and Facebook (optional)" context={STORY_TYPES[type].upload} value={form.ogImage} onChange={(ogImage) => update({ ogImage })} />
    </div>
  );
}
