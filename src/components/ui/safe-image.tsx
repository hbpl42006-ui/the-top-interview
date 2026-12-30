"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";
import { NO_IMAGE } from "@/lib/media-url";
import { cn, textLang } from "@/lib/utils";

interface Props extends ImageProps {
  /** For photos with white text on top. */
  dark?: boolean;
  /** Written on the card, for example the place of the story. Also makes a card when the story has no photo at all. */
  cardText?: string;
}

/** next/image that turns into a plain coloured card when the photo cannot be loaded. */
export default function SafeImage({ dark = false, cardText, ...props }: Props) {
  const [failedSrc, setFailedSrc] = useState<ImageProps["src"] | null>(null);

  const missing = Boolean(cardText) && props.src === NO_IMAGE;
  if (!missing && failedSrc !== props.src) return <Image {...props} alt={props.alt} onError={() => setFailedSrc(props.src)} />;

  if (cardText) {
    return (
      <span className="absolute inset-0 flex flex-col justify-center bg-marigold px-5 text-ink lg:px-12">
        <span className="slant mb-2 h-2 w-18 bg-[#c4122f] lg:mb-4 lg:h-3 lg:w-32" />
        <span lang={textLang(cardText)} className="headline text-[2.1rem] lg:text-7xl">{cardText}</span>
      </span>
    );
  }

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
