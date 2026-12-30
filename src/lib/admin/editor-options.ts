import { can } from "@/lib/admin/roles";
import { cmsGet, cmsList, staffGet, staffList } from "@/lib/admin/server";
import type { Named, StateRow } from "@/lib/admin/types";
import type { UserRole } from "@/types/domain";

export interface EditorOptions {
  categories: Named[];
  states: StateRow[];
  /** Empty for reporters: they always write under their own name. */
  reporters: Named[];
  me: { id: string; name: string; reporter: Named | null };
}

export async function loadEditorOptions(role: UserRole, panel: "admin" | "staff" = "admin"): Promise<EditorOptions> {
  const get = panel === "staff" ? staffGet : cmsGet;
  const list = panel === "staff" ? staffList : cmsList;
  const writes = can(role, "content.write");
  const [me, categories, states, reporters] = await Promise.all([
    get<EditorOptions["me"]>("me/"),
    writes ? list<Named>("categories/") : [],
    writes ? list<StateRow>("states/") : [],
    can(role, "content.publish") ? list<Named>("reporters/") : [],
  ]);
  return { me, categories, states, reporters };
}
