"use client";

import { useState, type FormEvent } from "react";
import { FilePicker } from "@/components/public-voice/file-picker";
import { FormError, SubmitButton, ThankYou } from "@/components/public-voice/public-voice-form";
import { useLanguage } from "@/components/providers/language-provider";
import { sendToNewsroom } from "@/lib/client/submission-files";

export function ReplyForm({ token }: { token: string }) {
  const { publicVoiceForm: form, publicVoiceReply: d } = useLanguage().dict;
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const sending = status === "sending";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    if (!String(body.get("message")).trim() && files.length === 0) return setError(d.empty);
    body.append("token", token);
    for (const file of files) body.append("media", file, file.name);
    setStatus("sending");
    setError("");
    try {
      await sendToNewsroom("replies", body, form);
      setStatus("done");
    } catch (err) {
      setError((err as Error).message);
      setStatus("idle");
    }
  }

  if (status === "done") return <ThankYou title={d.thankYouTitle} body={d.thankYouBody} />;
  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <label htmlFor="reply-message" className="mb-1.5 block text-[15px] font-semibold">{d.message}</label>
        <textarea id="reply-message" name="message" rows={6} maxLength={5000} className="w-full resize-y rounded-sm border border-border bg-background px-3 py-2.5 text-base outline-none focus:border-accent" />
      </div>
      <FilePicker files={files} onChange={setFiles} disabled={sending} />
      {error && <FormError>{error}</FormError>}
      <SubmitButton sending={sending}>{sending ? form.submitting : d.submit}</SubmitButton>
    </form>
  );
}
