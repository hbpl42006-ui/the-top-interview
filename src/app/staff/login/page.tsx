import { redirect } from "next/navigation";

/** Single login page lives at /admin/login with role-based redirect. */
export default function StaffLoginRedirect() {
  redirect("/admin/login?callbackUrl=/staff");
}
