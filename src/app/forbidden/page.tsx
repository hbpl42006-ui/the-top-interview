import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { auth } from "@/auth";
import { buttonClass } from "@/components/admin/ui";
import { isStaff, isSuperAdmin } from "@/lib/admin/roles";

export const metadata: Metadata = {
  title: "Access Denied | The Top Interview",
  robots: { index: false, follow: false },
};

export default async function ForbiddenPage() {
  const session = await auth();
  const role = session?.user?.role;
  const staffUser = Boolean(session?.accessToken && !session.expired && isStaff(role));

  return (
    <main id="main-content" className="flex min-h-dvh items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md rounded-md border border-border bg-surface p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand dark:text-brand-light">
          <ShieldAlert size={26} aria-hidden />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-accent">Error 403</p>
        <h1 className="headline mt-2 text-3xl">Access denied</h1>
        <p className="mt-3 text-[15px] text-muted">
          You do not have permission to open this page with your current role.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {staffUser && !isSuperAdmin(role) && (
            <Link href="/staff" className={buttonClass("primary")}>
              Go to Staff workspace
            </Link>
          )}
          {staffUser && isSuperAdmin(role) && (
            <Link href="/admin" className={buttonClass("primary")}>
              Go to Admin panel
            </Link>
          )}
          {!staffUser && (
            <Link href="/admin/login" className={buttonClass("primary")}>
              Sign in
            </Link>
          )}
          <Link href="/" className={buttonClass("secondary")}>
            Back to website
          </Link>
        </div>
      </div>
    </main>
  );
}
