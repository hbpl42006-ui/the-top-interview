"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { AdminModal, ConfirmDialog } from "@/components/admin/admin-modal";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { StatusPill } from "@/components/admin/status-pill";
import { Button, EmptyState, Field, Input, Notice, Select, Textarea } from "@/components/admin/ui";
import { cms, CmsError } from "@/lib/admin/client";
import { fromLocalInput, toLocalInput } from "@/lib/admin/time";
import type { ImageUploadContext } from "@/lib/image-upload";

export interface FormField<T> {
  name: Extract<keyof T, string> | string;
  label: string;
  /** "lines" edits a list with one entry per line. */
  type?: "text" | "textarea" | "email" | "url" | "password" | "number" | "select" | "checkbox" | "image" | "datetime" | "lines";
  hint?: string;
  required?: boolean;
  options?: { value: string; label: string }[];
  folder?: ImageUploadContext;
  placeholder?: string;
  createOnly?: boolean;
}

export interface ResourceConfig<T> {
  /** Path under /api/cms/. */
  endpoint: string;
  /** For example "reporter": used in buttons and messages. */
  noun: string;
  fields: FormField<T>[];
  title: (row: T) => string;
  subtitle?: (row: T) => ReactNode;
  status?: (row: T) => string | undefined;
  image?: (row: T) => string | undefined;
  /** Values for a new item. */
  defaults?: Record<string, unknown>;
  /** Turns a row into form values when the names differ. */
  toForm?: (row: T) => Record<string, unknown>;
  emptyText: string;
  deleteWarning?: (row: T) => ReactNode;
}

type Values = Record<string, unknown>;

