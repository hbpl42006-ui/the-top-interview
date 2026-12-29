import { fetchApi, fetchPublishedBySlug, publishedRows } from "@/lib/api/client";
import { PodcastEpisode } from "@/lib/types";
import { safeImageUrl } from "@/lib/media-url";

function mapEpisode(e: any): PodcastEpisode {
  return {
    slug: e.slug,
    episodeNumber: e.episodeNumber,
    title: e.title,
    guest: e.guestName || "",
    cover: safeImageUrl(e.cover),
    description: e.description,
    duration: e.duration,
    publishedAt: e.publishedAt || e.createdAt,
    audioUrl: e.audioUrl,
    youtubeUrl: e.youtubeUrl ?? undefined,
    spotifyUrl: e.spotifyUrl ?? undefined,
    applePodcastsUrl: e.applePodcastsUrl ?? undefined,
    category: e.category,
    plays: e.plays,
    featured: e.featured,
  };
}

/** Demo rows play stock music instead of a real conversation, so readers never see them. */
function isSampleEpisode(e: any) {
  return String(e.audioUrl ?? "").includes("soundhelix.com");
}

export async function getAllEpisodes(): Promise<PodcastEpisode[]> {
  try {
    return publishedRows<any>(await fetchApi<any>('/api/media/episodes/')).filter((e) => !isSampleEpisode(e)).map(mapEpisode);
  } catch (e) {
    return [];
  }
}

export async function getEpisodeBySlug(slug: string): Promise<PodcastEpisode | undefined> {
  const row = await fetchPublishedBySlug<any>("/api/media/episodes/", slug);
  return row && !isSampleEpisode(row) ? mapEpisode(row) : undefined;
}

export async function getLatestEpisodes(limit = 4): Promise<PodcastEpisode[]> {
  return (await getAllEpisodes()).slice(0, limit);
}

// The API does not support filtering episodes, so these work from the full list.
export async function getPopularEpisodes(limit = 4): Promise<PodcastEpisode[]> {
  return [...(await getAllEpisodes())].sort((a, b) => b.plays - a.plays).slice(0, limit);
}

export async function getFeaturedEpisodes(): Promise<PodcastEpisode[]> {
  return (await getAllEpisodes()).filter((e) => e.featured);
}

export async function getRelatedEpisodes(current: PodcastEpisode, limit = 3): Promise<PodcastEpisode[]> {
  const others = (await getAllEpisodes()).filter((e) => e.slug !== current.slug);
  const sameCategory = others.filter((e) => e.category === current.category);
  return (sameCategory.length > 0 ? sameCategory : others).slice(0, limit);
}

export const podcastCategories = ["Education", "Ground Reports", "Business", "Social Issues", "Politics", "Environment"];
