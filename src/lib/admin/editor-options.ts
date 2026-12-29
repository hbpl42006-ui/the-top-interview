import { can } from "@/lib/admin/roles";
import { cmsGet, cmsList } from "@/lib/admin/server";
import type { Named, StateRow } from "@/lib/admin/types";
import type { UserRole } from "@/types/domain";

export interface EditorOptions {
  categories: Named[];
  states: StateRow[];
  /** Empty for reporters: they always write under their own name. */
  reporters: Named[];
  me: { id: string; name: string; reporter: Named | null };
}

export async function loadEditorOptions(role: UserRole): Promise<EditorOptions> {
  const writes = can(role, "content.write");
  const [me, categories, states, reporters] = await Promise.all([
    cmsGet<EditorOptions["me"]>("me/"),
    writes ? cmsList<Named>("categories/") : [],
    writes ? cmsList<StateRow>("states/") : [],
    can(role, "content.publish") ? cmsList<Named>("reporters/") : [],
  ]);
  return { me, categories, states, reporters };
}
