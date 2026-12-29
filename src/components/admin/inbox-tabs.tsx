import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "submissions", label: "News from readers", href: "/admin/submissions" },
  { key: "comments", label: "Comments", href: "/admin/inbox?tab=comments" },
  { key: "contact", label: "Contact messages", href: "/admin/inbox?tab=contact" },
] as const;

export type InboxTab = (typeof TABS)[number]["key"];

export function InboxTabs({ active, waiting }: { active: InboxTab; waiting: Record<InboxTab, number> }) {
  return (
    <nav aria-label="Inbox" className="flex flex-wrap gap-2">
      {TABS.map((tab) => (
        <Link key={tab.key} href={tab.href} aria-current={tab.key === active ? "page" : undefined} className={cn("flex min-h-11 items-center gap-2 rounded-sm border px-3 text-[15px] font-semibold transition", tab.key === active ? "border-foreground bg-foreground text-background" : "border-border bg-surface hover:bg-surface-muted")}>
          {tab.label}{waiting[tab.key] > 0 && <span className="rounded-sm bg-brand px-1.5 text-sm text-white">{waiting[tab.key]}</span>}
        </Link>
      ))}
    </nav>
  );
}
