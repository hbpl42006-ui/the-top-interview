import type { Metadata } from "next";
import Link from "next/link";
import { CategoryManager, StateManager, type CategoryRow } from "@/components/admin/resources";
import { Panel } from "@/components/admin/ui";
import { StaffMain, StaffTopbar } from "@/components/staff/staff-topbar";
import { requireStaffCapability, staffList } from "@/lib/admin/server";
import type { StateRow } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Categories and Locations" };

export default async function StaffTaxonomyPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireStaffCapability("taxonomy");
  const { tab } = await searchParams;
  const active = tab === "locations" ? "locations" : "categories";
  const [categories, states] = await Promise.all([
    staffList<CategoryRow>("categories/"),
    staffList<StateRow>("states/"),
  ]);

  return (
    <>
      <StaffTopbar title={active === "locations" ? "Locations" : "Categories"} />
      <StaffMain>
        <nav aria-label="Taxonomy sections" className="flex gap-6 border-b border-border">
          {[
            { key: "categories", label: "Categories" },
            { key: "locations", label: "Locations" },
          ].map((item) => (
            <Link
              key={item.key}
              href={`/staff/taxonomy?tab=${item.key}`}
              aria-current={active === item.key ? "page" : undefined}
              className={cn(
                "relative flex min-h-11 items-center text-[15px] font-semibold transition",
                active === item.key
                  ? "text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-marigold"
                  : "text-muted hover:text-foreground"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        {active === "categories" ? (
          <Panel title="Categories">
            <CategoryManager rows={categories} />
          </Panel>
        ) : (
          <Panel title="States and cities">
            <StateManager rows={states} />
          </Panel>
        )}
      </StaffMain>
    </>
  );
}
