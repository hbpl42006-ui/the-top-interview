"use client";

import { useState } from "react";
import { CheckCircle2, Mail, XCircle } from "lucide-react";
import { Button, Notice, Panel } from "@/components/admin/ui";
import { cms } from "@/lib/admin/client";

export interface SystemFlags {
  email: boolean;
  emailFrom: string;
  cloudinary: boolean;
  virusScan: boolean;
  proxySecret: boolean;
  djangoAdmin: boolean;
  debug: boolean;
}

export function SystemStatus({ initial }: { initial: SystemFlags }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function sendTestEmail() {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const result = await cms<{ detail: string }>("system", "POST", {}, { apiBase: "/api/cms" });
      setNotice(result.detail);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const checks = [
    { label: "SMTP email", ok: initial.email, hint: initial.email ? `Sender: ${initial.emailFrom || "Default"}` : "Not configured" },
    { label: "Cloudinary uploads", ok: initial.cloudinary, hint: initial.cloudinary ? "Connected" : "Missing credentials" },
    { label: "ClamAV virus scan", ok: initial.virusScan, hint: initial.virusScan ? "Active" : "Optional, not configured" },
    { label: "Proxy shared secret", ok: initial.proxySecret, hint: initial.proxySecret ? "Configured" : "Set for accurate rate limits" },
    { label: "Django /admin/ IP allowlist", ok: initial.djangoAdmin, hint: initial.djangoAdmin ? "Restricted to allowed IPs" : "Hidden from all IPs" },
    { label: "DEBUG mode off", ok: !initial.debug, hint: initial.debug ? "DEBUG is currently enabled" : "Production safe" },
  ];

  return (
    <div className="space-y-6">
      <Panel title="Service checks (Super Admin only)">
        <p className="mb-4 text-sm text-muted">
          Secret keys are never displayed here. Staff accounts cannot access this page.
        </p>
        <ul className="divide-y divide-border">
          {checks.map((check) => (
            <li key={check.label} className="flex items-center justify-between gap-4 py-3">
              <div>
                <p className="font-semibold">{check.label}</p>
                <p className="text-sm text-muted">{check.hint}</p>
              </div>
              {check.ok ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-700 dark:text-green-400">
                  <CheckCircle2 size={18} aria-hidden /> OK
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700 dark:text-amber-300">
                  <XCircle size={18} aria-hidden /> Check
                </span>
              )}
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="SMTP test email">
        <div className="space-y-3">
          {notice && <Notice tone="success">{notice}</Notice>}
          {error && <Notice>{error}</Notice>}
          <p className="text-sm text-muted">
            Sends a test email to your signed-in Super Admin address to verify mail delivery.
          </p>
          <Button onClick={sendTestEmail} disabled={busy || !initial.email}>
            <Mail size={16} aria-hidden />
            {busy ? "Sending..." : "Send test email"}
          </Button>
        </div>
      </Panel>
    </div>
  );
}
