import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StoryEditor } from "@/components/admin/editor/story-editor";
import { loadEditorOptions } from "@/lib/admin/editor-options";
import { requireStaffCapability, staffGet } from "@/lib/admin/server";
import type { Story } from "@/lib/admin/types";

export const metadata: Metadata = { title: "Edit story" };

export default async function StaffEditStoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { role } = await requireStaffCapability("content.view", "content.write");
  const { id } = await params;
  if (!/^\w+(-\w+)*$/.test(id)) notFound();
  const [story, options] = await Promise.all([
    staffGet<Story>(`content/${id}/`).catch((error) => {
      if (error.status === 404) notFound();
      throw error;
    }),
    loadEditorOptions(role, "staff"),
  ]);
  return <StoryEditor key={story.id} type={story.type} story={story} role={role} options={options} />;
}
