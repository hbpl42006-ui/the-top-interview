export type Category =
  | "Ground Reports"
  | "Breaking News"
  | "Local News"
  | "National News"
  | "Interviews"
  | "Special Reports"
  | "Public Issues"
  | "Politics"
  | "Education"
  | "Technology"
  | "Business"
  | "Entertainment"
  | "Sports"
  | "Crime & Safety"
  | "Social Issues"
  | "Trending Stories";

export type ContentType =
  | "news"
  | "ground-report"
  | "interview"
  | "video"
  | "podcast"
  | "special-report";

export interface Reporter {
  id: string;
  slug: string;
  name: string;
  designation: string;
  location: string;
  bio: string;
  photo: string;
  twitter?: string;
  instagram?: string;
  email?: string;
  articleCount: number;
  groundReportCount: number;
  interviewCount: number;
}

export interface StateInfo {
  id: string;
  slug: string;
  name: string;
  cities: string[];
  storyCount: number;
}

/** What the line under a photo says. */
export interface PhotoNote {
  imageCaption?: string;
  imageCredit?: string;
  /** An old or symbolic photo. */
  filePhoto?: boolean;
}

export interface NewsArticle extends PhotoNote {
  id: string;
  slug: string;
  type: ContentType;
  headline: string;
  subheadline: string;
  category: Category;
  location?: string;
  /** The chosen place; `location` may be a hand-written one. */
  city?: string;
  state?: string;
  image: string;
  videoUrl?: string;
  excerpt: string;
  /** Cleaned HTML from the editor. Empty in lists. */
  bodyHtml: string;
  imageAlt: string;
  metaTitle?: string;
  metaDescription?: string;
  ogImage?: string;
  quote?: { text: string; attribution: string };
  /** Set when a reader sent the first tip: their name, or a general label. */
  readerCredit?: string;
  keyPoints?: string[];
  reporter: string;
  reporterName: string;
  publishedAt: string;
  updatedAt?: string;
  tags: string[];
  isBreaking?: boolean;
  /** Start of its turn as the big story on the home page. Only set during that turn. */
  heroFrom?: string;
  factCheck?: "Verified" | "Under Review" | "Disputed";
  contentLabel?: "News" | "Opinion" | "Sponsored";
  readMinutes: number;
}

export interface GroundReport extends PhotoNote {
  id: string;
  slug: string;
  headline: string;
  location: string;
  /** The chosen place; `location` may be a hand-written one. */
  city: string;
  state: string;
  reporter: string;
  reporterName: string;
  category: Category;
  image: string;
  videoUrl?: string;
  excerpt: string;
  /** Cleaned HTML from the editor. Empty in lists. */
  bodyHtml: string;
  imageAlt: string;
  metaTitle?: string;
  metaDescription?: string;
  ogImage?: string;
  publishedAt: string;
  duration?: string;
  tags: string[];
  mapQuery: string;
}

export interface Guest {
  slug: string;
  name: string;
  designation: string;
  category: string;
  photo: string;
  bio: string;
}

export interface Interview {
  id: string;
  slug: string;
  guest: string;
  guestDesignation: string;
  guestPhoto: string;
  category: string;
  topic: string;
  thumbnail: string;
  videoUrl?: string;
  duration: string;
  excerpt: string;
  /** Cleaned HTML from the editor. Empty in lists. */
  bodyHtml: string;
  imageAlt: string;
  metaTitle?: string;
  metaDescription?: string;
  ogImage?: string;
  publishedAt: string;
  reporter: string;
  reporterName: string;
  tags: string[];
}

export interface PodcastEpisode {
  slug: string;
  episodeNumber: number;
  title: string;
  guest: string;
  cover: string;
  description: string;
  duration: string;
  publishedAt: string;
  audioUrl: string;
  youtubeUrl?: string;
  spotifyUrl?: string;
  applePodcastsUrl?: string;
  category: string;
  featured?: boolean;
}

export interface Video {
  slug: string;
  title: string;
  category: ContentType;
  thumbnail: string;
  youtubeId: string;
  /** Empty when unknown. */
  duration: string;
  /** 0 when unknown. */
  views: number;
  /** Empty when unknown. */
  publishedAt: string;
  description?: string;
  /** Vertical YouTube Short. */
  isShort?: boolean;
}

export interface SpecialReport extends PhotoNote {
  slug: string;
  title: string;
  dek: string;
  seriesName?: string;
  reporter: string;
  reporterName: string;
  /** Cleaned HTML from the editor. Empty in lists. */
  bodyHtml: string;
  imageAlt: string;
  metaTitle?: string;
  metaDescription?: string;
  ogImage?: string;
  image: string;
  location: string;
  publishedAt: string;
  chapters: { title: string; body: string }[];
  timeline: { date: string; event: string }[];
}

export interface Comment {
  id: string;
  articleSlug: string;
  name: string;
  message: string;
  createdAt: string;
  status: "pending" | "approved" | "rejected";
}

export interface NewsSubmission {
  id: string;
  name: string;
  contact: string;
  location: string;
  category: string;
  description: string;
  mediaAttached: boolean;
  status: "pending" | "reviewed" | "published" | "rejected";
  submittedAt: string;
}
