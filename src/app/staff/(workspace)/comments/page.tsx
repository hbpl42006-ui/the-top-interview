import type { Metadata } from "next";
import Link from "next/link";
import { InboxList, type InboxItem } from "@/components/admin/inbox-list";
import { StaffMain, StaffTopbar } from "@/components/staff/staff-topbar";
import { requireStaffCapability, staffGet } from "@/lib/admin/server";
import type { Page } from "@/lib/admin/types";

export const metadata: Metadata = { title: "Comments" };

export default async function StaffCommentsPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string; page?: string }>;
}) {
  await requireStaffCapability("moderation");
  const params = await searchParams;
  const all = params.show === "all";
  const page = Math.max(1, Number(params.page) || 1);
  const data = await staffGet<Page<InboxItem>>(
    `comments/?pageSize=25&page=${page}${all ? "" : "&status=PENDING"}`
  ).catch((error) => {
    if (error.status === 404) return { count: 0, results: [] };
    throw error;
  });

  const link = (extra: Record<string, string>) =>
    `/staff/comments?${new URLSearchParams({ ...(all ? { show: "all" } : {}), ...extra })}`;

  return (
    <>
      <StaffTopbar title="Comments" />
      <StaffMain>
        <p className="text-[15px] text-muted">
          {all ? "Showing all comments. " : "Showing only comments waiting for approval. "}
          <Link
            href={all ? "/staff/comments" : "/staff/comments?show=all"}
            className="font-semibold text-accent underline underline-offset-4"
          >
            {all ? "Show only waiting" : "Show everything"}
          </Link>
        </p>
        <InboxList key={all ? "all" : "pending"} kind="comments" items={data.results} />
        {data.count > 25 && (
          <div className="flex justify-between text-[15px] font-semibold">
            {page > 1 ? <Link href={link({ page: String(page - 1) })}>Newer</Link> : <span />}
            {page * 25 < data.count && <Link href={link({ page: String(page + 1) })}>Older</Link>}
          </div>
        )}
      </StaffMain>
    </>
  );
}
