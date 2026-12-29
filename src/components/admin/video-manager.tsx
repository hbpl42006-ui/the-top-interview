"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Pencil, Search } from "lucide-react";
import { AdminModal } from "@/components/admin/admin-modal";
import { IconButton } from "@/components/admin/resource-manager";
import { StatusPill } from "@/components/admin/status-pill";
import { Button, EmptyState, Field, Input, Notice, Select } from "@/components/admin/ui";
import { cms } from "@/lib/admin/client";
import { istDateTime } from "@/lib/admin/time";

export interface ManagedVideo { youtubeId: string; rowId: string | null; title: string; category: string; thumbnail: string; publishedAt: string; hidden: boolean }

const CATEGORIES = [["news", "News"], ["ground-report", "Ground Report"], ["interview", "Interview"], ["podcast", "Podcast"], ["special-report", "Special Report"]];
const PAGE = 30;

/** Videos arrive from YouTube by themselves. Here they can be renamed, sorted into a category, or hidden. */
export function VideoManager({ videos, canEdit }: { videos: ManagedVideo[]; canEdit: boolean }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [editing, setEditing] = useState<ManagedVideo | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const term = search.trim().toLowerCase();
  const matches = videos.filter((video) => !term || video.title.toLowerCase().includes(term));

  async function save(video: ManagedVideo, changes: Record<string, unknown>) {
    setBusy(video.youtubeId);
    setError("");
    try {
      if (video.rowId) await cms(`videos/${video.rowId}`, "PATCH", changes);
      else await cms("videos", "POST", { youtubeId: video.youtubeId, title: video.title, category: video.category, thumbnail: video.thumbnail, publishedAt: video.publishedAt, status: "PUBLISHED", ...changes });
      setEditing(null);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy("");
  }

  return (
    <div className="space-y-4">
      <Notice tone="info">New videos come from the YouTube channel by themselves, usually within 15 minutes. To add a video, upload it to YouTube.</Notice>
      <div className="relative sm:w-72">
        <Search size={17} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <Input type="search" aria-label="Search videos" placeholder="Search" value={search} onChange={(e) => { setSearch(e.target.value); setShown(PAGE); }} className="pl-10" />
      </div>
      {error && !editing && <Notice>{error}</Notice>}
      {matches.length === 0 ? (
        <EmptyState title="Nothing found">Try another word.</EmptyState>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border bg-surface">
          {matches.slice(0, shown).map((video) => (
            <li key={video.youtubeId} className="flex items-center gap-3 px-3 py-3 sm:px-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`https://img.youtube.com/vi/${video.youtubeId}/mqdefault.jpg`} alt="" loading="lazy" className={`aspect-video w-24 shrink-0 rounded-sm object-cover sm:w-32 ${video.hidden ? "opacity-40" : ""}`} />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 font-semibold">{video.title}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[15px] text-muted">
                  {CATEGORIES.find(([value]) => value === video.category)?.[1] ?? video.category}, {istDateTime(video.publishedAt)}
                  {video.hidden && <StatusPill status="UNPUBLISHED" />}
                </p>
              </div>
              {canEdit && (
                <div className="flex shrink-0 flex-col sm:flex-row">
                  <IconButton label={`Edit ${video.title}`} onClick={() => { setError(""); setEditing(video); }}><Pencil size={17} /></IconButton>
                  <IconButton label={video.hidden ? `Show ${video.title} on the website` : `Hide ${video.title} from the website`} onClick={() => !busy && save(video, { status: video.hidden ? "PUBLISHED" : "UNPUBLISHED" })}>
                    {video.hidden ? <EyeOff size={18} className="text-accent" /> : <Eye size={18} />}
                  </IconButton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {matches.length > shown && <Button variant="secondary" className="w-full" onClick={() => setShown(shown + PAGE)}>Show more</Button>}

      <AdminModal open={editing !== null} onClose={() => setEditing(null)} title="Edit video">
        {editing && (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void save(editing, { title: String(form.get("title")).trim(), category: form.get("category") });
            }}
          >
            <Field label="Title on the website" htmlFor="video-title" hint="This does not change the title on YouTube"><Input id="video-title" name="title" required defaultValue={editing.title} /></Field>
            <Field label="Category" htmlFor="video-category" hint="Podcast and Interview videos also show on the Podcasts page">
              <Select id="video-category" name="category" defaultValue={editing.category}>{CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
            </Field>
            {error && <Notice>{error}</Notice>}
            <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" disabled={Boolean(busy)}>{busy ? "Saving..." : "Save"}</Button></div>
          </form>
        )}
      </AdminModal>
    </div>
  );
}
