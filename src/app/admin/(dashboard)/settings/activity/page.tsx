import type { Metadata } from "next";
import Link from "next/link";
import { ActivityList } from "@/components/admin/activity-list";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { Panel } from "@/components/admin/ui";
import { cmsGet, requireCapability } from "@/lib/admin/server";
import type { AuditRow, Page as Rows } from "@/lib/admin/types";

export const metadata: Metadata = { title: "Activity log" };

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireCapability("settings");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const data = await cmsGet<Rows<AuditRow>>(`audit/?pageSize=50&page=${page}`);
  return (
    <>
      <AdminTopbar title="Activity log" />
      <AdminMain>
        <Panel><ActivityList rows={data.results} /></Panel>
        <div className="flex justify-between font-semibold">
          {page > 1 ? <Link href={`?page=${page - 1}`}>Newer</Link> : <span />}
          {page * 50 < data.count && <Link href={`?page=${page + 1}`}>Older</Link>}
        </div>
      </AdminMain>
    </>
  );
}
