import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { auth } from "@/auth";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { ROLE_LABELS } from "@/lib/admin/roles";
import { logout } from "@/app/admin/(dashboard)/logout-action";

export async function AdminTopbar({ title, action }: { title: string; action?: ReactNode }) {
  const session = await auth();

  return (
    <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-3 border-b border-border bg-surface px-4 py-2 sm:px-6">
      <h1 className="headline min-w-0 text-xl sm:text-2xl">{title}</h1>
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {action}
        <div className="hidden text-right text-sm leading-tight md:block">
          <p className="font-semibold">{session?.user?.name}</p>
          <p className="text-muted">{session?.user && ROLE_LABELS[session.user.role]}</p>
        </div>
        <ThemeToggle />
        <form action={logout}>
          <button type="submit" aria-label="Sign out" title="Sign out" className="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-surface-muted">
            <LogOut size={18} />
          </button>
        </form>
      </div>
    </header>
  );
}

export function AdminMain({ children }: { children: ReactNode }) {
  return <main id="main-content" className="min-w-0 flex-1 space-y-6 p-4 pb-28 sm:p-6 sm:pb-28 lg:pb-10">{children}</main>;
}
