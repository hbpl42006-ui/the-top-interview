"use client";

import { useState } from "react";
import { Button, Field, Input, Notice } from "@/components/admin/ui";
import { staffApi } from "@/lib/admin/client";
import { logoutPasswordChanged } from "@/app/admin/(dashboard)/logout-action";

export function PasswordChangeForm({ mandatory = false }: { mandatory?: boolean }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (next !== confirm) {
      setError("The two new passwords do not match.");
      return;
    }
    if (next.length < 8) {
      setError("Choose a password with at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      await staffApi("password", "POST", { current, new: next });
      // Django revokes old tokens on password change, so sign in cleanly with the new one.
      await logoutPasswordChanged();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {mandatory && (
        <Notice tone="info">
          For security, you must change your temporary password before opening the workspace.
        </Notice>
      )}
      {error && <Notice>{error}</Notice>}
      <Field label="Current password" htmlFor="pw-current" required>
        <Input
          id="pw-current"
          type="password"
          required
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        />
      </Field>
      <Field label="New password" htmlFor="pw-new" required hint="Use at least 8 characters.">
        <Input
          id="pw-new"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />
      </Field>
      <Field label="Confirm new password" htmlFor="pw-confirm" required>
        <Input
          id="pw-confirm"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </Field>
      <Button type="submit" disabled={busy} className="w-full sm:w-auto">
        {busy ? "Updating..." : "Update password"}
      </Button>
    </form>
  );
}
