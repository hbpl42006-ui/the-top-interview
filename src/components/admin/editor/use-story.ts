"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePanel } from "@/components/admin/panel-context";
import { cms, CmsError } from "@/lib/admin/client";
import { changedFields, toForm, type StoryForm } from "@/components/admin/editor/story-form";
import type { Story, StoryType } from "@/lib/admin/types";

const AUTOSAVE_MS = 10_000;

/**
 * Holds what is typed and what is saved, and keeps the two in step.
 * Drafts save themselves; a story on the website changes only when asked.
 */
export function useStory(type: StoryType, initial: Story | null, editable: boolean) {
  const { basePath } = usePanel();
  const [story, setStory] = useState(initial);
  const [form, setForm] = useState<StoryForm>(() => toForm(initial));
  const [savedForm, setSavedForm] = useState<StoryForm>(form);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<CmsError | null>(null);
  // The address follows the title until someone types their own or the story has been public.
  const [slugIsAutomatic, setSlugIsAutomatic] = useState(!initial || (!initial.publishedAt && /^story-\w{8}$/.test(initial.slug)));

  const latest = useRef({ story, form, savedForm, slugIsAutomatic });
  useEffect(() => {
    latest.current = { story, form, savedForm, slugIsAutomatic };
  });
  const running = useRef<Promise<Story | null> | null>(null);

  const update = useCallback((changes: Partial<StoryForm>) => setForm((old) => ({ ...old, ...changes })), []);
  const dirty = Object.keys(changedFields(savedForm, form)).length > 0;

  /** Saves everything typed so far. Resolves to the saved story, or null when it could not be saved. */
  const save = useCallback(async (): Promise<Story | null> => {
    // One request at a time, so an older save can never arrive after a newer one.
    while (running.current) await running.current;
    const now = latest.current;
    const changes = changedFields(now.savedForm, now.form);
    if (Object.keys(changes).length === 0) return now.story;
    if (now.slugIsAutomatic) {
      delete changes.slug;
      if ("title" in changes) changes.slug = "";
    }

    const attempt = (async () => {
      setSaving(true);
      try {
        const saved = now.story
          ? await cms<Story>(`content/${now.story.id}`, "PATCH", { ...changes, baseUpdatedAt: now.story.updatedAt })
          : await cms<Story>("content", "POST", { type, ...changes });
        const snapshot = { ...now.form, slug: saved.slug };
        // Also here, not only in the state below: a publish that is waiting for this save reads it before React draws again.
        const typed = latest.current.form;
        latest.current = { ...latest.current, story: saved, savedForm: snapshot, form: typed.slug === now.form.slug ? { ...typed, slug: saved.slug } : typed };
        setStory(saved);
        setSavedForm(snapshot);
        // Take the final address, unless someone changed it while this was saving.
        setForm((current) => (current.slug === now.form.slug ? { ...current, slug: saved.slug } : current));
        setSavedAt(new Date().toISOString());
        setError(null);
        // From now on a page reload opens the saved story instead of an empty form.
        if (!now.story) window.history.replaceState(null, "", `${basePath}/content/${saved.id}`);
        return saved;
      } catch (err) {
        setError(err instanceof CmsError ? err : new CmsError("Could not save. Please try again.", 0));
        return null;
      } finally {
        setSaving(false);
      }
    })();
    running.current = attempt;
    const result = await attempt;
    running.current = null;
    return result;
  }, [type, basePath]);

  const isDraft = !story || story.status === "DRAFT" || story.status === "IN_REVIEW";
  const conflict = error?.status === 409;

  useEffect(() => {
    if (!editable || !isDraft || conflict) return;
    const timer = setInterval(() => {
      const { form: typed, savedForm: stored } = latest.current;
      if (!running.current && Object.keys(changedFields(stored, typed)).length > 0) void save();
    }, AUTOSAVE_MS);
    return () => clearInterval(timer);
  }, [editable, isDraft, conflict, save]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    // Links inside the admin do not trigger the browser's own warning.
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a[href]");
      if (!link || link.getAttribute("target") === "_blank" || event.ctrlKey || event.metaKey) return;
      if (isDraft && !conflict) return void save();
      if (!window.confirm("Your last changes are not saved. Leave this page and lose them?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, isDraft, conflict, save]);

  /** Runs a workflow step (publish, submit and so on) after saving. */
  const changeStatus = useCallback(async (action: string, publishedAt?: string | null, note?: string): Promise<Story | null> => {
    const unsaved = () => Object.keys(changedFields(latest.current.savedForm, latest.current.form)).length > 0;
    let saved = await save();
    // Something was typed during the save, so save that too.
    if (saved && unsaved()) saved = await save();
    if (!saved) return null;
    if (unsaved()) {
      setError(new CmsError("The story changed while it was being saved. Please try again.", 0));
      return null;
    }
    setSaving(true);
    try {
      const next = await cms<Story>(`content/${saved.id}/status`, "POST", { action, ...(publishedAt ? { publishedAt } : {}), ...(note ? { note } : {}) });
      latest.current = { ...latest.current, story: next };
      setStory(next);
      setError(null);
      return next;
    } catch (err) {
      setError(err as CmsError);
      return null;
    } finally {
      setSaving(false);
    }
  }, [save]);

  return { story, form, update, dirty, saving, savedAt, error, conflict, save, changeStatus, slugIsAutomatic, setSlugIsAutomatic };
}
