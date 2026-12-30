"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePanel } from "@/components/admin/panel-context";
import { Notice, Panel } from "@/components/admin/ui";
import { cms } from "@/lib/admin/client";
import type { Submission } from "@/lib/admin/submissions";
import { textLang } from "@/lib/utils";

/** The reader's own words, next to the editor for reference only. */
export function SubmissionReference({ id }: { id: string }) {
  const { basePath } = usePanel();
  const [item, setItem] = useState<Submission | null>(null);
  useEffect(() => {
    let current = true;
    // Someone who may edit the article but not see the submission just does not get this box.
    cms<Submission>(`submissions/${id}`).then((data) => current && setItem(data)).catch(() => undefined);
    return () => { current = false; };
  }, [id]);
  if (!item) return null;
  return (
    <Panel title="What the reader sent" action={<Link href={`${basePath}/submissions/${item.id}`} className="shrink-0 text-[15px] font-semibold text-accent underline-offset-4 hover:underline">#{item.ref}</Link>}>
      <div tabIndex={0} role="group" aria-label="Text from the reader" className="max-h-72 overflow-y-auto rounded-sm bg-surface-muted p-3"><p lang={textLang(item.description)} className="whitespace-pre-line break-words text-[15px]">{item.description}</p></div>
      <p className="mt-2 break-words text-[15px] text-muted">{item.location}. Credit on the website: {item.creditName ? item.sender.name : "Citizen reporter"}.</p>
      <p className="mt-2 text-sm text-muted">Write the story in your own words. This text is never published.</p>
      {item.status !== "VERIFIED" && item.status !== "PUBLISHED" && <div className="mt-3"><Notice tone="info">The submission is not verified now, so this article cannot be published yet.</Notice></div>}
    </Panel>
  );
}
