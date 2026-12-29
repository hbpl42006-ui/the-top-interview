import type { Metadata } from "next";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/utils";

export interface StoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string }>;
}

/** Previews stay out of search engines, and the secret link is not passed on to other sites. */
export const PREVIEW_METADATA: Metadata = { title: "Preview", robots: { index: false, follow: false }, referrer: "no-referrer" };

export function PreviewBanner({ className }: { className?: string }) {
  return (
    <p role="status" className={cn("sticky top-0 z-50 bg-marigold px-4 py-2.5 text-center text-[15px] font-semibold text-[#141b2d]", className)}>
      This is a preview, not the public page. The link works for 2 hours.
    </p>
  );
}

export function PreviewExpired() {
  return (
    <Container className="max-w-xl py-24 text-center">
      <h1 className="headline text-3xl">This preview link has expired</h1>
      <p className="mt-3 text-muted">Go back to the editor and press Preview again.</p>
    </Container>
  );
}
