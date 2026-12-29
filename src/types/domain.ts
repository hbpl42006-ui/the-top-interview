export const USER_ROLES = ["SUPER_ADMIN", "ADMIN", "EDITOR", "REPORTER", "VIEWER", "VIDEO_EDITOR", "PODCAST_MANAGER", "MODERATOR", "USER"] as const;
export type UserRole = (typeof USER_ROLES)[number];
