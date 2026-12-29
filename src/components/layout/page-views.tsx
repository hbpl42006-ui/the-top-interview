"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** Counts page views without cookies. Off unless NEXT_PUBLIC_ANALYTICS_ENABLED is "true". */
export function PageViews() {
  const pathname = usePathname();
  const last = useRef("");

  useEffect(() => {
    if (last.current === pathname || new URLSearchParams(window.location.search).has("preview")) return;
    // Only the first page of a visit has an outside referrer.
    const referrer = last.current ? "" : document.referrer;
    last.current = pathname;
    navigator.sendBeacon("/api/track", new Blob([JSON.stringify({ path: pathname, referrer })], { type: "application/json" }));
  }, [pathname]);

  return null;
}
