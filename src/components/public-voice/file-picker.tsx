"use client";

import { useState } from "react";
import { Paperclip, X } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { FILE_TYPES, fileProblem } from "@/lib/client/submission-files";

export function FilePicker({ files, onChange, disabled }: { files: File[]; onChange: (files: File[]) => void; disabled: boolean }) {
  const d = useLanguage().dict.publicVoiceForm;
  const [error, setError] = useState("");

  function add(chosen: File[]) {
    const next = [...files, ...chosen];
    const problem = fileProblem(next);
    setError(problem ? d.fileProblems[problem] : "");
    if (!problem) onChange(next);
  }

  return (
    <div>
      {files.length > 0 && (
        <ul className="mb-2 space-y-2">
          {files.map((file, i) => (
            <li key={`${file.name}-${i}`} className="flex items-center gap-3 rounded-sm border border-border bg-surface-muted py-1 pl-3">
              <Paperclip size={17} aria-hidden className="shrink-0 text-brand" />
              <span className="min-w-0 flex-1 truncate text-[15px]">{file.name}</span>
              <span className="shrink-0 text-sm text-muted">{(file.size / 1024 / 1024).toFixed(1)} MB</span>
              <button type="button" disabled={disabled} aria-label={`${d.removeFile}: ${file.name}`} onClick={() => { setError(""); onChange(files.filter((_, n) => n !== i)); }} className="flex h-11 w-11 shrink-0 items-center justify-center text-muted hover:text-foreground"><X size={18} /></button>
            </li>
          ))}
        </ul>
      )}
      <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2 rounded-sm border border-dashed border-border px-3 py-2.5 text-[15px] font-semibold text-muted transition focus-within:border-accent hover:border-accent hover:text-foreground">
        <Paperclip size={17} aria-hidden /> {files.length ? d.addAnotherFile : d.uploadOptional}
        <input
          type="file"
          multiple
          accept={FILE_TYPES.join(",")}
          className="sr-only"
          disabled={disabled}
          onChange={(event) => {
            add([...(event.target.files ?? [])]);
            event.target.value = "";
          }}
        />
      </label>
      <p className="mt-1.5 text-sm text-muted">{d.uploadHint}</p>
      {error && <p role="alert" className="mt-1.5 text-[15px] font-medium text-brand dark:text-brand-light">{error}</p>}
    </div>
  );
}
