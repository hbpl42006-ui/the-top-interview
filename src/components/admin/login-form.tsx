"use client";

import { useActionState } from "react";
import { AlertTriangle } from "lucide-react";
import { authenticate } from "@/app/admin/login/actions";

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [error, formAction, pending] = useActionState(authenticate, undefined);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <div>
        <label htmlFor="login-email" className="mb-1.5 block text-[15px] font-semibold">Email</label>
        <input
          id="login-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="w-full rounded-sm border border-border bg-background px-3 py-2.5 text-base outline-none focus:border-accent"
        />
      </div>
      <div>
        <label htmlFor="login-password" className="mb-1.5 block text-[15px] font-semibold">Password</label>
        <input
          id="login-password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="w-full rounded-sm border border-border bg-background px-3 py-2.5 text-base outline-none focus:border-accent"
        />
      </div>
      {error && (
        <p className="flex items-center gap-1.5 text-sm font-medium text-brand">
          <AlertTriangle size={15} /> {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-sm bg-brand py-2.5 text-base font-semibold text-white transition hover:bg-brand-dark disabled:opacity-60"
      >
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
