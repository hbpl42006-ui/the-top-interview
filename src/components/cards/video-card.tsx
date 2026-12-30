import Image from "@/components/ui/safe-image";
import Link from "next/link";
import { Play } from "lucide-react";
import { Video } from "@/lib/types";
import { formatViews, textLang, timeAgo } from "@/lib/utils";

const CATEGORY_LABEL: Record<string, string> = {
  "ground-report": "Ground Report",
  interview: "Interview",
  news: "News",
  podcast: "Podcast",
  "special-report": "Special Report",
};

export function VideoCard({ video }: { video: Video }) {
  return (
    <Link href={`/video/${video.slug}`} prefetch={false} className="group flex flex-col">
      <div className="relative aspect-video w-full overflow-hidden rounded-sm bg-surface-muted">
        <Image
          src={video.thumbnail}
          alt={video.title}
          fill
          className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
          sizes="(max-width: 640px) 50vw, 25vw"
        />
        <span className="absolute bottom-2 left-2 flex items-center gap-2 text-white">
          <span className="slant flex h-9 w-12 items-center justify-center bg-brand transition-[width] duration-300 group-hover:w-16">
            <Play size={16} className="fill-white" />
          </span>
          {video.duration && (
            <span className="rounded-sm bg-ink/85 px-2 py-0.5 text-sm font-medium tabular-nums">{video.duration}</span>
          )}
        </span>
      </div>
      <p className="mt-3 text-sm font-semibold text-accent">{CATEGORY_LABEL[video.category]}</p>
      <h3 lang={textLang(video.title)} className="headline mt-1 line-clamp-3 text-[1.125rem]">
        <span className="link-line">{video.title}</span>
      </h3>
      <p className="mt-1.5 text-sm text-muted">
        {[video.views > 0 && `${formatViews(video.views)} views`, video.publishedAt && timeAgo(video.publishedAt)]
          .filter(Boolean)
          .join(" · ")}
      </p>
    </Link>
  );
}
