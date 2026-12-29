"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Download, ExternalLink, Film, ImageOff, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { Button, EmptyState, Field, Input, Notice, Panel } from "@/components/admin/ui";
import { cms } from "@/lib/admin/client";
import { fileSize, type Submission, type SubmissionFile } from "@/lib/admin/submissions";
import { istDateTime } from "@/lib/admin/time";
import { cn } from "@/lib/utils";

const TOOL = "flex h-11 min-w-11 items-center justify-center rounded-sm border border-border bg-surface transition hover:bg-surface-muted disabled:opacity-40";

/** Shows the cleaned copies. Opening or downloading an original goes through the API, which logs it. */
export function MediaViewer({ submission, onExpired }: { submission: Submission; onExpired: () => void }) {
  const files = submission.media;
  const [index, setIndex] = useState(0);
  const file = files[index];
  if (!file) return <Panel title="Photos and videos"><EmptyState title="No photo or video">Ask the sender for one before you mark this as verified.</EmptyState></Panel>;
  return (
    <Panel title="Photos and videos" action={files.length > 1 && <span className="text-[15px] tabular-nums text-muted">{index + 1} of {files.length}</span>}>
      <OneFile key={file.id} submission={submission} file={file} onExpired={onExpired} />
      {files.length > 1 && (
        <div className="mt-4 flex items-center gap-2 border-t border-border pt-4">
          <button type="button" aria-label="Previous file" disabled={index === 0} onClick={() => setIndex(index - 1)} className={TOOL}><ChevronLeft size={20} /></button>
          <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto p-1">
            {files.map((item, i) => (
              <button key={item.id} type="button" aria-label={`Show file ${i + 1}`} aria-current={i === index} onClick={() => setIndex(i)} className={cn("flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-surface-muted text-muted", i === index && "outline-2 outline-offset-2 outline-accent")}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a private link that works for 10 minutes */}
                {item.isVideo ? <Film size={20} /> : item.previewUrl ? <img src={item.previewUrl} alt="" className="h-full w-full object-cover" /> : <ImageOff size={20} />}
              </button>
            ))}
          </div>
          <button type="button" aria-label="Next file" disabled={index === files.length - 1} onClick={() => setIndex(index + 1)} className={TOOL}><ChevronRight size={20} /></button>
        </div>
      )}
    </Panel>
  );
}

