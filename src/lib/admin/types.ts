export type StoryType = "NEWS" | "GROUND_REPORT" | "INTERVIEW" | "SPECIAL_REPORT";
export type StoryStatus = "DRAFT" | "IN_REVIEW" | "PUBLISHED" | "ARCHIVED";
export type DisplayStatus = StoryStatus | "SCHEDULED" | "NEEDS_INFO";
export interface Named { id: string; name: string }

export interface StoryRow {
  id: string;
  type: StoryType;
  slug: string;
  title: string;
  titleHi: string;
  image: string;
  imageAlt: string;
  status: StoryStatus;
  displayStatus: DisplayStatus;
  publishedAt: string | null;
  isBreaking: boolean;
  isFeatured: boolean;
  category: Named | null;
  reporter: Named | null;
  locations: Named[];
  views: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  canEdit: boolean;
  /** When it stops by itself. Null while it is off or not published. */
  breakingUntil: string | null;
  heroUntil: string | null;
}

export interface StoryExtra {
  imageCaption?: string;
  imageCredit?: string;
  filePhoto?: boolean;
  /** ISO times. Empty: from publishing, for 12 hours. */
  heroFrom?: string;
  heroUntil?: string;
  subheadline?: string;
  videoUrl?: string;
  contentLabel?: string;
  factCheck?: string;
  quoteText?: string;
  quoteAttribution?: string;
  keyPoints?: string[];
  locationLabel?: string;
  duration?: string;
  mapQuery?: string;
  guestName?: string;
  guestDesignation?: string;
  guestPhoto?: string;
  interviewCategory?: string;
  seriesName?: string;
  chapters?: { title: string; body: string }[];
  timeline?: { date: string; event: string }[];
}

export interface Story extends StoryRow {
  excerpt: string;
  body: string;
  tags: string[];
  metaTitle: string;
  metaDescription: string;
  ogImage: string;
  extra: StoryExtra;
  reviewNote?: string;
  isLive: boolean;
  /** Set when the story was started from a reader's submission. */
  submissionId: string | null;
}

export interface MediaAsset {
  id: string;
  url: string;
  name: string;
  alt: string;
  mimeType: string;
  size: number;
  width: number;
  height: number;
  uploadedBy: string;
  createdAt: string;
  hiddenAt: string | null;
}

export interface AuditRow {
  id: number;
  userName: string;
  action: string;
  objectType: string;
  objectId: string;
  objectTitle: string;
  detail: string;
  createdAt: string;
}

export interface Page<T> { count: number; results: T[] }
export interface StateRow extends Named { slug: string; cities: Named[]; storyCount: number }

export const STORY_TYPES: Record<StoryType, { label: string; plural: string; path: string; hint: string; upload: "news" | "ground-reports" | "interviews" | "special-reports" }> = {
  NEWS: { label: "News", plural: "News", path: "news", hint: "A report on something that happened", upload: "news" },
  GROUND_REPORT: { label: "Ground Report", plural: "Ground Reports", path: "ground-report", hint: "Reporting from the spot, often with a video and a map", upload: "ground-reports" },
  INTERVIEW: { label: "Interview", plural: "Interviews", path: "interview", hint: "A conversation with one guest", upload: "interviews" },
  SPECIAL_REPORT: { label: "Special Report", plural: "Special Reports", path: "special-report", hint: "A long investigation with chapters and a timeline", upload: "special-reports" },
};

export const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  IN_REVIEW: "In review",
  NEEDS_INFO: "Needs info",
  PUBLISHED: "Published",
  SCHEDULED: "Scheduled",
  ARCHIVED: "Archived",
  TRASH: "Trash",
};
