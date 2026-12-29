import type { Metadata } from "next";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { UserManager, type UserRow } from "@/components/admin/resources";
import { cmsList, requireCapability } from "@/lib/admin/server";

export const metadata: Metadata = { title: "Users" };

export default async function Page() {
  await requireCapability("users");
  return (
    <>
      <AdminTopbar title="Users" />
      <AdminMain><UserManager rows={await cmsList<UserRow>("users/")} /></AdminMain>
    </>
  );
}
