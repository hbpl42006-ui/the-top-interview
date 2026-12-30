import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, Contact2, History, MailQuestion, Megaphone, ServerCog, Users } from "lucide-react";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { can } from "@/lib/admin/roles";
import { requireCapability } from "@/lib/admin/server";

export const metadata: Metadata = { title: "Settings" };

const ITEMS = [
  { href: "/admin/settings/users", label: "Users", text: "Who can sign in, and what they may do", icon: Users, needs: "users" },
  { href: "/admin/settings/team", label: "Team members", text: "People shown on the About page", icon: Contact2, needs: "settings" },
  { href: "/admin/settings/ads", label: "Advertisements", text: "Pictures and links, with start and end dates", icon: Megaphone, needs: "settings" },
  { href: "/admin/inbox?tab=contact", label: "Contact messages", text: "Sent from the Contact page", icon: MailQuestion, needs: "moderation" },
  { href: "/admin/settings/activity", label: "Activity log", text: "Who published, edited or deleted what", icon: History, needs: "settings" },
  { href: "/admin/settings/analytics", label: "Analytics", text: "How to count visitors", icon: BarChart3, needs: "settings" },
  { href: "/admin/settings/system", label: "System and security", text: "SMTP test email, integrations, and Django admin status", icon: ServerCog, needs: "settings" },
] as const;

export default async function SettingsPage() {
  const { role } = await requireCapability("settings", "users");
  return (
    <>
      <AdminTopbar title="Settings" />
      <AdminMain>
        <ul className="divide-y divide-border rounded-md border border-border bg-surface">
          {ITEMS.filter((item) => can(role, item.needs)).map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="flex items-center gap-4 px-4 py-4 transition hover:bg-surface-muted">
                <item.icon size={22} aria-hidden className="shrink-0 text-accent" />
                <span><span className="block font-bold">{item.label}</span><span className="block text-[15px] text-muted">{item.text}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </AdminMain>
    </>
  );
}
