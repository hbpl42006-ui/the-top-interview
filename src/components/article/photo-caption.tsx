import type { Dictionary } from "@/lib/i18n/types";
import type { PhotoNote } from "@/lib/types";
import { cn, textLang } from "@/lib/utils";

/** The line under a photo: "File photo", what it shows, and who took it. `short` leaves out what it shows. */
export function PhotoCaption({ photo, dict, short = false, className }: { photo: PhotoNote; dict: Dictionary; short?: boolean; className?: string }) {
  const caption = short ? "" : photo.imageCaption;
  if (!photo.filePhoto && !caption && !photo.imageCredit) return null;

  return (
    <p className={cn("text-sm leading-normal text-muted", className)}>
      {photo.filePhoto && <span className="mr-2 font-semibold text-foreground">{dict.common.filePhoto}</span>}
      {caption && <span lang={textLang(caption)} className="mr-2">{caption}</span>}
      {photo.imageCredit && <span>{dict.common.photoBy}: {photo.imageCredit}</span>}
    </p>
  );
}
