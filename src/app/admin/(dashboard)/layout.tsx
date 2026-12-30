import type { Metadata } from "next";
import { AdminBottomBar } from "@/components/admin/admin-bottom-bar";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { IdleTimeout } from "@/components/admin/idle-timeout";
import { PanelProvider } from "@/components/admin/panel-context";
import { requireAdmin } from "@/lib/admin/server";

export const metadata: Metadata = {
  title: { default: "Dashboard | The Top Interview Admin", template: "%s | The Top Interview Admin" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // /admin is strictly for Super Admins. Proxy returns 403 and this double-checks on the server.
  const { role } = await requireAdmin();

  return (
    <PanelProvider value={{ basePath: "/admin", apiBase: "/api/cms" }}>
      <div className="flex min-h-dvh bg-background">
        <AdminSidebar role={role} />
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
        <AdminBottomBar role={role} />
        <IdleTimeout />
      </div>
    </PanelProvider>
  );
}
