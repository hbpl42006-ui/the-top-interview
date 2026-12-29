"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { IconButton } from "@/components/admin/resource-manager";
import { Button, Field, Input, Select, Textarea } from "@/components/admin/ui";
import type { StoryExtra, StoryType } from "@/lib/admin/types";

const GUEST_GROUPS = ["Politicians", "Government Officials", "Entrepreneurs", "Teachers", "Doctors", "Students", "Social Workers", "Celebrities", "Experts", "Local Leaders", "Common People", "Industry Experts"];

interface Props { type: StoryType; extra: StoryExtra; onChange: (changes: StoryExtra) => void; canFactCheck: boolean }

/** The fields that only one type of story has. */
export function TypeFields({ type, extra, onChange, canFactCheck }: Props) {
  const text = (key: keyof StoryExtra, label: string, props: { hint?: string; placeholder?: string; required?: boolean } = {}) => (
    <Field label={label} htmlFor={`extra-${key}`} hint={props.hint} required={props.required}>
      <Input id={`extra-${key}`} placeholder={props.placeholder} value={(extra[key] as string) ?? ""} onChange={(event) => onChange({ [key]: event.target.value })} />
    </Field>
  );
  const video = text("videoUrl", "YouTube video link", { placeholder: "https://youtu.be/...", hint: "Paste the normal link from YouTube" });
  const place = text("locationLabel", "Exact place name", { placeholder: "Tamkuhi Raj, Kushinagar", hint: "Shown instead of the city, for example a village" });

  if (type === "INTERVIEW") {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {text("guestName", "Guest name", { required: true })}
        {text("guestDesignation", "Who they are", { placeholder: "Principal, Government School" })}
        <Field label="Guest group" htmlFor="extra-group">
          <Select id="extra-group" value={extra.interviewCategory ?? ""} onChange={(event) => onChange({ interviewCategory: event.target.value })}>
            <option value="">Not set</option>
            {[...new Set([...GUEST_GROUPS, ...(extra.interviewCategory ? [extra.interviewCategory] : [])])].map((group) => <option key={group}>{group}</option>)}
          </Select>
        </Field>
        {text("duration", "Length", { placeholder: "24:10" })}
        <div className="sm:col-span-2">{video}</div>
        <div className="sm:col-span-2"><ImageUploadField name="guest-photo" label="Guest photo" context="interviews" value={extra.guestPhoto ?? ""} onChange={(url) => onChange({ guestPhoto: url })} /></div>
      </div>
    );
  }
  if (type === "GROUND_REPORT") {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {video}
        {text("duration", "Video length", { placeholder: "8:45" })}
        {place}
        {text("mapQuery", "Place on the map", { placeholder: "Tamkuhi Raj, Uttar Pradesh", hint: "What you would type into Google Maps" })}
      </div>
    );
  }
  if (type === "SPECIAL_REPORT") {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">{text("seriesName", "Series name", { hint: "If this is part of a series" })}{place}</div>
        <Rows
          title="Chapters" addLabel="Add chapter" rows={extra.chapters ?? []} empty={{ title: "", body: "" }} onChange={(chapters) => onChange({ chapters })}
          render={(row, set, n) => (
            <>
              <Input aria-label={`Chapter ${n} title`} placeholder="Chapter title" value={row.title} onChange={(event) => set({ ...row, title: event.target.value })} />
              <Textarea aria-label={`Chapter ${n} text`} placeholder="Chapter text" rows={5} value={row.body} onChange={(event) => set({ ...row, body: event.target.value })} />
            </>
          )}
        />
        <Rows
          title="Timeline" addLabel="Add date" rows={extra.timeline ?? []} empty={{ date: "", event: "" }} onChange={(timeline) => onChange({ timeline })}
          render={(row, set, n) => (
            <>
              <Input aria-label={`Timeline ${n} date`} placeholder="March 2026" value={row.date} onChange={(event) => set({ ...row, date: event.target.value })} />
              <Input aria-label={`Timeline ${n} event`} placeholder="What happened" value={row.event} onChange={(event) => set({ ...row, event: event.target.value })} />
            </>
          )}
        />
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {text("subheadline", "Line under the title", { hint: "One sentence that adds to the title" })}
      <KeyPoints points={extra.keyPoints ?? []} onChange={(keyPoints) => onChange({ keyPoints })} />
      <div className="grid gap-4 sm:grid-cols-2">
        {text("quoteText", "Big quote", { hint: "Shown large in the middle of the story" })}
        {text("quoteAttribution", "Who said it")}
        {video}
        {place}
        <Field label="Label" htmlFor="extra-label" hint="Paid stories must be marked as sponsored">
          <Select id="extra-label" value={extra.contentLabel ?? "NEWS"} onChange={(event) => onChange({ contentLabel: event.target.value })}>
            <option value="NEWS">News</option><option value="OPINION">Opinion</option><option value="SPONSORED">Sponsored</option>
          </Select>
        </Field>
        {canFactCheck && (
          <Field label="Fact check badge" htmlFor="extra-fact" hint="Choose Verified only after someone has really checked the facts">
            <Select id="extra-fact" value={extra.factCheck ?? ""} onChange={(event) => onChange({ factCheck: event.target.value })}>
              <option value="">No badge</option><option value="VERIFIED">Verified</option><option value="UNDER_REVIEW">Under review</option><option value="DISPUTED">Disputed</option>
            </Select>
          </Field>
        )}
      </div>
    </div>
  );
}

function KeyPoints({ points, onChange }: { points: string[]; onChange: (points: string[]) => void }) {
  // Keep what is typed, empty lines included, and pass on only real points.
  const [text, setText] = useState(points.join("\n"));
  return (
    <Field label="Key points" htmlFor="extra-points" hint="One on each line. Shown in a box at the top.">
      <Textarea id="extra-points" rows={3} value={text} onChange={(event) => { setText(event.target.value); onChange(event.target.value.split("\n").map((line) => line.trim()).filter(Boolean)); }} />
    </Field>
  );
}

function Rows<T>({ title, addLabel, rows, empty, onChange, render }: { title: string; addLabel: string; rows: T[]; empty: T; onChange: (rows: T[]) => void; render: (row: T, set: (row: T) => void, number: number) => React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-[15px] font-semibold">{title}</h3>
      <div className="space-y-3">
        {rows.map((row, i) => (
          <div key={i} className="flex gap-1 rounded-sm border border-border p-3">
            <div className="min-w-0 flex-1 space-y-2">{render(row, (next) => onChange(rows.map((old, n) => (n === i ? next : old))), i + 1)}</div>
            <IconButton label={`Remove ${title.toLowerCase()} ${i + 1}`} onClick={() => onChange(rows.filter((_, n) => n !== i))}><Trash2 size={17} /></IconButton>
          </div>
        ))}
      </div>
      <Button variant="secondary" className="mt-3" onClick={() => onChange([...rows, empty])}><Plus size={17} aria-hidden /> {addLabel}</Button>
    </div>
  );
}
