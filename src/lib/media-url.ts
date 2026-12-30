import type { PhotoNote } from "@/lib/types";

/** What a story without a photo gets. */
export const NO_IMAGE = "/logo.png";

/** Keeps malformed or empty API media values away from next/image. */
export function safeImageUrl(value: unknown, fallback = NO_IMAGE): string {
  if (typeof value !== "string" || !value.trim()) return fallback;

  const candidate = value.trim();
  if (candidate.startsWith("/")) return candidate;

  try {
    const url = new URL(candidate);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : fallback;
  } catch {
    return fallback;
  }
}

export function mapPhotoNote(row: { imageCaption?: string | null; imageCredit?: string | null; filePhoto?: boolean }): PhotoNote {
  return { imageCaption: row.imageCaption || undefined, imageCredit: row.imageCredit || undefined, filePhoto: row.filePhoto === true };
}
