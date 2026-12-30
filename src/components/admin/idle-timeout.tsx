"use client";

import { useEffect, useRef, useState } from "react";
import { logoutExpired } from "@/app/admin/(dashboard)/logout-action";

const IDLE_MS = 30 * 60 * 1000;
const WARN_MS = 28 * 60 * 1000;

/** Signs staff and admin users out after 30 minutes without activity. */
export function IdleTimeout() {
  const [warning, setWarning] = useState(false);
  const lastActive = useRef(0);

  useEffect(() => {
    lastActive.current = Date.now();
    const bump = () => {
      lastActive.current = Date.now();
      setWarning(false);
    };

    const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "scroll", "touchstart"];
    for (const event of events) {
      window.addEventListener(event, bump, { passive: true });
    }

    const timer = window.setInterval(() => {
      const idle = Date.now() - lastActive.current;
      if (idle >= IDLE_MS) {
        window.clearInterval(timer);
        void logoutExpired();
      } else if (idle >= WARN_MS) {
        setWarning(true);
      }
    }, 15_000);

    return () => {
      window.clearInterval(timer);
      for (const event of events) {
        window.removeEventListener(event, bump);
      }
    };
  }, []);

  if (!warning) return null;

  return (
    <div
      role="alert"
      className="fixed inset-x-4 bottom-20 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-md border border-marigold bg-ink px-4 py-3 text-sm text-white shadow-lg lg:bottom-6"
    >
      <span>You will be signed out in 2 minutes due to inactivity.</span>
      <button
        type="button"
        onClick={() => {
          lastActive.current = Date.now();
          setWarning(false);
        }}
        className="shrink-0 rounded-sm bg-marigold px-3 py-1.5 text-xs font-bold text-ink"
      >
        Stay signed in
      </button>
    </div>
  );
}
