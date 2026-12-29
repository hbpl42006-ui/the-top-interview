import type { Metadata } from "next";
import Link from "next/link";
import { FileSearch, MapPinned, MessagesSquare, Newspaper } from "lucide-react";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { StoryEditor } from "@/components/admin/editor/story-editor";
import { loadEditorOptions } from "@/lib/admin/editor-options";
import { requireCapability } from "@/lib/admin/server";
import { STORY_TYPES, type StoryType } from "@/lib/admin/types";

export const metadata: Metadata = { title: "New story" };

const ICONS = { NEWS: Newspaper, GROUND_REPORT: MapPinned, INTERVIEW: MessagesSquare, SPECIAL_REPORT: FileSearch };

export default async function NewStoryPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { role } = await requireCapability("content.write");
  const { type } = await searchParams;

  if (type && type in STORY_TYPES) {
    return <StoryEditor key={type} type={type as StoryType} story={null} role={role} options={await loadEditorOptions(role)} />;
  }
  return (
    <>
      <AdminTopbar title="New story" />
      <AdminMain>
        <h2 className="headline text-3xl">What are you writing?</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(STORY_TYPES) as StoryType[]).map((key) => {
            const Icon = ICONS[key];
            return (
              <li key={key}>
                <Link href={`/admin/content/new?type=${key}`} className="flex h-full items-center gap-4 rounded-md border border-border bg-surface p-5 transition hover:border-accent">
                  <Icon size={30} strokeWidth={1.6} aria-hidden className="shrink-0 text-accent" />
                  <span><span className="block text-xl font-bold">{STORY_TYPES[key].label}</span><span className="block text-muted">{STORY_TYPES[key].hint}</span></span>
                </Link>
              </li>
            );
          })}
        </ul>
      </AdminMain>
    </>
  );
}
