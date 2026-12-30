"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LockOpen, ShieldAlert } from "lucide-react";
import { Button, Notice, Panel } from "@/components/admin/ui";
import { cms } from "@/lib/admin/client";
import { istDateTime } from "@/lib/admin/time";

export interface AlertsData {
  notices: { id: string; title: string; body: string; createdAt: string }[];
  locked: { id: string; name: string; email: string; lockedUntil: string }[];
}

export function SecurityAlerts({ initial }: { initial: AlertsData }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (initial.notices.length === 0 && initial.locked.length === 0) return null;

  async function unlock(id: string) {
    setBusy(true);
    setError("");
    try {
      await cms(`users/${id}/unlock`, "POST", {}, { apiBase: "/api/cms" });
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function markRead() {
    setBusy(true);
    setError("");
    try {
      await cms("alerts", "POST", {}, { apiBase: "/api/cms" });
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Security alerts"
      action={
        initial.notices.length > 0 && (
          <Button variant="secondary" disabled={busy} onClick={markRead}>
            Mark notices read
          </Button>
        )
      }
    >
      <div className="space-y-3">
        {error && <Notice>{error}</Notice>}
        {initial.locked.length > 0 && (
          <ul className="divide-y divide-border rounded-sm border border-brand/40 bg-brand/5">
            {initial.locked.map((account) => (
              <li key={account.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-semibold text-foreground">
                    <ShieldAlert size={16} className="shrink-0 text-brand" aria-hidden />
                    {account.name} ({account.email})
                  </p>
                  <p className="text-sm text-muted">Locked until {istDateTime(account.lockedUntil)}</p>
                </div>
                <Button variant="secondary" disabled={busy} onClick={() => unlock(account.id)}>
                  <LockOpen size={15} aria-hidden /> Unlock
                </Button>
              </li>
            ))}
          </ul>
        )}
        {initial.notices.length > 0 && (
          <ul className="divide-y divide-border">
            {initial.notices.map((notice) => (
              <li key={notice.id} className="py-2">
                <p className="font-semibold">{notice.title}</p>
                <p className="text-sm text-muted">{notice.body}</p>
                <p className="text-xs text-muted">{istDateTime(notice.createdAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}
