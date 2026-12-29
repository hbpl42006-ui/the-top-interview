import type { Metadata } from "next";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { AdManager, type AdRow } from "@/components/admin/resources";
import { cmsList, requireCapability } from "@/lib/admin/server";

export const metadata: Metadata = { title: "Advertisements" };

export default async function Page() {
  await requireCapability("settings");
  return (
    <>
      <AdminTopbar title="Advertisements" />
      <AdminMain><AdManager rows={await cmsList<AdRow>("ads/")} /></AdminMain>
    </>
  );
}
