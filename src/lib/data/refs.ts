import { cache } from "react";
import { fetchAllRows } from "@/lib/api/client";

/**
 * Some API lists return related records as bare ids. These lookups turn an id
 * into the record. They are supporting data: if one fails, the story still
 * renders, only without that name.
 */
type Row = { id: string };
export interface ReporterRef extends Row { slug: string; name: string }
export interface GuestRef extends Row { slug: string; name: string; designation: string; photo: string }
export interface CityRef extends Row { name: string; state?: { name: string } }

async function byId<T extends Row>(load: () => Promise<T[]>): Promise<Map<string, T>> {
  try {
    return new Map((await load()).map((row) => [row.id, row]));
  } catch {
    return new Map();
  }
}

export const getReporterRefs = cache(() => byId(() => fetchAllRows<ReporterRef>("/api/news/reporters/")));
export const getGuestRefs = cache(() => byId(() => fetchAllRows<GuestRef>("/api/media/guests/")));
export const getCityRefs = cache(() =>
  byId(async () => {
    const states = await fetchAllRows<{ id: string; name: string; cities?: CityRef[] }>("/api/core/states/");
    return states.flatMap((state) => (state.cities ?? []).map((city) => ({ ...city, state: { name: state.name } })));
  })
);

/** Accepts either a nested record or an id. */
export function resolveRef<T extends Row>(value: T | string | null | undefined, refs: Map<string, T>): T | undefined {
  if (!value) return undefined;
  return typeof value === "string" ? refs.get(value) : value;
}
