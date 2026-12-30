"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink } from "lucide-react";
import type { UserRole } from "@/types/domain";
import { Logo } from "@/components/layout/logo";
import { isActive, navFor } from "@/components/admin/nav-items";
import { cn } from "@/lib/utils";

/** The menu itself, shared by the desktop sidebar and the phone's "More" sheet. */
export function AdminNavLinks({ role, onNavigate }: { role?: UserRole; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="flex flex-col gap-0.5">
      {navFor(role).map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex min-h-11 items-center gap-3 rounded-sm px-3 text-base font-medium leading-tight transition",
              active ? "bg-surface-muted text-foreground before:absolute before:inset-y-2 before:left-0 before:w-1 before:bg-marigold" : "text-muted hover:bg-surface-muted hover:text-foreground"
            )}
          >
            <item.icon size={19} aria-hidden className={cn("shrink-0", active && "text-marigold")} />
            {item.label}
          </Link>
        );
      })}
      <Link href="/staff" onClick={onNavigate} className="mt-3 flex min-h-11 items-center gap-3 border-t border-border px-3 pt-3 text-base font-medium text-marigold transition hover:text-foreground">
        <ExternalLink size={19} aria-hidden /> Staff workspace
      </Link>
      <a href="/" target="_blank" className="flex min-h-11 items-center gap-3 px-3 text-base font-medium text-muted transition hover:text-foreground">
        <ExternalLink size={19} aria-hidden /> View website
      </a>
    </nav>
  );
}

export function AdminSidebar({ role }: { role?: UserRole }) {
  return (
    <aside className="dark sticky top-0 hidden h-dvh w-64 shrink-0 flex-col overflow-y-auto bg-ink text-foreground lg:flex">
      <Link href="/admin" className="px-4 py-5">
        <Logo />
      </Link>
      <div className="px-3 pb-4">
        <AdminNavLinks role={role} />
      </div>
    </aside>
  );
}
