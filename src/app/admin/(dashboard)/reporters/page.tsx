import type { Metadata } from "next";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { ReporterManager, type ReporterRow, type UserRow } from "@/components/admin/resources";
import { can } from "@/lib/admin/roles";
import { cmsList, requireCapability } from "@/lib/admin/server";
import type { StateRow } from "@/lib/admin/types";

export const metadata: Metadata = { title: "Reporters" };

export default async function ReportersPage() {
  const { role } = await requireCapability("taxonomy", "content.view");
  const canEdit = can(role, "taxonomy");
  const [reporters, states, users] = await Promise.all([
    cmsList<ReporterRow>("reporters/"),
    canEdit ? cmsList<StateRow>("states/") : [],
    can(role, "users") ? cmsList<UserRow>("users/") : null,
  ]);

  return (
    <>
      <AdminTopbar title="Reporters" />
      <AdminMain>
        <ReporterManager
          rows={reporters}
          canEdit={canEdit}
          cities={states.flatMap((state) => state.cities.map((city) => ({ value: city.id, label: `${city.name}, ${state.name}` })))}
          logins={users && users.map((user) => ({ value: user.id, label: `${user.name} (${user.email})` }))}
        />
      </AdminMain>
    </>
  );
}
