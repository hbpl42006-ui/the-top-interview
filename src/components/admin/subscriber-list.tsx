"use client";

import { Download } from "lucide-react";
import { ResourceListDelete } from "@/components/admin/resource-list-delete";
import { Button } from "@/components/admin/ui";
import { istDateTime, istToday } from "@/lib/admin/time";

export interface Subscriber { id: string; email: string; subscribedAt: string; isActive: boolean }

export function SubscriberList({ rows }: { rows: Subscriber[] }) {
  function download() {
    // A leading =, +, - or @ would run as a formula when the file is opened in Excel.
    const safe = (value: string) => `"${value.replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const csv = ["Email,Subscribed", ...rows.filter((row) => row.isActive).map((row) => `${safe(row.email)},${safe(istDateTime(row.subscribedAt))}`)].join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv" }));
    link.download = `subscribers-${istToday()}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg font-semibold">{rows.length === 1 ? "1 subscriber" : `${rows.length} subscribers`}</p>
        {rows.length > 0 && <Button variant="secondary" onClick={download}><Download size={18} aria-hidden /> Download for Excel</Button>}
      </div>
      <ResourceListDelete
        endpoint="newsletter"
        rows={rows.map((row) => ({ id: row.id, title: row.email, subtitle: `Since ${istDateTime(row.subscribedAt)}` }))}
        emptyTitle="No subscribers yet"
        emptyText="People who sign up on the website appear here."
        question="Remove this subscriber?"
      />
    </div>
  );
}
