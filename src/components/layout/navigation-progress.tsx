"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Hides the bar if a click never leads to a new page. */
const GIVE_UP_MS = 15_000;

/** A thin bar at the top, so a click on any link answers at once even while the next page is still loading. */
export function NavigationProgress() {
  const page = `${usePathname()}?${useSearchParams()}`;
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
      setLoading(true);
      clearTimeout(timer);
      timer = setTimeout(() => setLoading(false), GIVE_UP_MS);
    };
    document.addEventListener("click", onClick, true);
    return () => {
      // Runs when the address changes: the new page is here.
      document.removeEventListener("click", onClick, true);
      clearTimeout(timer);
      setLoading(false);
    };
  }, [page]);

  return loading ? <div aria-hidden className="navigation-progress" /> : null;
}
