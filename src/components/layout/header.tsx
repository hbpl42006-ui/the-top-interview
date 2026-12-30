"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Search } from "lucide-react";
import { MAIN_NAV } from "@/lib/constants";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { SearchOverlay } from "@/components/layout/search-overlay";
import { useLanguage } from "@/components/providers/language-provider";
import { cn } from "@/lib/utils";

/** `hidden`: addresses of sections with nothing to show. */
export function Header({ hidden = [] }: { hidden?: string[] }) {
  const nav = MAIN_NAV.filter((item) => !hidden.includes(item.href));
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pathname = usePathname();
  const { dict, locale } = useLanguage();

  const today = new Date().toLocaleDateString(locale === "hi" ? "hi-IN" : "en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <>
      {/* On desktop the masthead (6rem) scrolls away and only the nav row stays pinned. */}
      <header className="sticky top-0 z-50 border-b border-border bg-surface lg:-top-24">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:grid lg:h-24 lg:grid-cols-[1fr_auto_1fr] lg:px-8">
          <p className="hidden text-[15px] text-muted lg:block" suppressHydrationWarning>
            {today}
          </p>

          <Link href="/" aria-label="The Top Interview" className="min-w-0">
            <Logo large />
          </Link>

          <div className="flex items-center justify-end gap-1">
            <LanguageToggle className="mr-1 hidden sm:flex" />
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={dict.nav.search}
              className="hidden h-10 w-10 items-center justify-center rounded-full transition hover:bg-surface-muted sm:flex lg:hidden"
            >
              <Search size={19} />
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={dict.nav.toggleMenu}
              aria-expanded={menuOpen}
              className="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-surface-muted lg:hidden"
            >
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        <div className="hidden border-t border-border lg:block">
          <div className="mx-auto flex max-w-7xl items-stretch justify-between px-8">
            <nav className="flex gap-x-4 xl:gap-x-7">
              {nav.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex h-12 items-center whitespace-nowrap text-[15px] transition-colors xl:text-base",
                      active ? "font-bold text-foreground" : "font-medium text-muted hover:text-foreground"
                    )}
                  >
                    {dict.nav[item.key]}
                    {active && <span aria-hidden className="slant absolute inset-x-0 -bottom-px h-[5px] bg-marigold" />}
                  </Link>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={dict.nav.search}
              className="-mr-3 flex h-12 w-11 items-center justify-center transition-colors hover:text-brand"
            >
              <Search size={19} />
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav className="max-h-[calc(100dvh-8rem)] overflow-y-auto border-t border-border px-4 pb-6 pt-2 lg:hidden">
            <ul className="divide-y divide-border">
              {nav.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={cn("headline block py-3 text-[1.375rem]", isActive(item.href) && "text-brand")}
                  >
                    {dict.nav[item.key]}
                  </Link>
                </li>
              ))}
            </ul>
            <LanguageToggle className="mt-5 w-fit sm:hidden" />
          </nav>
        )}
      </header>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