function OneFile({ submission, file, onExpired }: { submission: Submission; file: SubmissionFile; onExpired: () => void }) {
  const [zoom, setZoom] = useState(1);
  const [turn, setTurn] = useState(0);
  const [oldUrl, setOldUrl] = useState("");
  const [name, setName] = useState(file.downloadName);
  const [error, setError] = useState("");
  const url = file.previewUrl ?? oldUrl;
  const closed = Boolean(file.deletedAt) || file.scan === "INFECTED";
  const { canVerify } = submission;

  async function getLink(options: { original?: boolean; download?: boolean }) {
    setError("");
    try {
      return (await cms<{ url: string }>(`submissions/${submission.id}/file`, "POST", { mediaId: file.id, name, ...options })).url;
    } catch (err) {
      setError((err as Error).message);
      return null;
    }
  }

  async function openOriginal() {
    // Open the tab now: browsers block tabs that open after waiting.
    const tab = window.open("", "_blank");
    const link = await getLink({ original: true });
    if (link && tab) {
      tab.opener = null;
      tab.location.href = link;
    } else tab?.close();
  }

  async function download(original: boolean) {
    const link = await getLink({ original, download: true });
    if (link) window.location.href = link;
  }

  const meta = file.metadata;
  const facts: [string, React.ReactNode][] = [
    ["Type", file.mimeType || (file.isVideo ? "Video, type not checked" : "Not checked")],
    ["Size", fileSize(file.size)],
    ["Received", istDateTime(file.createdAt)],
  ];
  if (meta.width && meta.height) facts.push(["Dimensions", `${meta.width} x ${meta.height}`]);
  if (meta.seconds) facts.push(["Length", `${Math.floor(meta.seconds / 60)}:${String(Math.round(meta.seconds % 60)).padStart(2, "0")}`]);
  if (canVerify && !file.isOldLink && !file.deletedAt) {
    facts.push(["Date taken", meta.takenAt ? meta.takenAt.replace("T", ", ").slice(0, 17) : "The file does not say"]);
    if (meta.camera) facts.push(["Camera", meta.camera]);
    facts.push(["Place taken", meta.latitude !== undefined && meta.longitude !== undefined
      ? <a key="map" href={`https://www.google.com/maps?q=${meta.latitude},${meta.longitude}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent underline underline-offset-4">{meta.latitude.toFixed(4)}, {meta.longitude.toFixed(4)} on the map</a>
      : "The file does not say"]);
  }

  return (
    <div className="space-y-4">
      {file.warnings.length > 0 && <Notice tone="info">{file.warnings.map((warning) => <p key={warning}>{warning}</p>)}</Notice>}
      {error && <Notice>{error}</Notice>}
      {closed || !url ? (
        <div className="flex aspect-video flex-col items-center justify-center gap-3 rounded-sm bg-surface-muted p-4 text-center text-muted">
          <ImageOff size={30} aria-hidden />
          <p>{file.deletedAt ? `This file was deleted on ${istDateTime(file.deletedAt)}.` : file.scan === "INFECTED" ? "This file stays closed because the virus scan found a problem." : canVerify ? "There is no safe copy to show here." : "Only an editor can open this file."}</p>
          {!closed && canVerify && file.isOldLink && <Button variant="secondary" onClick={async () => setOldUrl((await getLink({})) ?? "")}>Show the file</Button>}
        </div>
      ) : file.isVideo ? (
        <video src={url} controls playsInline preload="metadata" onError={onExpired} className="max-h-[70dvh] w-full rounded-sm bg-black" />
      ) : (
        <>
          <div tabIndex={0} role="group" aria-label="Photo. Scroll to move around when it is zoomed in." className="flex max-h-[70dvh] overflow-auto rounded-sm bg-surface-muted">
            {/* A square frame keeps a turned photo fully visible. */}
            <div className={cn("m-auto flex shrink-0 items-center justify-center", turn % 2 === 1 && "aspect-square")} style={{ width: `${zoom * 100}%` }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a private link that works for 10 minutes */}
              <img src={url} alt="Sent by the reader" onError={onExpired} style={{ transform: `rotate(${turn * 90}deg)` }} className={cn("mx-auto max-w-full transition-transform", zoom === 1 && turn % 2 === 0 && "max-h-[70dvh]", zoom > 1 && "w-full")} />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" aria-label="Zoom out" disabled={zoom === 1} onClick={() => setZoom(Math.max(1, zoom - 0.5))} className={TOOL}><ZoomOut size={19} /></button>
            <span aria-live="polite" className="w-12 text-center text-[15px] tabular-nums text-muted">{zoom * 100}%</span>
            <button type="button" aria-label="Zoom in" disabled={zoom === 4} onClick={() => setZoom(Math.min(4, zoom + 0.5))} className={TOOL}><ZoomIn size={19} /></button>
            <button type="button" aria-label="Rotate" onClick={() => setTurn((turn + 1) % 4)} className={TOOL}><RotateCw size={19} /></button>
          </div>
        </>
      )}

      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[15px]">
        {facts.map(([label, value]) => <div key={label} className="contents"><dt className="text-muted">{label}</dt><dd className="break-words">{value}</dd></div>)}
      </dl>

      {!closed && (canVerify || file.canUse) && (
        <div className="space-y-3 border-t border-border pt-4">
          <Field label="File name for the download" htmlFor={`name-${file.id}`}><Input id={`name-${file.id}`} value={name} onChange={(event) => setName(event.target.value)} /></Field>
          <div className="flex flex-wrap gap-2">
            {canVerify && <Button onClick={() => download(true)}><Download size={18} aria-hidden /> Download original</Button>}
            {canVerify && <Button variant="secondary" onClick={openOriginal}><ExternalLink size={18} aria-hidden /> Open original</Button>}
            {file.canUse && <Button variant="secondary" onClick={() => download(false)}>Download without camera details</Button>}
          </div>
          {canVerify && <p className="text-sm text-muted">Every time someone opens or downloads an original, it is written in the history below.</p>}
        </div>
      )}
    </div>
  );
}
