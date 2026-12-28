"use client";

import { useState, type FormEvent } from "react";
import { Mail, CheckCircle2 } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { cn } from "@/lib/utils";

export function NewsletterForm({ compact = false }: { compact?: boolean }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const { dict } = useLanguage();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.includes("@")) {
      setStatus("error");
      return;
    }
    setStatus("loading");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) throw new Error("failed");
      setStatus("done");
      setEmail("");
    } catch {
      setStatus("error");
    }
  }

  if (status === "done") {
    return (
      <div className={cn("flex items-center gap-2 text-sm font-semibold text-brand", compact && "text-foreground")}>
        <CheckCircle2 size={18} /> {dict.newsletter.subscribed}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full max-w-md gap-2">
      <div className="relative flex-1">
        <Mail size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={dict.newsletter.placeholder}
          aria-label={dict.newsletter.placeholder}
          className={cn(
            "h-12 w-full rounded-sm border border-border bg-surface pl-10 pr-3 text-base text-foreground transition-colors placeholder:text-muted focus:border-charcoal",
            compact && "h-11"
          )}
        />
      </div>
      <button
        type="submit"
        disabled={status === "loading"}
        className="shrink-0 rounded-sm bg-brand px-5 text-base font-semibold text-white transition hover:bg-brand-dark disabled:opacity-60"
      >
        {status === "loading" ? dict.newsletter.subscribing : dict.newsletter.subscribe}
      </button>
    </form>
  );
}
