"use server";

import { signOut } from "@/auth";

export async function logout() {
  await signOut({ redirectTo: "/admin/login" });
}

export async function logoutExpired() {
  await signOut({ redirectTo: "/admin/login?expired=1" });
}

export async function logoutPasswordChanged() {
  await signOut({ redirectTo: "/admin/login?passwordChanged=1" });
}
