import type { Metadata } from "next";
import { EpisodeManager, type EpisodeRow } from "@/components/admin/resources";
import { StaffMain, StaffTopbar } from "@/components/staff/staff-topbar";
import { can } from "@/lib/admin/roles";
import { requireStaffCapability, staffList } from "@/lib/admin/server";

export const metadata: Metadata = { title: "Podcasts" };

export default async function StaffPodcastsPage() {
  const { role } = await requireStaffCapability("podcasts", "media.view");
  return (
    <>
      <StaffTopbar title="Podcasts" />
      <StaffMain>
        <EpisodeManager rows={await staffList<EpisodeRow>("episodes/")} canEdit={can(role, "podcasts")} />
      </StaffMain>
    </>
  );
}
