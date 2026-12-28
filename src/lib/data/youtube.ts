import { cache } from "react";
import { ContentType, Video } from "@/lib/types";
import archive from "@/lib/data/youtube-archive.json";

/** The official channel, youtube.com/@thetopenterview. */
const CHANNEL_ID = "UC6IGLUT5ntCXfUplJ6HgE0w";
const CHANNEL_HANDLE = "@thetopenterview";
const REFRESH_SECONDS = 900;
const VIDEO_ID = /^[\w-]{11}$/;

interface ChannelVideo {
  id: string;
  title: string;
  description: string;
  publishedAt: string;
  duration: string;
  isShort: boolean;
  views?: number;
}

/** Removes hashtags and the channel name, which YouTube titles repeat. */
function cleanTitle(title: string) {
  return title
    .replace(/#\S+/g, " ")
    .replace(/[|\-–\s]*the top interview(?=\s|$)/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s.|]+|[\s|]+$/g, "");
}

/** Titles made only of hashtags or a date say nothing about the video. */
function hasUsefulTitle(title: string) {
  return /\p{L}/u.test(title) && !/^\d{1,2} \p{L}+ \d{4}$/u.test(title);
}

function categoryFor(title: string): ContentType {
  if (/podcast|पॉडकास्ट/i.test(title)) return "podcast";
  if (/ground report|ग्राउंड रिपोर्ट/i.test(title)) return "ground-report";
  if (/interview|इंटरव्यू|साक्षात्कार|बातचीत/i.test(title)) return "interview";
  return "news";
}

function toVideo(v: ChannelVideo): Video {
  const title = cleanTitle(v.title);
  return {
    slug: v.id,
    title,
    category: categoryFor(title),
    thumbnail: `https://img.youtube.com/vi/${v.id}/hqdefault.jpg`,
    youtubeId: v.id,
    duration: v.duration,
    views: v.views ?? 0,
    publishedAt: v.publishedAt,
    description: v.description.replace(/#\S+/g, " ").replace(/\s+/g, " ").trim(),
    isShort: v.isShort,
  };
}

function decodeXml(text: string) {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** The 15 newest videos from YouTube's public feed. Empty if YouTube does not answer. */
async function getFeed(): Promise<ChannelVideo[]> {
  try {
    const response = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`, {
      next: { revalidate: REFRESH_SECONDS },
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return [];
    const xml = await response.text();
    return xml
      .split("<entry>")
      .slice(1)
      .map((entry) => {
        const tag = (name: string) => decodeXml(entry.match(new RegExp(`<${name}>([^<]*)</${name}>`))?.[1] ?? "");
        return {
          id: tag("yt:videoId"),
          title: tag("title"),
          description: tag("media:description").slice(0, 300),
          publishedAt: tag("published"),
          duration: "",
          isShort: /<link[^>]*\/shorts\//.test(entry),
          views: Number(entry.match(/<media:statistics views="(\d+)"/)?.[1] ?? 0),
        };
      })
      .filter((v) => VIDEO_ID.test(v.id));
  } catch {
    return [];
  }
}

/** Channel videos, newest first: the live feed plus the saved archive. */
export const getChannelVideos = cache(async (): Promise<Video[]> => {
  const videos = new Map<string, ChannelVideo>((archive as ChannelVideo[]).map((v) => [v.id, v]));
  for (const v of await getFeed()) videos.set(v.id, { ...v, duration: videos.get(v.id)?.duration ?? "" });
  return [...videos.values()]
    .map(toVideo)
    .filter((v) => hasUsefulTitle(v.title))
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
});

/**
 * One channel video. A video that has left the feed but is not in the archive yet
 * is looked up on YouTube, so its page keeps working.
 */
export const getChannelVideo = cache(async (id: string): Promise<Video | undefined> => {
  if (!VIDEO_ID.test(id)) return undefined;
  const known = (await getChannelVideos()).find((v) => v.youtubeId === id);
  if (known) return known;
  try {
    const response = await fetch(
      `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`,
      { next: { revalidate: 86400 }, signal: AbortSignal.timeout(4000) }
    );
    if (!response.ok) return undefined;
    const data: { title: string; author_url?: string } = await response.json();
    // Never show another channel's video under our name.
    if (!data.author_url?.toLowerCase().endsWith(`/${CHANNEL_HANDLE}`)) return undefined;
    const video = toVideo({ id, title: data.title, description: "", publishedAt: "", duration: "", isShort: false });
    return hasUsefulTitle(video.title) ? video : undefined;
  } catch {
    return undefined;
  }
});
