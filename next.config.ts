import type { NextConfig } from "next";

/** Old admin pages, so bookmarks keep working. */
const movedAdminPages: Record<string, string> = {
  news: "content?type=NEWS",
  "ground-reports": "content?type=GROUND_REPORT",
  interviews: "content?type=INTERVIEW",
  "special-reports": "content?type=SPECIAL_REPORT",
  categories: "taxonomy",
  locations: "taxonomy",
  comments: "inbox?tab=comments",
  contact: "inbox?tab=contact",
  users: "settings/users",
  "team-members": "settings/team",
  advertisements: "settings/ads",
};

const nextConfig: NextConfig = {
  async redirects() {
    return Object.entries(movedAdminPages).map(([from, to]) => ({ source: `/admin/${from}`, destination: `/admin/${to}`, permanent: false }));
  },

  images: {
    // 60 is for the lead photo: hardly visible on a phone, and about a quarter smaller.
    qualities: [60, 75],
    remotePatterns: [
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "i.pravatar.cc" },
      { protocol: "https", hostname: "img.youtube.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
      // Instagram image URLs can resolve through this crawler/CDN host.
      { protocol: "https", hostname: "lookaside.instagram.com" },
    ],
  },
};

export default nextConfig;
