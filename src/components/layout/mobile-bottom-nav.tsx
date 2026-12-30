"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Newspaper, PlaySquare, Mic2, Megaphone } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { cn } from "@/lib/utils";

const ICONS = { home: Home, newspaper: Newspaper, play: PlaySquare, mic: Mic2, megaphone: Megaphone };

const ITEMS = [
  { key: "home", href: "/", icon: "home" },
  { key: "news", href: "/news", icon: "newspaper" },
  { key: "sendNews", href: "/public-voice", icon: "megaphone" },
  { key: "videos", href: "/videos", icon: "play" },
  { key: "podcasts", href: "/podcasts", icon: "mic" },
] as const;

export function MobileBottomNav({ hidden = [] }: { hidden?: string[] }) {
  const pathname = usePathname();
  const { dict } = useLanguage();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="flex items-stretch justify-between">
        {ITEMS.filter((item) => !hidden.includes(item.href)).map((item) => {
          const Icon = ICONS[item.icon];
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-0.5 whitespace-nowrap py-2 text-sm font-semibold transition-colors",
                  item.key === "sendNews" ? "bg-brand text-white" : active ? "text-brand" : "text-muted"
                )}
              >
                <Icon size={20} />
                {dict.mobileNav[item.key]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
