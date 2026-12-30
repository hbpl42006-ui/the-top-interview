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
  | "videos.view"
  | "library"
  | "taxonomy"
  | "moderation"
  | "submissions"
  | "submissions.all"
  | "submissions.verify"
  | "submissions.senior"
  | "settings"
  | "users";

const EDITOR: Capability[] = [
  "content.view",
  "content.write",
  "content.publish",
  "podcasts",
  "videos",
  "media.view",
  "videos.view",
  "library",
  "taxonomy",
  "moderation",
  "submissions",
  "submissions.all",
  "submissions.verify",
];

const ROLE_CAPS: Record<UserRole, Capability[]> = {
  SUPER_ADMIN: [...EDITOR, "submissions.senior", "settings", "users"],
  ADMIN: [...EDITOR, "submissions.senior", "settings"],
  EDITOR,
  REPORTER: ["content.write", "submissions", "videos.view", "library"],
  VIEWER: ["content.view", "media.view", "videos.view"],
  VIDEO_EDITOR: ["videos", "media.view", "videos.view", "library"],
  PODCAST_MANAGER: ["podcasts", "media.view", "videos.view", "library"],
  MODERATOR: ["moderation", "submissions", "submissions.all"],
  USER: [],
};

export function can(role: UserRole | undefined, ...anyOf: Capability[]): boolean {
  const caps = (role && ROLE_CAPS[role]) || [];
  return anyOf.some((cap) => caps.includes(cap));
}

export function isStaff(role: UserRole | undefined): boolean {
  return Boolean(role && ROLE_CAPS[role]?.length);
}

export function isSuperAdmin(role: UserRole | undefined): boolean {
  return role === "SUPER_ADMIN";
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
  USER: "Reader (no staff access)",
};

export const ROLE_HELP: Record<UserRole, string> = {
  SUPER_ADMIN: "Everything, including user accounts and settings",
  ADMIN: "Editorial lead with senior review rights",
  EDITOR: "Write, edit and publish any story, and verify news from readers",
  REPORTER: "Write own stories, and check news from readers given to them",
  VIEWER: "Look at stories, but change nothing",
  VIDEO_EDITOR: "Videos only",
  PODCAST_MANAGER: "Podcasts only",
  MODERATOR: "Comments and messages only",
  USER: "Cannot open the staff or admin panel",
};
