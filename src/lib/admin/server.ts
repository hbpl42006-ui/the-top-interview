import type { Session } from "next-auth";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { fetchApi } from "@/lib/api/client";
import { can, isStaff, isSuperAdmin, type Capability } from "@/lib/admin/roles";
import type { Page } from "@/lib/admin/types";
import type { UserRole } from "@/types/domain";

export interface PanelUser {
  user: Session["user"];
  role: UserRole;
  token: string;
}

/** The signed-in staff member (used by /staff). Enforces first-login password change. */
export async function requireStaff(options: { allowPasswordChange?: boolean } = {}): Promise<PanelUser> {
  const session = await auth();
  if (!session?.user || !session.accessToken || session.expired || !isStaff(session.user.role)) {
    redirect("/admin/login");
  }
  if (session.user.mustChangePassword && !options.allowPasswordChange) {
    redirect("/staff/password");
  }
  return { user: session.user, role: session.user.role, token: session.accessToken };
}

/** The signed-in Super Admin (used by /admin). Sends everyone else to 403. */
export async function requireAdmin(): Promise<PanelUser> {
  const staff = await requireStaff();
  if (!isSuperAdmin(staff.role)) redirect("/forbidden");
  return staff;
}

/** Checks a capability inside /admin (Super Admin only). */
export async function requireCapability(...anyOf: Capability[]) {
  const admin = await requireAdmin();
  if (!can(admin.role, ...anyOf)) redirect("/forbidden");
  return admin;
}

/** Checks a capability inside /staff. Sends unauthorized roles to 403. */
export async function requireStaffCapability(...anyOf: Capability[]) {
  const staff = await requireStaff();
  if (!can(staff.role, ...anyOf)) redirect("/forbidden");
  return staff;
}

async function apiGet<T>(prefix: "/api/cms" | "/api/staff", path: string, token: string): Promise<T> {
  try {
    return await fetchApi<T>(`${prefix}/${path}`, { token, cache: "no-store" });
  } catch (error) {
    const status = (error as { status?: number }).status;
    if (status === 401) redirect("/admin/login");
    if (status === 403) redirect("/forbidden");
    throw error;
  }
}

export async function cmsGet<T>(path: string): Promise<T> {
  const { token } = await requireAdmin();
  return apiGet<T>("/api/cms", path, token);
}

export async function staffGet<T>(path: string): Promise<T> {
  const { token } = await requireStaff();
  return apiGet<T>("/api/staff", path, token);
}

/** All rows of a short list (categories, reporters and so on) from /api/cms. */
export async function cmsList<T>(path: string): Promise<T[]> {
  const join = path.includes("?") ? "&" : "?";
  const first = await cmsGet<Page<T>>(`${path}${join}pageSize=200`);
  const rows = [...first.results];
  for (let page = 2; rows.length < first.count && page <= 25; page++) {
    rows.push(...(await cmsGet<Page<T>>(`${path}${join}pageSize=200&page=${page}`)).results);
  }
  return rows;
}

/** All rows of a short list from /api/staff. */
export async function staffList<T>(path: string): Promise<T[]> {
  const join = path.includes("?") ? "&" : "?";
  const first = await staffGet<Page<T>>(`${path}${join}pageSize=200`);
  const rows = [...first.results];
  for (let page = 2; rows.length < first.count && page <= 25; page++) {
    rows.push(...(await staffGet<Page<T>>(`${path}${join}pageSize=200&page=${page}`)).results);
  }
  return rows;
}
