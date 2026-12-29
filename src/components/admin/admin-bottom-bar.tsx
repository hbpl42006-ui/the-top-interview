"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, PenLine, X } from "lucide-react";
import type { UserRole } from "@/types/domain";
import { AdminNavLinks } from "@/components/admin/admin-sidebar";
import { isActive, navFor } from "@/components/admin/nav-items";
import { can } from "@/lib/admin/roles";
import { cn } from "@/lib/utils";

const SHORT_LABELS: Record<string, string> = { "/admin": "Home", "/admin/content": "Content", "/admin/submissions": "Inbox", "/admin/videos": "Videos", "/admin/podcasts": "Podcasts" };
const PREFERRED = ["/admin", "/admin/content", "/admin/submissions", "/admin/videos", "/admin/podcasts"];
const ITEM = "flex min-w-0 flex-1 flex-col items-center gap-1 py-2 text-sm font-semibold";

/** Phone navigation: the most used pages, a "Write" button, and everything else under "More". */
export function AdminBottomBar({ role }: { role?: UserRole }) {
  const pathname = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  const nav = navFor(role);
  const main = PREFERRED.flatMap((href) => nav.filter((item) => item.href === href)).slice(0, 3);
  const canWrite = can(role, "content.write");

  useEffect(() => sheet.current?.close(), [pathname]);

  return (
    <>
      <nav aria-label="Quick menu" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {main.map((item) => {
          const active = isActive(pathname, item.href) && pathname !== "/admin/content/new";
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={cn(ITEM, active ? "text-accent" : "text-muted")}>
              <item.icon size={21} aria-hidden /> {SHORT_LABELS[item.href]}
            </Link>
          );
        })}
        {canWrite && (
          <Link href="/admin/content/new" className={cn(ITEM, pathname === "/admin/content/new" ? "text-accent" : "text-muted")}>
            <PenLine size={21} aria-hidden /> Write
          </Link>
        )}
        <button type="button" onClick={() => sheet.current?.showModal()} className={cn(ITEM, "text-muted")}>
          <Menu size={21} aria-hidden /> More
        </button>
      </nav>

      <dialog
        ref={sheet}
        aria-label="All admin pages"
        onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
        className="dark m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-xl bg-ink p-4 text-foreground backdrop:bg-black/60"
      >
        <div className="mb-2 flex items-center justify-between">
          <p className="px-3 text-lg font-bold">Menu</p>
          <button type="button" onClick={() => sheet.current?.close()} aria-label="Close menu" className="flex h-11 w-11 items-center justify-center">
            <X size={22} />
          </button>
        </div>
        <AdminNavLinks role={role} onNavigate={() => sheet.current?.close()} />
      </dialog>
    </>
  );
}
