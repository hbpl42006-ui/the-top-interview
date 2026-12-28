"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { X, Megaphone } from "lucide-react";
import { PublicVoiceForm } from "@/components/public-voice/public-voice-form";
import { usePodcastPlayer } from "@/components/podcast/podcast-player-context";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/providers/language-provider";

export function FloatingTipButton() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { currentEpisode } = usePodcastPlayer();
  const { dict } = useLanguage();

  if (pathname === "/public-voice") return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={dict.floatingTip.button}
        className={cn(
          "fixed right-4 z-40 flex h-12 min-w-12 items-center justify-center gap-2 rounded-full bg-brand text-base font-semibold text-white shadow-lg shadow-ink/25 transition-colors hover:bg-brand-dark sm:px-5 lg:right-6",
          currentEpisode ? "bottom-[9.25rem] lg:bottom-24" : "bottom-20 lg:bottom-6"
        )}
      >
        <Megaphone size={18} />
        <span className="hidden sm:inline">{dict.floatingTip.button}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/70 p-0 sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-xl bg-background p-6 sm:rounded-xl sm:p-8">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <span className="text-sm font-bold text-accent">{dict.floatingTip.eyebrow}</span>
                <h2 className="headline text-2xl">{dict.floatingTip.heading}</h2>
                <p className="mt-1 text-sm text-muted">{dict.floatingTip.description}</p>
              </div>
              <button
                onClick={() => setOpen(false)}
                aria-label={dict.floatingTip.close}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition hover:bg-surface-muted"
              >
                <X size={20} />
              </button>
            </div>
            <PublicVoiceForm onSuccess={() => setTimeout(() => setOpen(false), 2500)} />
          </div>
        </div>
      )}
    </>
  );
}
