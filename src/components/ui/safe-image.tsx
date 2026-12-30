"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";
import { cn } from "@/lib/utils";

/** next/image that turns into a plain coloured card when the photo cannot be loaded. `dark` is for photos with white text on top. */
export default function SafeImage({ dark = false, ...props }: ImageProps & { dark?: boolean }) {
  const [failedSrc, setFailedSrc] = useState<ImageProps["src"] | null>(null);

  if (failedSrc !== props.src) return <Image {...props} alt={props.alt} onError={() => setFailedSrc(props.src)} />;

  return (
    <span
      {...(props.alt ? { role: "img", "aria-label": props.alt } : { "aria-hidden": true })}
      className={cn(props.className, "flex items-center justify-center", props.fill && "absolute inset-0", dark ? "bg-ink" : "bg-marigold")}
      style={props.fill ? undefined : { width: props.width, height: props.height }}
    >
      {!dark && <span className="slant h-[6%] min-h-1 w-1/4 bg-brand" />}
    </span>
  );
}
