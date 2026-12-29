import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { fetchApi } from "@/lib/api/client";
import { can, isStaff, type Capability } from "@/lib/admin/roles";
import type { Page } from "@/lib/admin/types";

/** The signed-in staff member. Sends everyone else to the login page. */
export async function requireStaff() {
  const session = await auth();
  if (!session?.user || !session.accessToken || !isStaff(session.user.role)) redirect("/admin/login");
  return { user: session.user, role: session.user.role, token: session.accessToken };
}

/** Opens the page only for people with one of these rights; others go to the dashboard. */
export async function requireCapability(...anyOf: Capability[]) {
  const staff = await requireStaff();
  if (!can(staff.role, ...anyOf)) redirect("/admin");
  return staff;
}

export async function cmsGet<T>(path: string): Promise<T> {
  const { token } = await requireStaff();
  try {
    return await fetchApi<T>(`/api/cms/${path}`, { token, cache: "no-store" });
  } catch (error) {
    if ((error as { status?: number }).status === 401) redirect("/admin/login");
    throw error;
  }
}

/** All rows of a short list (categories, reporters and so on). */
export async function cmsList<T>(path: string): Promise<T[]> {
  const join = path.includes("?") ? "&" : "?";
  const first = await cmsGet<Page<T>>(`${path}${join}pageSize=200`);
  const rows = [...first.results];
  for (let page = 2; rows.length < first.count && page <= 25; page++) {
    rows.push(...(await cmsGet<Page<T>>(`${path}${join}pageSize=200&page=${page}`)).results);
  }
  return rows;
}
