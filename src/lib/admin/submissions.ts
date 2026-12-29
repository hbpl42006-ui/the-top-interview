export type SubmissionStatus = "NEW" | "NEEDS_INFO" | "UNDER_REVIEW" | "VERIFIED" | "REJECTED" | "PUBLISHED";
export type SubmissionTab = SubmissionStatus | "SPAM" | "ALL";
export type SubmissionCounts = Record<SubmissionTab, number>;

export interface SubmissionRow {
  id: string;
  ref: string;
  source: string;
  preview: string;
  location: string;
  category: string;
  status: SubmissionStatus;
  submittedAt: string;
  flags: { key: string; label: string }[];
  isLikelySpam: boolean;
  duplicateOf: { id: string; ref: string } | null;
  assignedTo: { id: string; name: string } | null;
  mediaCount: number;
  replyWaiting: boolean;
  wasPublic: boolean;
  rejectReason: string;
}

export interface SubmissionFile {
  id: string;
  mimeType: string;
  size: number;
  createdAt: string;
  deletedAt: string | null;
  scan: "CLEAN" | "INFECTED" | "NOT_SCANNED";
  previewUrl: string | null;
  isVideo: boolean;
  downloadName: string;
  warnings: string[];
  metadata: { takenAt?: string; camera?: string; latitude?: number; longitude?: number; width?: number; height?: number; seconds?: number };
  canUse: boolean;
  isOldLink: boolean;
}

export interface CheckItem { key: string; label: string; hint: string; ifNamed: boolean; done: boolean; by: string; at: string | null; canTick: boolean }

export interface Submission extends SubmissionRow {
  description: string;
  creditName: boolean;
  consentAt: string | null;
  editorNote: string;
  keepForLegal: boolean;
  /** `contact` is null for people who may not see contact details. */
  sender: { name: string; contact: string | null; email?: string; phone?: string; whatsapp?: string };
  media: SubmissionFile[];
  checklist: { items: CheckItem[]; namesSomeone: "" | "yes" | "no" };
  missing: string[];
  nextStatuses: SubmissionStatus[];
  messages: { id: string; fromSender: boolean; text: string; by: string; emailed: boolean; createdAt: string; whatsapp: string }[];
  article: { id: string; title: string; displayStatus: string } | null;
  history: { id: number; userName: string; action: string; detail: string; createdAt: string }[];
  canVerify: boolean;
}

export const SUBMISSION_TABS: { key: SubmissionTab; label: string; empty: string }[] = [
  { key: "NEW", label: "New", empty: "No new messages from readers." },
  { key: "NEEDS_INFO", label: "Needs info", empty: "You are not waiting for an answer from anyone." },
  { key: "UNDER_REVIEW", label: "Under review", empty: "Nothing is being checked right now." },
  { key: "VERIFIED", label: "Verified", empty: "No verified submission is waiting for an article." },
  { key: "REJECTED", label: "Rejected", empty: "Nothing was rejected." },
  { key: "PUBLISHED", label: "Published", empty: "No article from a submission is published yet." },
  { key: "SPAM", label: "Likely spam", empty: "Nothing looks like spam." },
  { key: "ALL", label: "All", empty: "Nothing here yet." },
];

export const REJECT_REASONS: Record<string, string> = {
  SPAM: "Spam",
  NO_NEWS_VALUE: "No news value",
  UNVERIFIABLE: "Cannot be verified",
  ABUSIVE: "Abusive",
  DUPLICATE: "Duplicate",
  OTHER: "Other",
};

export function fileSize(bytes: number): string {
  if (!bytes) return "Size not known";
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function timeSince(iso: string, now: number): string {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (minutes < 60) return minutes < 2 ? "Just now" : `${minutes} minutes ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}
