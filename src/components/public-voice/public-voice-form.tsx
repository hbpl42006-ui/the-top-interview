"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { FilePicker } from "@/components/public-voice/file-picker";
import { useLanguage } from "@/components/providers/language-provider";
import { MIN_TEXT, sendToNewsroom } from "@/lib/client/submission-files";
import { TIP_CATEGORIES } from "@/lib/constants";

const FIELD = "w-full rounded-sm border border-border bg-background px-3 py-2.5 text-base outline-none focus:border-accent";

export function PublicVoiceForm() {
  const d = useLanguage().dict.publicVoiceForm;
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [text, setText] = useState("");
  const sending = status === "sending";
  const length = text.trim().length;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (length < MIN_TEXT) return setError(d.tooShort);
    if (form.get("consent") !== "true") return setError(d.consentRequired);
    for (const file of files) form.append("media", file, file.name);
    setStatus("sending");
    setError("");
    try {
      await sendToNewsroom("news-tips", form, d);
      setStatus("done");
    } catch (err) {
      setError((err as Error).message);
      setStatus("idle");
    }
  }

  if (status === "done") return <ThankYou title={d.thankYouTitle} body={d.thankYouBody} />;

  return (
    <form onSubmit={submit} onChange={() => setError("")} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={d.fullName} name="name"><input id="pv-name" name="name" required maxLength={191} autoComplete="name" placeholder={d.fullNamePlaceholder} className={FIELD} /></Field>
        <Field label={d.contact} name="contact" hint={d.contactHint}><input id="pv-contact" name="contact" required maxLength={191} placeholder={d.contactPlaceholder} className={FIELD} /></Field>
        <Field label={d.location} name="location"><input id="pv-location" name="location" required maxLength={191} placeholder={d.locationPlaceholder} className={FIELD} /></Field>
        <Field label={d.category} name="category">
          <select id="pv-category" name="category" required defaultValue="" className={FIELD}>
            <option value="" disabled>{d.selectCategory}</option>
            {TIP_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
        </Field>
      </div>

      <Field label={d.description} name="description" hint={length > 0 && length < MIN_TEXT ? d.lettersLeft.replace("{n}", String(MIN_TEXT - length)) : d.descriptionHint}>
        <textarea id="pv-description" name="description" required maxLength={5000} rows={6} value={text} onChange={(event) => setText(event.target.value)} placeholder={d.descriptionPlaceholder} className={`${FIELD} resize-y`} />
      </Field>

      <FilePicker files={files} onChange={setFiles} disabled={sending} />

      <fieldset>
        <legend className="mb-1 text-[15px] font-semibold">{d.creditQuestion}</legend>
        <label className="flex min-h-11 items-center gap-2.5"><input type="radio" name="creditName" value="false" defaultChecked className="h-5 w-5 accent-brand" /> {d.creditNo}</label>
        <label className="flex min-h-11 items-center gap-2.5"><input type="radio" name="creditName" value="true" className="h-5 w-5 accent-brand" /> {d.creditYes}</label>
      </fieldset>

      {/* People never see this. Programs that fill in every field do, and editors then find the message under Likely spam. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>

      <label className="flex items-start gap-3 text-[15px]">
        <input type="checkbox" name="consent" value="true" className="mt-0.5 h-5 w-5 shrink-0 accent-brand" />
        <span>{d.consent} <a href="/privacy-policy" target="_blank" className="font-semibold text-accent underline underline-offset-4">{d.consentLinkText}</a></span>
      </label>

      {error && <FormError>{error}</FormError>}
      <SubmitButton sending={sending}>{sending ? d.submitting : d.submit}</SubmitButton>
    </form>
  );
}

function Field({ label, name, hint, children }: { label: string; name: string; hint?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={`pv-${name}`} className="mb-1.5 block text-[15px] font-semibold">{label}</label>
      {children}
      {hint && <p className="mt-1.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return <p role="alert" className="flex items-start gap-2 text-[15px] font-medium text-brand dark:text-brand-light"><AlertTriangle size={18} aria-hidden className="mt-0.5 shrink-0" />{children}</p>;
}

export function SubmitButton({ sending, children }: { sending: boolean; children: ReactNode }) {
  return (
    <button type="submit" disabled={sending} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-sm bg-brand px-8 text-base font-semibold text-white transition hover:bg-brand-dark disabled:opacity-60 sm:w-auto">
      {sending && <Loader2 size={18} aria-hidden className="animate-spin" />}{children}
    </button>
  );
}

export function ThankYou({ title, body }: { title: string; body: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 p-4 text-center">
      <CheckCircle2 size={40} aria-hidden className="text-brand" />
      <h2 className="headline text-2xl">{title}</h2>
      <p className="max-w-md text-muted">{body}</p>
    </div>
  );
}
