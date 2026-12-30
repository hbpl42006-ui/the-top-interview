"use client";

import Image from "@/components/ui/safe-image";
import Link from "next/link";
import { Play, Pause } from "lucide-react";
import { PodcastEpisode } from "@/lib/types";
import { formatDate, textLang } from "@/lib/utils";
import { usePodcastPlayer } from "@/components/podcast/podcast-player-context";

export function PodcastCard({ episode, large = false }: { episode: PodcastEpisode; large?: boolean }) {
  const { currentEpisode, isPlaying, play } = usePodcastPlayer();
  const isActive = currentEpisode?.slug === episode.slug;

  return (
    <div className="group flex flex-col">
      <Link href={`/podcast/${episode.slug}`} prefetch={false} className="relative block aspect-square w-full overflow-hidden rounded-sm bg-surface-muted">
        <Image
          src={episode.cover}
          alt={episode.title}
          fill
          className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
          sizes={large ? "(max-width: 768px) 100vw, 480px" : "(max-width: 768px) 100vw, 280px"}
        />
      </Link>
      <div className="mt-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[15px] leading-snug text-muted">
            <span className="mr-2.5 font-semibold text-accent">Ep. {episode.episodeNumber}</span>
            {episode.category}
          </p>
          <Link href={`/podcast/${episode.slug}`} prefetch={false}>
            <h3 lang={textLang(episode.title)} className="headline mt-1.5 line-clamp-3 text-[1.3125rem]">
              <span className="link-line">{episode.title}</span>
            </h3>
          </Link>
        </div>
        <button
          type="button"
          onClick={() => play(episode)}
          aria-label={`${isActive && isPlaying ? "Pause" : "Play"}: ${episode.title}`}
          className="mt-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand text-white transition-colors hover:bg-brand-dark"
        >
          {isActive && isPlaying ? <Pause size={18} className="fill-white" /> : <Play size={18} className="ml-0.5 fill-white" />}
        </button>
      </div>
      {large && <p className="mt-2 line-clamp-2 text-base text-muted">{episode.description}</p>}
      <p className="mt-2 text-sm text-muted">
        {episode.guest && <span className="mr-2.5 font-semibold text-foreground">{episode.guest}</span>}
        {episode.duration} &middot; {formatDate(episode.publishedAt)}
      </p>
    </div>
  );
}
