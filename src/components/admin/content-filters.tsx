"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search, SlidersHorizontal } from "lucide-react";
import { usePanel } from "@/components/admin/panel-context";
import { Button, Input, Select } from "@/components/admin/ui";
import { STATUS_LABELS, STORY_TYPES, type Named } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

const STATUSES = ["DRAFT", "NEEDS_INFO", "IN_REVIEW", "SCHEDULED", "PUBLISHED", "ARCHIVED", "TRASH"];

/** Search and filters. The choices live in the address, so a filtered list can be bookmarked or shared. */
export function ContentFilters({ filters, categories, reporters }: { filters: Record<string, string>; categories: Named[]; reporters: Named[] }) {
  const router = useRouter();
  const { basePath } = usePanel();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState(filters.q ?? "");
  const extraCount = ["type", "category", "reporter", "from", "to", "needsImage"].filter((key) => filters[key]).length;
  const [open, setOpen] = useState(extraCount > 0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function apply(changes: Record<string, string>) {
    clearTimeout(timer.current);
    const next = Object.fromEntries(Object.entries({ ...filters, q: search.trim(), ...changes }).filter(([, value]) => value));
    startTransition(() => router.replace(`${basePath}/content?${new URLSearchParams(next)}`, { scroll: false }));
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          {pending ? <Loader2 size={17} aria-hidden className="absolute left-3 top-1/2 -mt-2 animate-spin text-muted" /> : <Search size={17} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -mt-2 text-muted" />}
          <Input
            type="search"
            aria-label="Search stories"
            placeholder="Search by title or guest"
            value={search}
            onChange={(event) => {
              const value = event.target.value;
              setSearch(value);
              clearTimeout(timer.current);
              timer.current = setTimeout(() => apply({ q: value.trim() }), 400);
            }}
            className="pl-10"
          />
        </div>
        <Button variant="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>
          <SlidersHorizontal size={18} aria-hidden /> Filters{extraCount > 0 && ` (${extraCount})`}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Status">
        {["", ...STATUSES].map((status) => {
          const active = (filters.status ?? "") === status;
          return (
            <button key={status} type="button" aria-pressed={active} onClick={() => apply({ status })} className={cn("min-h-10 rounded-sm border px-3 text-[15px] font-semibold transition", active ? "border-foreground bg-foreground text-background" : "border-border bg-surface hover:bg-surface-muted")}>
              {status ? STATUS_LABELS[status] : "All"}
            </button>
          );
        })}
      </div>

      {open && (
        <div className="grid gap-3 rounded-md border border-border bg-surface p-3 sm:grid-cols-2 lg:grid-cols-5">
          <FilterLabel text="Type">
            <Select value={filters.type ?? ""} onChange={(e) => apply({ type: e.target.value })}>
              <option value="">All types</option>
              {Object.entries(STORY_TYPES).map(([value, type]) => <option key={value} value={value}>{type.plural}</option>)}
            </Select>
          </FilterLabel>
          {categories.length > 0 && (
            <FilterLabel text="Category">
              <Select value={filters.category ?? ""} onChange={(e) => apply({ category: e.target.value })}>
                <option value="">All categories</option>
                {categories.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
              </Select>
            </FilterLabel>
          )}
          {reporters.length > 0 && (
            <FilterLabel text="Reporter">
              <Select value={filters.reporter ?? ""} onChange={(e) => apply({ reporter: e.target.value })}>
                <option value="">All reporters</option>
                {reporters.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
              </Select>
            </FilterLabel>
          )}
          <FilterLabel text="From"><Input type="date" value={filters.from ?? ""} onChange={(e) => apply({ from: e.target.value })} /></FilterLabel>
          <FilterLabel text="To"><Input type="date" value={filters.to ?? ""} onChange={(e) => apply({ to: e.target.value })} /></FilterLabel>
          <label className="flex min-h-11 items-center gap-2 text-[15px] font-semibold sm:col-span-2">
            <input type="checkbox" checked={filters.needsImage === "true"} onChange={(e) => apply({ needsImage: e.target.checked ? "true" : "" })} className="h-5 w-5 accent-brand" /> Only stories that need an image
          </label>
          {extraCount > 0 && <Button variant="ghost" className="justify-self-start" onClick={() => apply({ type: "", category: "", reporter: "", from: "", to: "", needsImage: "" })}>Clear filters</Button>}
        </div>
      )}
    </div>
  );
}

function FilterLabel({ text, children }: { text: string; children: React.ReactNode }) {
  return <label className="block min-w-0 text-[15px] font-semibold"><span className="mb-1 block">{text}</span>{children}</label>;
}
