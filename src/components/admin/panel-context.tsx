"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { setActiveApiBase } from "@/lib/admin/client";

export interface PanelConfig {
  basePath: "/admin" | "/staff";
  apiBase: "/api/cms" | "/api/staff";
}

const DEFAULT_PANEL: PanelConfig = {
  basePath: "/admin",
  apiBase: "/api/cms",
};

const PanelContext = createContext<PanelConfig>(DEFAULT_PANEL);

export function PanelProvider({ value, children }: { value: PanelConfig; children: ReactNode }) {
  // Set synchronously for client fetches triggered during initial render effects,
  // and keep it synced whenever switching between /admin and /staff.
  setActiveApiBase(value.apiBase);
  useEffect(() => {
    setActiveApiBase(value.apiBase);
  }, [value.apiBase]);

  return <PanelContext.Provider value={value}>{children}</PanelContext.Provider>;
}

export function usePanel(): PanelConfig {
  return useContext(PanelContext);
}
