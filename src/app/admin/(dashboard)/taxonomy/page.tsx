import type { Metadata } from "next";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { CategoryManager, StateManager, type CategoryRow } from "@/components/admin/resources";
import { Panel } from "@/components/admin/ui";
import { cmsList, requireCapability } from "@/lib/admin/server";
import type { StateRow } from "@/lib/admin/types";

export const metadata: Metadata = { title: "Categories and Locations" };

export default async function TaxonomyPage() {
  await requireCapability("taxonomy");
  const [categories, states] = await Promise.all([cmsList<CategoryRow>("categories/"), cmsList<StateRow>("states/")]);

  return (
    <>
      <AdminTopbar title="Categories and Locations" />
      <AdminMain>
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <Panel title="Categories"><CategoryManager rows={categories} /></Panel>
          <Panel title="States and cities"><StateManager rows={states} /></Panel>
        </div>
      </AdminMain>
    </>
  );
}
