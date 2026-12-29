import type { UserRole } from "@/types/domain";

/**
 * Mirrors backend/cms/permissions.py. This only decides which menus and
 * buttons to show; the API checks every request again.
 */
export type Capability =
  | "content.view"
  | "content.write"
  | "content.publish"
  | "podcasts"
  | "videos"
  | "media.view"
  | "taxonomy"
  | "moderation"
  | "settings"
  | "users";

const EDITOR: Capability[] = ["content.view", "content.write", "content.publish", "podcasts", "videos", "media.view", "taxonomy", "moderation"];

const ROLE_CAPS: Record<UserRole, Capability[]> = {
  SUPER_ADMIN: [...EDITOR, "settings", "users"],
  ADMIN: [...EDITOR, "settings"],
  EDITOR,
  REPORTER: ["content.write"],
  VIEWER: ["content.view", "media.view"],
  VIDEO_EDITOR: ["videos", "media.view"],
  PODCAST_MANAGER: ["podcasts", "media.view"],
  MODERATOR: ["moderation"],
  USER: [],
};

export function can(role: UserRole | undefined, ...anyOf: Capability[]): boolean {
  const caps = (role && ROLE_CAPS[role]) || [];
  return anyOf.some((cap) => caps.includes(cap));
}

export function isStaff(role: UserRole | undefined): boolean {
  return Boolean(role && ROLE_CAPS[role]?.length);
}

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  EDITOR: "Editor",
  REPORTER: "Reporter",
  VIEWER: "Viewer",
  VIDEO_EDITOR: "Video Editor",
  PODCAST_MANAGER: "Podcast Manager",
  MODERATOR: "Moderator",
  USER: "Reader (no admin access)",
};

export const ROLE_HELP: Record<UserRole, string> = {
  SUPER_ADMIN: "Everything, including user accounts and settings",
  ADMIN: "Everything except user accounts",
  EDITOR: "Write, edit and publish any story",
  REPORTER: "Write own stories and send them for review",
  VIEWER: "Look at stories, but change nothing",
  VIDEO_EDITOR: "Videos only",
  PODCAST_MANAGER: "Podcasts only",
  MODERATOR: "Comments and messages only",
  USER: "Cannot open the admin panel",
};
