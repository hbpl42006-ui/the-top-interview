import { FileText, FolderTree, Inbox, LayoutDashboard, Mail, Podcast, Settings, UserSquare2, Video, type LucideIcon } from "lucide-react";
import { can, type Capability } from "@/lib/admin/roles";
import type { UserRole } from "@/types/domain";

interface NavItem { label: string; href: string; icon: LucideIcon; needs: Capability[] }

const NAV: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard, needs: [] },
  { label: "Content", href: "/admin/content", icon: FileText, needs: ["content.view", "content.write"] },
  { label: "Videos", href: "/admin/videos", icon: Video, needs: ["videos", "media.view"] },
  { label: "Podcasts", href: "/admin/podcasts", icon: Podcast, needs: ["podcasts", "media.view"] },
  { label: "Categories and Locations", href: "/admin/taxonomy", icon: FolderTree, needs: ["taxonomy"] },
  { label: "Reporters", href: "/admin/reporters", icon: UserSquare2, needs: ["taxonomy", "content.view"] },
  { label: "Submissions and Comments", href: "/admin/submissions", icon: Inbox, needs: ["submissions"] },
  { label: "Newsletter", href: "/admin/newsletter", icon: Mail, needs: ["settings"] },
  { label: "Settings", href: "/admin/settings", icon: Settings, needs: ["settings", "users"] },
];

export function navFor(role?: UserRole) {
  return NAV.filter((item) => item.needs.length === 0 || can(role, ...item.needs)).map((item) =>
    item.href === "/admin/submissions" && !can(role, "moderation") ? { ...item, label: "Submissions" } : item
  );
}

export function isActive(pathname: string, href: string) {
  // Comments and contact messages are tabs of the same menu item.
  if (href === "/admin/submissions" && pathname === "/admin/inbox") return true;
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}
