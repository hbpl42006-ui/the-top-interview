import type { Metadata } from "next";
import { VideoManager, type ManagedVideo } from "@/components/admin/video-manager";
import { StaffMain, StaffTopbar } from "@/components/staff/staff-topbar";
import { can } from "@/lib/admin/roles";
import { requireStaffCapability, staffList } from "@/lib/admin/server";
import { SAMPLE_SLUGS } from "@/lib/data/videos";
import { getChannelVideos } from "@/lib/data/youtube";

export const metadata: Metadata = { title: "Videos (YouTube)" };

interface VideoRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  thumbnail: string;
  youtubeId: string;
  status: string;
  publishedAt: string | null;
  createdAt: string;
}

export default async function StaffVideosPage() {
  const { role } = await requireStaffCapability("videos", "videos.view", "media.view");
  const canEdit = can(role, "videos");
  const [channel, rows] = await Promise.all([getChannelVideos(), staffList<VideoRow>("videos/")]);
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
    videos.push({
      youtubeId: row.youtubeId,
      rowId: row.id,
      title: row.title,
      category: row.category,
      thumbnail: row.thumbnail,
      publishedAt: row.publishedAt ?? row.createdAt,
      hidden: row.status !== "PUBLISHED",
    });
  }
  videos.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  return (
    <>
      <StaffTopbar title="Videos (YouTube synced)" />
      <StaffMain>
        {!canEdit && (
          <p className="text-sm text-muted">
            Read-only view of synced YouTube videos. Ask an editor to rename or hide a video.
          </p>
        )}
        <VideoManager videos={videos} canEdit={canEdit} />
      </StaffMain>
    </>
  );
}
