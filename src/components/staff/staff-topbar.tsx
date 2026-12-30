import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { auth } from "@/auth";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { ROLE_LABELS } from "@/lib/admin/roles";
import { logout } from "@/app/admin/(dashboard)/logout-action";

export async function StaffTopbar({ title, action }: { title: string; action?: ReactNode }) {
  const session = await auth();

  return (
    <header className="sticky top-14 z-30 flex min-h-15 items-center justify-between gap-3 border-b border-border bg-surface px-4 py-2 sm:px-6 md:top-0">
      <h1 className="headline min-w-0 truncate text-xl sm:text-2xl">{title}</h1>
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {action}
        <div className="hidden text-right text-sm leading-tight lg:block">
          <p className="font-semibold">{session?.user?.name}</p>
          <p className="text-muted">{session?.user && ROLE_LABELS[session.user.role]}</p>
        </div>
        <div className="hidden md:block">
          <ThemeToggle />
        </div>
        <form action={logout} className="hidden md:block">
          <button
            type="submit"
            aria-label="Sign out"
            title="Sign out"
            className="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-surface-muted"
          >
            <LogOut size={18} />
          </button>
        </form>
      </div>
    </header>
  );
}

export function StaffMain({ children }: { children: ReactNode }) {
  return <main id="main-content" className="min-w-0 flex-1 space-y-6 p-4 pb-12 sm:p-6">{children}</main>;
}
