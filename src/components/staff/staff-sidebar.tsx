"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ExternalLink, LogOut, Menu, Shield, X } from "lucide-react";
import { isStaffNavActive, staffNavGroupsFor } from "@/components/staff/nav-items";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { isSuperAdmin, ROLE_LABELS } from "@/lib/admin/roles";
import type { UserRole } from "@/types/domain";
import { logout } from "@/app/admin/(dashboard)/logout-action";
import { cn } from "@/lib/utils";

interface StaffShellProps {
  userName: string;
  role: UserRole;
}

function StaffNavContent({ userName, role, onNavigate }: StaffShellProps & { onNavigate?: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const groups = staffNavGroupsFor(role);

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-white/10 px-4 py-5">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-marigold">The Top Interview</p>
        <p className="mt-1 truncate text-base font-bold text-white">{userName || "Staff member"}</p>
        <p className="truncate text-xs text-white/65">{ROLE_LABELS[role]}</p>
      </div>

      <nav aria-label="Staff navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-white/45">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isStaffNavActive(pathname, search, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex min-h-10 items-center gap-3 rounded-sm px-3 text-[15px] font-medium transition",
                        active
                          ? "bg-white/10 text-white before:absolute before:inset-y-1.5 before:left-0 before:w-1 before:rounded-r before:bg-marigold"
                          : "text-white/75 hover:bg-white/5 hover:text-white"
                      )}
                    >
                      <item.icon size={18} aria-hidden className={cn("shrink-0", active ? "text-marigold" : "text-white/60")} />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 px-3 py-3 space-y-1">
        {isSuperAdmin(role) && (
          <Link
            href="/admin"
            onClick={onNavigate}
            className="flex min-h-10 items-center gap-3 rounded-sm px-3 text-sm font-medium text-marigold transition hover:bg-white/5"
          >
            <Shield size={17} aria-hidden />
            Admin panel
          </Link>
        )}
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-10 items-center gap-3 rounded-sm px-3 text-sm font-medium text-white/70 transition hover:bg-white/5 hover:text-white"
        >
          <ExternalLink size={17} aria-hidden />
          View website
        </a>
        <form action={logout}>
          <button
            type="submit"
            className="flex min-h-10 w-full items-center gap-3 rounded-sm px-3 text-sm font-medium text-white/70 transition hover:bg-white/5 hover:text-white"
          >
            <LogOut size={17} aria-hidden />
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}

/**
 * Dark navy staff sidebar on md+ screens (scrollable on short viewports).
 * Under 768px, collapses into a sticky top menu bar with a slide-down drawer.
 */
export function StaffSidebar({ userName, role }: StaffShellProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchKey = `${pathname}?${searchParams.toString()}`;
  const [openFor, setOpenFor] = useState<string | null>(null);
  const open = openFor === searchKey;
  const setOpen = (next: boolean) => setOpenFor(next ? searchKey : null);

  return (
    <>
      {/* Mobile top bar (<768px) */}
      <header className="dark sticky top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-white/10 bg-ink px-3 text-white md:hidden">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
          className="flex h-10 w-10 items-center justify-center rounded-sm text-white transition hover:bg-white/10"
        >
          {open ? <X size={21} /> : <Menu size={21} />}
        </button>
        <Link href="/staff" className="min-w-0 flex-1 truncate text-center">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-marigold">Staff</span>
          <span className="ml-2 text-sm font-semibold text-white">{userName}</span>
        </Link>
        <div className="shrink-0">
          <ThemeToggle />
        </div>
      </header>

      {/* Mobile collapsible menu drawer (<768px) */}
      {open && (
        <div className="dark fixed inset-x-0 bottom-0 top-14 z-40 flex flex-col overflow-y-auto bg-ink text-white md:hidden">
          <StaffNavContent userName={userName} role={role} onNavigate={() => setOpen(false)} />
        </div>
      )}

      {/* Desktop sticky scrollable sidebar (md+) */}
      <aside className="dark sticky top-0 hidden h-dvh w-64 shrink-0 flex-col overflow-y-auto bg-ink text-white md:flex">
        <StaffNavContent userName={userName} role={role} />
      </aside>
    </>
  );
}
