import { fetchAllRows, fetchApi, fetchPublishedBySlug, publishedRows } from "@/lib/api/client";
import { Video, ContentType } from "@/lib/types";
import { getChannelVideo, getChannelVideos } from "@/lib/data/youtube";
import { safeImageUrl } from "@/lib/media-url";

function mapVideo(v: any): Video {
  return {
    slug: v.slug,
    title: v.title,
    category: v.category as ContentType,
    thumbnail: safeImageUrl(v.thumbnail),
    youtubeId: v.youtubeId,
    duration: v.duration,
    views: v.views,
    publishedAt: v.publishedAt || v.createdAt,
  };
}

/**
 * Sample rows in the database whose titles do not match the video that plays.
 * The real videos are listed from YouTube instead. These can go once the rows
 * are deleted in the admin panel.
 */
const SAMPLE_SLUGS = new Set([
  "mla-sunita-rawat-on-farmer-dues",
  "patna-flyover-collapse-breaking",
  "kushinagar-farmers-crop-loss",
  "lucknow-drainage-crisis",
  "dr-ashok-verma-rural-healthcare",
  "jaipur-tanker-mafia",
  "startup-founder-neha-kapoor",
  "muzaffarpur-migrant-families",
  "varanasi-ganga-pollution",
  "jodhpur-solar-jobs",
]);

async function getAdminVideos(): Promise<Video[]> {
  try {
    const rows = await fetchAllRows<any>("/api/media/videos/");
    return publishedRows<any>(rows).map(mapVideo).filter((v) => !SAMPLE_SLUGS.has(v.slug));
  } catch {
    return [];
  }
}

/** Videos added in the admin panel plus everything from the YouTube channel, newest first. */
export async function getAllVideos(limit?: number): Promise<Video[]> {
  const [admin, channel] = await Promise.all([getAdminVideos(), getChannelVideos()]);
  // A video added by an editor keeps the editor's title and category.
  const added = new Set(admin.map((v) => v.youtubeId));
  return [...admin, ...channel.filter((v) => !added.has(v.youtubeId))]
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, limit || undefined);
}

export interface AdminVideoRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  status: string;
  views: number;
  youtubeId: string;
  duration: string;
  thumbnail: string;
  createdAt: Date;
  updatedAt: Date;
}

export async function getAllVideosForAdmin(token?: string): Promise<AdminVideoRow[]> {
  try {
    const data = await fetchApi<any>('/api/media/videos/', { token });
    const rows = Array.isArray(data) ? data : data.results || [];
    return rows.map((r: any) => ({
      ...r,
      youtubeId: r.youtubeId || "",
      duration: r.duration || "",
      thumbnail: r.thumbnail || "",
      createdAt: new Date(r.createdAt),
      updatedAt: new Date(r.updatedAt),
    }));
  } catch (e) {
    return [];
  }
}

export async function getVideoBySlug(slug: string): Promise<Video | undefined> {
  // Sample rows resolve to the real video, so their old links redirect to it.
  const channelVideo = await getChannelVideo(slug);
  if (channelVideo) return channelVideo;
  const row = await fetchPublishedBySlug<any>("/api/media/videos/", slug);
  if (!row) return undefined;
  return SAMPLE_SLUGS.has(row.slug) ? getChannelVideo(row.youtubeId) : mapVideo(row);
}

// The API does not support filtering videos, so these filter here.
export async function getVideosByCategory(category: string): Promise<Video[]> {
  const videos = await getAllVideos();
  return category === "All" ? videos : videos.filter((v) => v.category === category);
}

export async function getRelatedVideos(current: Video, limit = 4): Promise<Video[]> {
  const others = (await getAllVideos()).filter((v) => v.slug !== current.slug);
  const sameCategory = others.filter((v) => v.category === current.category);
  return (sameCategory.length > 0 ? sameCategory : others).slice(0, limit);
}
