import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const FIELD =
  "w-full rounded-sm border border-border bg-background px-3 py-2.5 text-base text-foreground outline-none transition placeholder:text-muted/70 focus:border-accent disabled:opacity-60";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(FIELD, className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(FIELD, "resize-y leading-relaxed", className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(FIELD, "min-w-0 truncate", className)} {...props} />;
}

export function Field({ label, htmlFor, hint, error, required, children }: { label: string; htmlFor?: string; hint?: ReactNode; error?: string; required?: boolean; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="mb-1.5 block text-[15px] font-semibold">
        {label} {required && <span className="font-normal text-muted">(needed)</span>}
      </label>
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-sm font-medium text-brand dark:text-brand-light">{error}</p>
      ) : (
        hint && <p className="mt-1.5 text-sm text-muted">{hint}</p>
      )}
    </div>
  );
}

const BUTTONS = {
  primary: "bg-brand text-white hover:bg-brand-dark",
  secondary: "border border-border bg-surface text-foreground hover:border-foreground/40 hover:bg-surface-muted",
  danger: "border border-brand/50 text-brand hover:bg-brand hover:text-white dark:text-brand-light dark:hover:text-white",
  ghost: "text-foreground hover:bg-surface-muted",
};

export function buttonClass(variant: keyof typeof BUTTONS = "primary", className?: string) {
  return cn(
    "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-sm px-4 text-[15px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60",
    BUTTONS[variant],
    className
  );
}

export function Button({ variant = "primary", className, type = "button", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BUTTONS }) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />;
}

export function Panel({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-md border border-border bg-surface p-4 sm:p-5", className)}>
      {title && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-sm border border-dashed border-border px-4 py-8 text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-md text-[15px] text-muted">{children}</div>}
    </div>
  );
}

export function Notice({ tone = "error", children }: { tone?: "error" | "info" | "success"; children: ReactNode }) {
  const tones = {
    error: "border-brand/50 bg-brand/10",
    info: "border-marigold/60 bg-marigold/10",
    success: "border-green-600/40 bg-green-600/10",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("rounded-sm border px-3 py-2.5 text-[15px]", tones[tone])}>
      {children}
    </div>
  );
}
