import type { Metadata } from "next";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { EpisodeManager, type EpisodeRow } from "@/components/admin/resources";
import { can } from "@/lib/admin/roles";
import { cmsList, requireCapability } from "@/lib/admin/server";

export const metadata: Metadata = { title: "Podcasts" };

export default async function PodcastsPage() {
  const { role } = await requireCapability("podcasts", "media.view");
  return (
    <>
      <AdminTopbar title="Podcasts" />
      <AdminMain><EpisodeManager rows={await cmsList<EpisodeRow>("episodes/")} canEdit={can(role, "podcasts")} /></AdminMain>
    </>
  );
}
