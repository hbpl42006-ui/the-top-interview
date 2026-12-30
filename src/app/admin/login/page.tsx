import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Logo } from "@/components/layout/logo";
import { Notice } from "@/components/admin/ui";
import { isStaff, isSuperAdmin } from "@/lib/admin/roles";
import { LoginForm } from "@/components/admin/login-form";

export const metadata: Metadata = { title: "Team Sign In", robots: { index: false, follow: false } };

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; passwordChanged?: string; expired?: string }>;
}) {
  const { callbackUrl, passwordChanged, expired } = await searchParams;
  const next = callbackUrl && URL.canParse(callbackUrl, "http://site") ? new URL(callbackUrl, "http://site") : null;
  const rawTarget = next && /^\/(admin|staff)(\/|$)/.test(next.pathname) && !next.pathname.endsWith("/login")
    ? next.pathname + next.search
    : "";

  const session = await auth();
  if (session?.accessToken && !session.expired && isStaff(session.user.role)) {
    if (session.user.mustChangePassword) redirect("/staff/password");
    if (isSuperAdmin(session.user.role)) {
      redirect(rawTarget || "/admin");
    }
    // Non-Super-Admin staff never land on /admin after sign in.
    redirect(rawTarget.startsWith("/staff") ? rawTarget : "/staff");
  }

  return (
    <main id="main-content" className="flex min-h-dvh items-center justify-center bg-surface-muted px-4 py-10">
      <div className="w-full max-w-sm rounded-lg border border-border bg-background p-8 shadow-sm">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <h1 className="headline mb-1 text-center text-2xl">Sign in</h1>
        <p className="mb-6 text-center text-sm text-muted">For The Top Interview newsroom and admin team.</p>
        <div className="mb-4 space-y-2 empty:hidden">
          {passwordChanged === "1" && (
            <Notice tone="success">Password updated. Sign in with your new password.</Notice>
          )}
          {expired === "1" && (
            <Notice tone="info">Your session expired after 30 minutes of inactivity. Please sign in again.</Notice>
          )}
        </div>
        <LoginForm callbackUrl={rawTarget} />
      </div>
    </main>
  );
}
