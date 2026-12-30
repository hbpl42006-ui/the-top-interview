import type { Metadata } from "next";
import { Logo } from "@/components/layout/logo";
import { PasswordChangeForm } from "@/components/staff/password-form";
import { requireStaff } from "@/lib/admin/server";
import { logout } from "@/app/admin/(dashboard)/logout-action";

export const metadata: Metadata = {
  title: "Change Password | The Top Interview",
  robots: { index: false, follow: false },
};

export default async function ForcePasswordPage() {
  const { user } = await requireStaff({ allowPasswordChange: true });

  return (
    <main id="main-content" className="flex min-h-dvh items-center justify-center bg-surface-muted px-4 py-10">
      <div className="w-full max-w-md rounded-md border border-border bg-surface p-6 shadow-sm sm:p-8">
        <div className="mb-5 flex justify-center">
          <Logo />
        </div>
        <h1 className="headline text-center text-2xl">Choose a new password</h1>
        <p className="mt-1 mb-6 text-center text-sm text-muted">
          Signed in as {user.email}. You will sign in again after updating it.
        </p>
        <PasswordChangeForm mandatory={Boolean(user.mustChangePassword)} />
        <form action={logout} className="mt-4 border-t border-border pt-4 text-center">
          <button type="submit" className="text-sm font-semibold text-muted underline-offset-4 hover:text-foreground hover:underline">
            Sign out instead
          </button>
        </form>
      </div>
    </main>
  );
}
