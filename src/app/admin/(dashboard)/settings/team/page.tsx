import type { Metadata } from "next";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { TeamManager, type TeamRow } from "@/components/admin/resources";
import { cmsList, requireCapability } from "@/lib/admin/server";

export const metadata: Metadata = { title: "Team members" };

export default async function Page() {
  await requireCapability("settings");
  return (
    <>
      <AdminTopbar title="Team members" />
      <AdminMain><TeamManager rows={await cmsList<TeamRow>("team/")} /></AdminMain>
    </>
  );
}
