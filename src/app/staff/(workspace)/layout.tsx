import { Suspense } from "react";
import type { Metadata } from "next";
import { IdleTimeout } from "@/components/admin/idle-timeout";
import { PanelProvider } from "@/components/admin/panel-context";
import { StaffSidebar } from "@/components/staff/staff-sidebar";
import { requireStaff } from "@/lib/admin/server";

export const metadata: Metadata = {
  title: { default: "Staff workspace | The Top Interview", template: "%s | Staff | The Top Interview" },
  robots: { index: false, follow: false },
};

export default async function StaffWorkspaceLayout({ children }: { children: React.ReactNode }) {
  const { user, role } = await requireStaff();

  return (
    <PanelProvider value={{ basePath: "/staff", apiBase: "/api/staff" }}>
      <div className="flex min-h-dvh flex-col bg-background md:flex-row">
        <Suspense fallback={<aside className="dark hidden h-dvh w-64 shrink-0 bg-ink md:block" />}>
          <StaffSidebar userName={user.name || user.email || "Staff"} role={role} />
        </Suspense>
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
        <IdleTimeout />
      </div>
    </PanelProvider>
  );
}
