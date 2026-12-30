import type { Metadata } from "next";
import { HighlightsManager } from "@/components/staff/highlights-manager";
import { StaffMain, StaffTopbar } from "@/components/staff/staff-topbar";
import { requireStaffCapability, staffGet } from "@/lib/admin/server";
import type { Page, StoryRow } from "@/lib/admin/types";

export const metadata: Metadata = { title: "Homepage highlights" };

export default async function StaffHighlightsPage() {
  await requireStaffCapability("content.publish");
  const [highlights, published] = await Promise.all([
    staffGet<{ isFeatured: StoryRow[]; isBreaking: StoryRow[] }>("highlights/"),
    staffGet<Page<StoryRow>>("content/?type=NEWS&status=PUBLISHED&pageSize=100"),
  ]);

  return (
    <>
      <StaffTopbar title="Homepage highlights" />
      <StaffMain>
        <HighlightsManager initial={highlights} candidates={published.results} />
      </StaffMain>
    </>
  );
}
