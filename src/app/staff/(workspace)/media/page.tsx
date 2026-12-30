import type { Metadata } from "next";
import { MediaLibrary } from "@/components/staff/media-library";
import { StaffMain, StaffTopbar } from "@/components/staff/staff-topbar";
import { can } from "@/lib/admin/roles";
import { requireStaffCapability, staffGet } from "@/lib/admin/server";
import type { MediaAsset, Page } from "@/lib/admin/types";

export const metadata: Metadata = { title: "Media library" };

export default async function StaffMediaPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; q?: string }>;
}) {
  const { role } = await requireStaffCapability("library");
  const params = await searchParams;
  const canManage = can(role, "content.publish");
  const filter = typeof params.filter === "string" ? params.filter : "";
  const search = typeof params.q === "string" ? params.q.trim() : "";

  const query = new URLSearchParams({ pageSize: "60" });
  if (filter === "mine") query.set("mine", "true");
  if (filter === "needsAlt") query.set("needsAlt", "true");
  if (filter === "hidden" && canManage) query.set("show", "hidden");
  if (search) query.set("q", search);

  const data = await staffGet<Page<MediaAsset>>(`media/?${query}`);

  return (
    <>
      <StaffTopbar title="Media library" />
      <StaffMain>
        <MediaLibrary rows={data.results} canManage={canManage} filter={filter} search={search} />
      </StaffMain>
    </>
  );
}
