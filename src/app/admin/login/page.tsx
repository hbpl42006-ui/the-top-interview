import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Logo } from "@/components/layout/logo";
import { isStaff } from "@/lib/admin/roles";
import { LoginForm } from "@/components/admin/login-form";

export const metadata: Metadata = { title: "Admin Login", robots: { index: false, follow: false } };

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const session = await auth();
  if (session?.accessToken && isStaff(session.user.role)) redirect("/admin");

  const { callbackUrl } = await searchParams;
  // Only ever return to a page of this admin, never to an address someone put in the link.
  const next = callbackUrl && URL.canParse(callbackUrl, "http://site") ? new URL(callbackUrl, "http://site") : null;
  const target = next && /^\/admin(\/|$)/.test(next.pathname) ? next.pathname + next.search : "/admin";

  return (
    <main id="main-content" className="flex min-h-dvh items-center justify-center bg-surface-muted px-4">
      <div className="w-full max-w-sm rounded-lg border border-border bg-background p-8 shadow-sm">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <h1 className="mb-1 text-center font-serif text-xl font-bold">Sign in</h1>
        <p className="mb-6 text-center text-sm text-muted">For The Top Interview team.</p>
        <LoginForm callbackUrl={target} />
      </div>
    </main>
  );
}
