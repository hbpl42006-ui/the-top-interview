import type { Metadata } from "next";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { SystemStatus, type SystemFlags } from "@/components/admin/system-status";
import { cmsGet, requireCapability } from "@/lib/admin/server";

export const metadata: Metadata = { title: "System and security" };

export default async function SystemSettingsPage() {
  await requireCapability("settings");
  const flags = await cmsGet<SystemFlags>("system/");

  return (
    <>
      <AdminTopbar title="System and security" />
      <AdminMain>
        <SystemStatus initial={flags} />
      </AdminMain>
    </>
  );
}
