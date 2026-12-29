import type { Metadata } from "next";
import { AdminMain, AdminTopbar } from "@/components/admin/admin-topbar";
import { VideoManager, type ManagedVideo } from "@/components/admin/video-manager";
import { can } from "@/lib/admin/roles";
import { cmsList, requireCapability } from "@/lib/admin/server";
import { getChannelVideos } from "@/lib/data/youtube";
import { SAMPLE_SLUGS } from "@/lib/data/videos";

export const metadata: Metadata = { title: "Videos" };

interface VideoRow { id: string; slug: string; title: string; category: string; thumbnail: string; youtubeId: string; status: string; publishedAt: string | null; createdAt: string }

export default async function VideosPage() {
  const { role } = await requireCapability("videos", "media.view");
  const [channel, rows] = await Promise.all([getChannelVideos(), cmsList<VideoRow>("videos/")]);
  const saved = new Map(rows.filter((row) => !SAMPLE_SLUGS.has(row.slug)).map((row) => [row.youtubeId, row]));

  const videos: ManagedVideo[] = channel.map((video) => {
    const row = saved.get(video.youtubeId);
    saved.delete(video.youtubeId);
    return {
      youtubeId: video.youtubeId,
      rowId: row?.id ?? null,
      title: row?.title ?? video.title,
      category: row?.category ?? video.category,
      thumbnail: video.thumbnail,
      publishedAt: video.publishedAt,
      hidden: row ? row.status !== "PUBLISHED" : false,
    };
  });
  for (const row of saved.values()) {
    videos.push({ youtubeId: row.youtubeId, rowId: row.id, title: row.title, category: row.category, thumbnail: row.thumbnail, publishedAt: row.publishedAt ?? row.createdAt, hidden: row.status !== "PUBLISHED" });
  }
  videos.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  return (
    <>
      <AdminTopbar title="Videos" />
      <AdminMain><VideoManager videos={videos} canEdit={can(role, "videos")} /></AdminMain>
    </>
  );
}
