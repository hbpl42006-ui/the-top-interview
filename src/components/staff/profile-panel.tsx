"use client";

import { useState } from "react";
import { Button, Field, Input, Notice, Panel } from "@/components/admin/ui";
import { PasswordChangeForm } from "@/components/staff/password-form";
import { ROLE_LABELS } from "@/lib/admin/roles";
import { staffApi } from "@/lib/admin/client";
import type { UserRole } from "@/types/domain";

export interface StaffProfile {
  name: string;
  email: string;
  role: UserRole;
  reporter: { name: string; slug: string; designation: string; photo: string } | null;
}

export function ProfilePanel({ initial }: { initial: StaffProfile }) {
  const [profile, setProfile] = useState(initial);
  const [name, setName] = useState(initial.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function saveName(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const updated = await staffApi<StaffProfile>("profile", "PATCH", { name });
      setProfile(updated);
      setName(updated.name);
      setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Panel title="Profile details">
        <form onSubmit={saveName} className="space-y-4">
          {error && <Notice>{error}</Notice>}
          {saved && <Notice tone="success">Your name has been updated.</Notice>}
          <Field label="Display name" htmlFor="profile-name" required>
            <Input
              id="profile-name"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Email" htmlFor="profile-email">
            <Input id="profile-email" value={profile.email} disabled />
          </Field>
          <Field label="Role" htmlFor="profile-role">
            <Input id="profile-role" value={ROLE_LABELS[profile.role]} disabled />
          </Field>
          {profile.reporter && (
            <div className="flex items-center gap-3 rounded-sm border border-border bg-surface-muted p-3">
              {profile.reporter.photo && (
                // eslint-disable-next-line @next/next/no-img-element -- external reporter avatar
                <img src={profile.reporter.photo} alt={profile.reporter.name} className="h-12 w-12 rounded-full object-cover" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Linked reporter page</p>
                <p className="truncate font-semibold">{profile.reporter.name}</p>
                <p className="truncate text-sm text-muted">{profile.reporter.designation}</p>
              </div>
            </div>
          )}
          <Button type="submit" disabled={busy || name.trim() === profile.name}>
            {busy ? "Saving..." : "Save name"}
          </Button>
        </form>
      </Panel>

      <Panel title="Change password">
        <p className="mb-4 text-sm text-muted">
          Changing your password signs out other devices. You will sign in again right after.
        </p>
        <PasswordChangeForm />
      </Panel>
    </div>
  );
}
