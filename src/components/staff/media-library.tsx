"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Download, Eye, EyeOff, Image as ImageIcon, Upload } from "lucide-react";
import { AdminModal } from "@/components/admin/admin-modal";
import { Button, EmptyState, Field, Input, Notice } from "@/components/admin/ui";
import { staffApi } from "@/lib/admin/client";
import { istDateTime } from "@/lib/admin/time";
import type { MediaAsset } from "@/lib/admin/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MediaLibrary({
  rows,
  canManage,
  filter,
  search,
}: {
  rows: MediaAsset[];
  canManage: boolean;
  filter: string;
  search: string;
}) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadAlt, setUploadAlt] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState<MediaAsset | null>(null);
  const [editAlt, setEditAlt] = useState("");
  const [savingAlt, setSavingAlt] = useState(false);

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploading(true);
    setError("");
    setNotice("");
    try {
      const { ticket } = await staffApi<{ ticket: string }>("media/ticket", "POST");
      const formData = new FormData();
      formData.append("ticket", ticket);
      formData.append("file", file);
      if (uploadAlt.trim()) formData.append("alt", uploadAlt.trim());

      const response = await fetch(`${API_URL}/api/staff/media/upload/`, {
        method: "POST",
        body: formData,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.detail || "Upload failed. Check the file type and size (max 10 MB).");
      }
      setUploadAlt("");
      setNotice("Photo uploaded. Camera EXIF and GPS data were removed from the public copy.");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
    }
  }

  async function downloadOriginal(asset: MediaAsset) {
    setError("");
    try {
      const { url } = await staffApi<{ url: string }>(`media/${asset.id}/download`, "POST");
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function copyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Public photo URL copied.");
    } catch {
      setError("Could not copy URL. Select it manually from the preview.");
    }
  }

  async function saveAlt() {
    if (!preview) return;
    setSavingAlt(true);
    setError("");
    try {
      const updated = await staffApi<MediaAsset>(`media/${preview.id}`, "PATCH", { alt: editAlt.trim() });
      setPreview(updated);
      setNotice("Alt text saved.");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingAlt(false);
    }
  }

  async function toggleHide(asset: MediaAsset) {
    setError("");
    try {
      await staffApi(`media/${asset.id}/hide`, "POST", { hidden: !asset.hiddenAt });
      setPreview(null);
      setNotice(asset.hiddenAt ? "Photo restored to library." : "Photo hidden from library.");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="space-y-5">
      {error && <Notice>{error}</Notice>}
      {notice && <Notice tone="success">{notice}</Notice>}

      {/* Upload bar */}
      <section className="rounded-md border border-border bg-surface p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <Field
              label="Alt text for new upload"
              htmlFor="media-upload-alt"
              hint="Required before publishing a story with this photo."
            >
              <Input
                id="media-upload-alt"
                maxLength={300}
                placeholder="Describe what the photo shows"
                value={uploadAlt}
                onChange={(e) => setUploadAlt(e.target.value)}
              />
            </Field>
          </div>
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="hidden"
            onChange={handleUpload}
          />
          <Button
            type="button"
            disabled={uploading}
            onClick={() => fileInput.current?.click()}
            className="w-full sm:w-auto"
          >
            <Upload size={18} aria-hidden />
            {uploading ? "Uploading..." : "Upload photo"}
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted">
          JPG, PNG, WebP, or AVIF up to 10 MB. Public copies strip EXIF and GPS metadata automatically.
        </p>
      </section>

      {/* Filters & search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Library filter" className="flex flex-wrap gap-2">
          {[
            { key: "", label: "All photos" },
            { key: "mine", label: "Uploaded by me" },
            { key: "needsAlt", label: "Needs alt text" },
            ...(canManage ? [{ key: "hidden", label: "Hidden" }] : []),
          ].map((tab) => {
            const active = filter === tab.key;
            const query = new URLSearchParams();
            if (tab.key) query.set("filter", tab.key);
            if (search) query.set("q", search);
            return (
              <a
                key={tab.key}
                href={`/staff/media${query.toString() ? `?${query}` : ""}`}
                className={`inline-flex min-h-10 items-center rounded-sm border px-3 text-sm font-semibold transition ${
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-surface text-foreground hover:bg-surface-muted"
                }`}
              >
                {tab.label}
              </a>
            );
          })}
        </nav>

        <form action="/staff/media" className="flex gap-2 sm:w-72">
          {filter && <input type="hidden" name="filter" value={filter} />}
          <Input type="search" name="q" defaultValue={search} placeholder="Search file name or alt text" />
          <Button type="submit" variant="secondary">Find</Button>
        </form>
      </div>

      {/* Asset Grid */}
      {rows.length === 0 ? (
        <EmptyState title="No photos found">
          Upload a photo above or change your filter.
        </EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rows.map((asset) => (
            <article key={asset.id} className="flex flex-col overflow-hidden rounded-md border border-border bg-surface">
              <button
                type="button"
                onClick={() => {
                  setPreview(asset);
                  setEditAlt(asset.alt);
                }}
                className="group relative aspect-video w-full overflow-hidden bg-surface-muted text-left"
              >
                {asset.url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- external Cloudinary media URL
                  <img
                    src={asset.url}
                    alt={asset.alt || asset.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition group-hover:scale-[1.02]"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted">
                    <ImageIcon size={24} />
                  </div>
                )}
                {!asset.alt && (
                  <span className="absolute left-2 top-2 rounded-sm bg-marigold px-2 py-0.5 text-xs font-bold text-ink">
                    Needs alt text
                  </span>
                )}
                {asset.hiddenAt && (
                  <span className="absolute right-2 top-2 rounded-sm bg-ink/85 px-2 py-0.5 text-xs font-bold text-white">
                    Hidden
                  </span>
                )}
              </button>
              <div className="flex flex-1 flex-col p-3">
                <p className="truncate text-sm font-semibold">{asset.name}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {[formatBytes(asset.size), asset.width && asset.height ? `${asset.width}x${asset.height}` : "", asset.uploadedBy]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
                  <Button
                    variant="secondary"
                    className="min-h-9 flex-1 px-2 text-xs"
                    onClick={() => {
                      setPreview(asset);
                      setEditAlt(asset.alt);
                    }}
                  >
                    <Eye size={14} aria-hidden /> Preview
                  </Button>
                  <Button
                    variant="secondary"
                    className="min-h-9 px-2 text-xs"
                    title="Copy public URL"
                    onClick={() => copyUrl(asset.url)}
                  >
                    <Copy size={14} aria-hidden />
                  </Button>
                  <Button
                    variant="secondary"
                    className="min-h-9 px-2 text-xs"
                    title="Download original"
                    onClick={() => downloadOriginal(asset)}
                  >
                    <Download size={14} aria-hidden />
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Preview Modal */}
      <AdminModal
        open={Boolean(preview)}
        title={preview?.name || "Preview"}
        onClose={() => setPreview(null)}
      >
        {preview && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-sm bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element -- external Cloudinary media URL */}
              <img src={preview.url} alt={preview.alt || preview.name} className="max-h-80 w-full object-contain" />
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted">Uploaded by</dt>
              <dd>{preview.uploadedBy || "Staff"}</dd>
              <dt className="text-muted">Uploaded</dt>
              <dd>{istDateTime(preview.createdAt)}</dd>
              <dt className="text-muted">Size</dt>
              <dd>{formatBytes(preview.size)} {preview.width && preview.height ? `(${preview.width}x${preview.height})` : ""}</dd>
            </dl>
            <Field label="Public URL" htmlFor="preview-url">
              <div className="flex gap-2">
                <Input id="preview-url" value={preview.url} readOnly />
                <Button variant="secondary" onClick={() => copyUrl(preview.url)}>
                  <Copy size={16} aria-hidden /> Copy
                </Button>
              </div>
            </Field>
            {canManage ? (
              <div className="space-y-2 border-t border-border pt-3">
                <Field label="Alt text" htmlFor="preview-alt">
                  <Input id="preview-alt" maxLength={300} value={editAlt} onChange={(e) => setEditAlt(e.target.value)} />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={saveAlt} disabled={savingAlt}>
                    {savingAlt ? "Saving..." : "Save alt text"}
                  </Button>
                  <Button variant="secondary" onClick={() => toggleHide(preview)}>
                    {preview.hiddenAt ? <Eye size={16} aria-hidden /> : <EyeOff size={16} aria-hidden />}
                    {preview.hiddenAt ? "Restore" : "Hide"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="border-t border-border pt-3 text-sm">
                <p className="font-semibold">Alt text</p>
                <p className="text-muted">{preview.alt || "No alt text yet. An editor can add it here, or add it inside your story."}</p>
              </div>
            )}
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button variant="secondary" onClick={() => downloadOriginal(preview)}>
                <Download size={16} aria-hidden /> Download original
              </Button>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
}
