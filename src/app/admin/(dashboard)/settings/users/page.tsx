import type { Metadata } from "next";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { UserManager, type UserRow } from "@/components/admin/resources";
import { SecurityAlerts, type AlertsData } from "@/components/admin/security-alerts";
import { cmsGet, cmsList, requireCapability } from "@/lib/admin/server";

export const metadata: Metadata = { title: "Users" };

export default async function Page() {
  await requireCapability("users");
  const [rows, alerts] = await Promise.all([
    cmsList<UserRow>("users/"),
    cmsGet<AlertsData>("alerts/"),
  ]);

  return (
    <>
      <AdminTopbar title="Users" />
      <AdminMain>
        <SecurityAlerts initial={alerts} />
        <UserManager rows={rows} />
      </AdminMain>
    </>
  );
}
