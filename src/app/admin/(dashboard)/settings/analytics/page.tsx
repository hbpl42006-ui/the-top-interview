import type { Metadata } from "next";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { Notice, Panel } from "@/components/admin/ui";
import { requireCapability } from "@/lib/admin/server";

export const metadata: Metadata = { title: "Analytics" };

export default async function AnalyticsPage() {
  await requireCapability("settings");
  const on = process.env.NEXT_PUBLIC_ANALYTICS_ENABLED === "true";
  return (
    <>
      <AdminTopbar title="Analytics" />
      <AdminMain>
        <Notice tone={on ? "success" : "info"}>{on ? "Visitor counting is on. Numbers show on the dashboard." : "Visitor counting is off."}</Notice>
        <Panel title="How to turn it on" className="max-w-3xl">
          <ol className="list-decimal space-y-2 pl-5">
            <li>Open the project on Vercel, then Settings, then Environment Variables.</li>
            <li>Add <code className="break-all rounded-sm bg-surface-muted px-1.5 py-0.5 text-[15px]">NEXT_PUBLIC_ANALYTICS_ENABLED</code> with the value <code className="rounded-sm bg-surface-muted px-1.5 py-0.5 text-[15px]">true</code>.</li>
            <li>Deploy the site again. Counting starts from the next visit.</li>
          </ol>
        </Panel>
        <Panel title="What is stored" className="max-w-3xl">
          <p>The page, the website the visitor came from, their country and the time. No name, no cookie and no IP address. Visitors are counted with a code that changes every day, so nobody can be followed from one day to the next.</p>
        </Panel>
      </AdminMain>
    </>
  );
}