/** A searchable list with add, edit and delete. Used for every simple table in the admin. */
export function ResourceManager<T extends { id: string }>({ rows, config, canEdit = true }: { rows: T[]; config: ResourceConfig<T>; canEdit?: boolean }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<T | "new" | null>(null);
  const [deleting, setDeleting] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const term = search.trim().toLowerCase();
  const visible = term ? rows.filter((row) => config.title(row).toLowerCase().includes(term)) : rows;

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    setError("");
    try {
      await cms(`${config.endpoint}/${deleting.id}`, "DELETE");
      setMessage(`Deleted ${config.title(deleting)}.`);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
    setDeleting(null);
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search size={17} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <Input type="search" aria-label={`Search ${config.noun}`} placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>
        {canEdit && (
          <Button onClick={() => { setMessage(""); setError(""); setEditing("new"); }} className="w-full sm:w-auto">
            <Plus size={18} aria-hidden /> Add {config.noun}
          </Button>
        )}
      </div>
      {error && <Notice>{error}</Notice>}
      {message && <Notice tone="success">{message}</Notice>}

      {visible.length === 0 ? (
        <EmptyState title={term ? "Nothing found" : `No ${config.noun} yet`}>{term ? "Try another word." : config.emptyText}</EmptyState>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border bg-surface">
          {visible.map((row) => {
            const image = config.image?.(row);
            const status = config.status?.(row);
            return (
              <li key={row.id} className="flex items-center gap-3 px-3 py-3 sm:px-4">
                {config.image && (
                  // eslint-disable-next-line @next/next/no-img-element -- any host is allowed in the admin
                  image ? <img src={image} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-full object-cover" /> : <span className="h-11 w-11 shrink-0 rounded-full bg-surface-muted" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
                    <span className="min-w-0 break-words">{config.title(row)}</span>
                    {status && <StatusPill status={status} />}
                  </p>
                  {config.subtitle && <div className="mt-0.5 break-words text-[15px] text-muted">{config.subtitle(row)}</div>}
                </div>
                {canEdit && (
                  <div className="flex shrink-0">
                    <IconButton label={`Edit ${config.title(row)}`} onClick={() => { setMessage(""); setError(""); setEditing(row); }}><Pencil size={17} /></IconButton>
                    <IconButton label={`Delete ${config.title(row)}`} onClick={() => { setMessage(""); setError(""); setDeleting(row); }}><Trash2 size={17} /></IconButton>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <AdminModal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? `Add ${config.noun}` : `Edit ${config.noun}`}>
        {editing !== null && (
          <ResourceForm
            config={config}
            row={editing === "new" ? null : editing}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              setMessage("Saved.");
              router.refresh();
            }}
          />
        )}
      </AdminModal>
      <ConfirmDialog open={deleting !== null} busy={busy} title={`Delete this ${config.noun}?`} confirmLabel="Delete" onConfirm={remove} onClose={() => setDeleting(null)}>
        {deleting && (config.deleteWarning?.(deleting) ?? <><strong className="text-foreground">{config.title(deleting)}</strong> will be removed for good.</>)}
      </ConfirmDialog>
    </div>
  );
}

export function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="flex h-11 w-11 items-center justify-center rounded-sm text-muted transition hover:bg-surface-muted hover:text-foreground">
      {children}
    </button>
  );
}

function ResourceForm<T extends { id: string }>({ config, row, onSaved, onCancel }: { config: ResourceConfig<T>; row: T | null; onSaved: () => void; onCancel: () => void }) {
  const id = useId();
  const [values, setValues] = useState<Values>(() => (row ? { ...row, ...config.toForm?.(row) } : { ...config.defaults }));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const fields = config.fields.filter((field) => !row || !field.createOnly);
  const set = (name: string, value: unknown) => setValues((old) => ({ ...old, [name]: value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (uploading || busy) return;
    const body: Values = {};
    for (const field of fields) {
      const value = values[field.name];
      if (field.type === "lines") body[field.name] = String(value ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
      else if (field.type === "number") body[field.name] = value === "" || value == null ? undefined : Number(value);
      else if (field.type === "checkbox") body[field.name] = Boolean(value);
      else if (field.type === "password") { if (value) body[field.name] = value; }
      else if (field.type === "select" || field.type === "datetime") body[field.name] = value || null;
      else body[field.name] = typeof value === "string" ? value.trim() : (value ?? "");
    }
    setBusy(true);
    setError("");
    setFieldErrors({});
    try {
      await cms(row ? `${config.endpoint}/${row.id}` : config.endpoint, row ? "PATCH" : "POST", body);
      onSaved();
    } catch (err) {
      const data = err instanceof CmsError ? err.data : {};
      const byField = Object.fromEntries(fields.flatMap((f) => (Array.isArray(data[f.name]) ? [[f.name, String((data[f.name] as unknown[])[0])]] : [])));
      setFieldErrors(byField);
      setError(Object.keys(byField).length ? "Please fix the marked fields." : (err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {fields.map((field) => {
        const inputId = `${id}-${field.name}`;
        const value = values[field.name];
        const text = value == null ? "" : String(value);
        const common = { id: inputId, required: field.required, placeholder: field.placeholder };
        if (field.type === "checkbox") {
          return (
            <label key={field.name} className="flex min-h-11 items-center gap-3 text-[15px] font-semibold">
              <input type="checkbox" checked={Boolean(value)} onChange={(e) => set(field.name, e.target.checked)} className="h-5 w-5 accent-brand" />
              <span>{field.label}{field.hint && <span className="block text-sm font-normal text-muted">{field.hint}</span>}</span>
            </label>
          );
        }
        if (field.type === "image") {
          return (
            <div key={field.name}>
              <ImageUploadField name={field.name} label={field.label} context={field.folder} value={text} onChange={(url) => set(field.name, url)} onUploadingChange={setUploading} />
              {fieldErrors[field.name] && <p role="alert" className="mt-1 text-sm text-brand dark:text-brand-light">{fieldErrors[field.name]}</p>}
            </div>
          );
        }
        return (
          <Field key={field.name} label={field.label} htmlFor={inputId} hint={field.hint} error={fieldErrors[field.name]} required={field.required}>
            {field.type === "textarea" || field.type === "lines" ? (
              <Textarea {...common} rows={field.type === "lines" ? 6 : 4} value={text} onChange={(e) => set(field.name, e.target.value)} />
            ) : field.type === "select" ? (
              <Select {...common} value={text} onChange={(e) => set(field.name, e.target.value)}>
                {!field.options?.some((o) => o.value === text) && <option value="">Choose</option>}
                {field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </Select>
            ) : field.type === "datetime" ? (
              <Input {...common} type="datetime-local" value={text ? toLocalInput(text) : ""} onChange={(e) => set(field.name, fromLocalInput(e.target.value))} />
            ) : (
              <Input {...common} type={field.type ?? "text"} autoComplete={field.type === "password" ? "new-password" : "off"} value={text} onChange={(e) => set(field.name, e.target.value)} />
            )}
          </Field>
        );
      })}
      {error && <Notice>{error}</Notice>}
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={busy || uploading}>{uploading ? "Uploading image..." : busy ? "Saving..." : "Save"}</Button>
      </div>
    </form>
  );
}
