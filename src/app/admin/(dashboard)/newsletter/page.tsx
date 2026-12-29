import type { Metadata } from "next";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { SubscriberList, type Subscriber } from "@/components/admin/subscriber-list";
import { cmsList, requireCapability } from "@/lib/admin/server";

export const metadata: Metadata = { title: "Newsletter" };

export default async function NewsletterPage() {
  await requireCapability("settings");
  return (
    <>
      <AdminTopbar title="Newsletter" />
      <AdminMain><SubscriberList rows={await cmsList<Subscriber>("newsletter/")} /></AdminMain>
    </>
  );
}
