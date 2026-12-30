"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { Button, EmptyState, Notice, Panel, Select } from "@/components/admin/ui";
import { staffApi } from "@/lib/admin/client";
import { istDateTime } from "@/lib/admin/time";
import type { StoryRow } from "@/lib/admin/types";

interface HighlightsData {
  isFeatured: StoryRow[];
  isBreaking: StoryRow[];
}

export function HighlightsManager({
  initial,
  candidates,
}: {
  initial: HighlightsData;
  candidates: StoryRow[];
}) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [pickFeatured, setPickFeatured] = useState("");
  const [pickBreaking, setPickBreaking] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggle(id: string, field: "isFeatured" | "isBreaking", on: boolean) {
    if (!id) return;
    setBusy(true);
    setError("");
    try {
      const next = await staffApi<HighlightsData>("highlights", "POST", { id, field, on });
      setData(next);
      if (field === "isFeatured" && on) setPickFeatured("");
      if (field === "isBreaking" && on) setPickBreaking("");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && <Notice>{error}</Notice>}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <HighlightSection
          title="Hero (top of the home page)"
          description="The story added last is the big one. Each stays for 12 hours; choose other times in the story itself."
          until="heroUntil"
          rows={data.isFeatured}
          candidates={candidates.filter((s) => !data.isFeatured.some((f) => f.id === s.id))}
          selected={pickFeatured}
          onSelect={setPickFeatured}
          onAdd={() => toggle(pickFeatured, "isFeatured", true)}
          onRemove={(id) => toggle(id, "isFeatured", false)}
          busy={busy}
        />
        <HighlightSection
          title="Breaking news"
          description="One line below the header. It shows the newest one and goes away 6 hours after you add it."
          until="breakingUntil"
          rows={data.isBreaking}
          candidates={candidates.filter((s) => !data.isBreaking.some((f) => f.id === s.id))}
          selected={pickBreaking}
          onSelect={setPickBreaking}
          onAdd={() => toggle(pickBreaking, "isBreaking", true)}
          onRemove={(id) => toggle(id, "isBreaking", false)}
          busy={busy}
        />
      </div>
    </div>
  );
}

function HighlightSection({
  title,
  description,
  until,
  rows,
  candidates,
  selected,
  onSelect,
  onAdd,
  onRemove,
  busy,
}: {
  title: string;
  description: string;
  until: "heroUntil" | "breakingUntil";
  rows: StoryRow[];
  candidates: StoryRow[];
  selected: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  busy: boolean;
}) {
  return (
    <Panel title={title}>
      <p className="mb-4 text-sm text-muted">{description}</p>
      <div className="mb-4 flex gap-2">
        <Select aria-label={`Add story to ${title}`} value={selected} onChange={(e) => onSelect(e.target.value)}>
          <option value="">Choose a published news story</option>
          {candidates.map((story) => (
            <option key={story.id} value={story.id}>
              {story.title || story.titleHi || "Untitled"}
            </option>
          ))}
        </Select>
        <Button onClick={onAdd} disabled={busy || !selected}>
          <Plus size={16} aria-hidden /> Add
        </Button>
      </div>

      {rows.length === 0 ? (
        <EmptyState title="None selected" />
      ) : (
        <ul className="divide-y divide-border rounded-sm border border-border">
          {rows.map((story) => (
            <li key={story.id} className="flex items-center justify-between gap-3 px-3 py-3">
              <div className="min-w-0">
                <Link href={`/staff/content/${story.id}`} className="line-clamp-2 font-semibold hover:underline">
                  {story.title || story.titleHi || "Untitled"}
                </Link>
                <p className="text-xs text-muted">
                  {story[until] ? `Until ${istDateTime(story[until])}` : "Published"}
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => onRemove(story.id)}
                aria-label={`Remove ${story.title}`}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm text-muted transition hover:bg-surface-muted hover:text-foreground"
              >
                <X size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
