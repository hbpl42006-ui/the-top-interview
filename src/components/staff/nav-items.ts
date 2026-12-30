import {
  FileSearch,
  FolderTree,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  MessagesSquare,
  Newspaper,
  Podcast,
  Sparkles,
  UserCircle,
  Video,
  PlaySquare,
  MapPinned,
  type LucideIcon,
} from "lucide-react";
import { can, type Capability } from "@/lib/admin/roles";
import type { UserRole } from "@/types/domain";

export interface StaffNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  needs: Capability[];
  badge?: string;
}

export interface StaffNavGroup {
  label: string;
  items: StaffNavItem[];
}

const STAFF_GROUPS: StaffNavGroup[] = [
  {
    label: "OVERVIEW",
    items: [
      { label: "Dashboard", href: "/staff", icon: LayoutDashboard, needs: [] },
      { label: "My profile", href: "/staff/profile", icon: UserCircle, needs: [] },
    ],
  },
  {
    label: "NEWSROOM",
    items: [
      { label: "News", href: "/staff/content?type=NEWS", icon: Newspaper, needs: ["content.view", "content.write"] },
      { label: "Ground Reports", href: "/staff/content?type=GROUND_REPORT", icon: MapPinned, needs: ["content.view", "content.write"] },
      { label: "Interviews", href: "/staff/content?type=INTERVIEW", icon: MessagesSquare, needs: ["content.view", "content.write"] },
      { label: "Podcasts", href: "/staff/podcasts", icon: Podcast, needs: ["podcasts", "media.view"] },
      { label: "Videos", href: "/staff/content?hasVideo=true", icon: Video, needs: ["content.view", "content.write"] },
      { label: "Special Reports", href: "/staff/content?type=SPECIAL_REPORT", icon: FileSearch, needs: ["content.view"] },
    ],
  },
  {
    label: "REVIEW",
    items: [
      { label: "Submissions", href: "/staff/submissions", icon: Inbox, needs: ["submissions"] },
      { label: "Comments", href: "/staff/comments", icon: MessageSquare, needs: ["moderation"] },
    ],
  },
  {
    label: "MEDIA",
    items: [
      { label: "Media library", href: "/staff/media", icon: ImageIcon, needs: ["library"] },
      { label: "Videos (YouTube)", href: "/staff/videos", icon: PlaySquare, needs: ["videos", "videos.view", "media.view"] },
    ],
  },
  {
    label: "PUBLISHING",
    items: [
      { label: "Homepage highlights", href: "/staff/highlights", icon: Sparkles, needs: ["content.publish"] },
      { label: "Categories", href: "/staff/taxonomy?tab=categories", icon: FolderTree, needs: ["taxonomy"] },
      { label: "Locations", href: "/staff/taxonomy?tab=locations", icon: MapPin, needs: ["taxonomy"] },
    ],
  },
];

export function staffNavGroupsFor(role?: UserRole): StaffNavGroup[] {
  return STAFF_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.needs.length === 0 || can(role, ...item.needs)),
  })).filter((group) => group.items.length > 0);
}

export function isStaffNavActive(pathname: string, search: string, href: string): boolean {
  const [targetPath, targetQuery] = href.split("?");
  if (targetPath === "/staff") return pathname === "/staff";
  if (targetQuery) {
    if (pathname !== targetPath) return false;
    const currentParams = new URLSearchParams(search);
    const targetParams = new URLSearchParams(targetQuery);
    for (const [key, value] of targetParams.entries()) {
      if (currentParams.get(key) !== value) return false;
    }
    return true;
  }
  return pathname === targetPath || pathname.startsWith(`${targetPath}/`);
}
