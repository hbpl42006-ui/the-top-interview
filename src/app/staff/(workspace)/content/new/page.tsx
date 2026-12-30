import type { Metadata } from "next";
import Link from "next/link";
import { FileSearch, MapPinned, MessagesSquare, Newspaper } from "lucide-react";
import { StoryEditor } from "@/components/admin/editor/story-editor";
import { StaffMain, StaffTopbar } from "@/components/staff/staff-topbar";
import { loadEditorOptions } from "@/lib/admin/editor-options";
import { can } from "@/lib/admin/roles";
import { requireStaffCapability } from "@/lib/admin/server";
import { STORY_TYPES, type StoryType } from "@/lib/admin/types";

export const metadata: Metadata = { title: "Write a story" };

const ICONS = { NEWS: Newspaper, GROUND_REPORT: MapPinned, INTERVIEW: MessagesSquare, SPECIAL_REPORT: FileSearch };

export default async function StaffNewStoryPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { role } = await requireStaffCapability("content.write");
  const { type } = await searchParams;
  const canSpecial = can(role, "content.view");
  const allowedTypes = (Object.keys(STORY_TYPES) as StoryType[]).filter(
    (key) => key !== "SPECIAL_REPORT" || canSpecial
  );

  if (type && allowedTypes.includes(type as StoryType)) {
    return (
      <StoryEditor
        key={type}
        type={type as StoryType}
        story={null}
        role={role}
        options={await loadEditorOptions(role, "staff")}
      />
    );
  }

  return (
    <>
      <StaffTopbar title="Write a story" />
      <StaffMain>
        <h2 className="headline text-3xl">What are you writing?</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {allowedTypes.map((key) => {
            const Icon = ICONS[key];
            return (
              <li key={key}>
                <Link
                  href={`/staff/content/new?type=${key}`}
                  className="flex h-full items-center gap-4 rounded-md border border-border bg-surface p-5 transition hover:border-marigold"
                >
                  <Icon size={30} strokeWidth={1.6} aria-hidden className="shrink-0 text-accent" />
                  <span>
                    <span className="block text-xl font-bold">{STORY_TYPES[key].label}</span>
                    <span className="block text-muted">{STORY_TYPES[key].hint}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </StaffMain>
    </>
  );
}
