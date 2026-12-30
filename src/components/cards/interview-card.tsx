import Image from "@/components/ui/safe-image";
import Link from "next/link";
import { Play } from "lucide-react";
import { Interview } from "@/lib/types";
import { formatDate, textLang } from "@/lib/utils";

export function InterviewCard({ interview }: { interview: Interview }) {
  return (
    <Link href={`/interview/${interview.slug}`} prefetch={false} className="group flex flex-col">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-sm bg-surface-muted">
        <Image
          src={interview.thumbnail}
          alt={interview.topic}
          fill
          className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
        />
        <span className="absolute bottom-3 left-3 flex items-center gap-2 text-white">
          <span className="slant flex h-9 w-12 items-center justify-center bg-brand transition-[width] duration-300 group-hover:w-16">
            <Play size={16} className="fill-white" />
          </span>
          {interview.duration && (
            <span className="rounded-sm bg-ink/85 px-2 py-0.5 text-sm font-medium tabular-nums">{interview.duration}</span>
          )}
        </span>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-surface-muted">
          <Image src={interview.guestPhoto} alt="" fill className="object-cover" sizes="44px" />
        </div>
        <div className="min-w-0">
          <p className="truncate font-bold leading-snug">{interview.guest}</p>
          <p className="truncate text-sm text-muted">{interview.guestDesignation}</p>
        </div>
      </div>
      <h3 lang={textLang(interview.topic)} className="headline mt-3 line-clamp-4 text-[1.3125rem]">
        <span className="link-line">{interview.topic}</span>
      </h3>
      <p className="mt-2 text-sm text-muted">
        <span className="mr-2.5 font-semibold text-accent">{interview.category}</span>
        {formatDate(interview.publishedAt)}
      </p>
    </Link>
  );
}
