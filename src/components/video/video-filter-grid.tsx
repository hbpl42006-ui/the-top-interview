"use client";

import { useState } from "react";
import { Video } from "@/lib/types";
import { VideoCard } from "@/components/cards/video-card";
import { cn } from "@/lib/utils";
import { SOCIAL_LINKS } from "@/lib/constants";

const YOUTUBE_URL = SOCIAL_LINKS.find((s) => s.icon === "youtube")?.href;

const FILTERS = [
  { label: "All", value: "All" },
  { label: "Ground Report", value: "ground-report" },
  { label: "Interview", value: "interview" },
  { label: "News", value: "news" },
  { label: "Podcast", value: "podcast" },
  { label: "Special Report", value: "special-report" },
];

const PAGE_SIZE = 24;

export function VideoFilterGrid({ videos }: { videos: Video[] }) {
  const [active, setActive] = useState("All");
  const [visible, setVisible] = useState(PAGE_SIZE);
  // Only offer filters that have videos.
  const filters = FILTERS.filter((f) => f.value === "All" || videos.some((v) => v.category === f.value));
  const filtered = active === "All" ? videos : videos.filter((v) => v.category === active);

  return (
    <div>
      <div className="mt-6 flex flex-wrap gap-2 border-b border-border pb-6">
        {filters.map((f) => (
          <button
            key={f.value}
            onClick={() => {
              setActive(f.value);
              setVisible(PAGE_SIZE);
            }}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm font-bold transition",
              active === f.value ? "border-brand bg-brand text-white" : "border-border text-muted hover:border-brand hover:text-brand"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="py-16 text-center text-muted">No videos in this category yet.</p>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.slice(0, visible).map((v) => (
            <VideoCard key={v.slug} video={v} />
          ))}
        </div>
      )}

      <div className="mt-10 flex flex-wrap justify-center gap-3">
        {filtered.length > visible && (
          <button
            onClick={() => setVisible((count) => count + PAGE_SIZE)}
            className="rounded-sm bg-brand px-5 py-2.5 font-semibold text-white transition hover:bg-brand/90"
          >
            Show more videos
          </button>
        )}
        <a
          href={YOUTUBE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-sm border border-border px-5 py-2.5 font-semibold transition hover:border-brand hover:text-brand"
        >
          See all on YouTube
        </a>
      </div>
    </div>
  );
}
