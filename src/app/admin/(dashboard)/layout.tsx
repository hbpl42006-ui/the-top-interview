import type { Metadata } from "next";
import { AdminBottomBar } from "@/components/admin/admin-bottom-bar";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { requireStaff } from "@/lib/admin/server";

export const metadata: Metadata = {
  title: { default: "Dashboard | The Top Interview Admin", template: "%s | The Top Interview Admin" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // The proxy (src/proxy.ts) already turns away visitors who are not signed in.
  // This also checks that the account may use the admin and the login still works.
  const { role } = await requireStaff();

  return (
    <div className="flex min-h-dvh bg-background">
      <AdminSidebar role={role} />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      <AdminBottomBar role={role} />
    </div>
  );
}
