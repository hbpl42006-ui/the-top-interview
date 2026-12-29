import type { Story, StoryExtra, StoryType } from "@/lib/admin/types";

export interface StoryForm {
  title: string;
  titleHi: string;
  slug: string;
  excerpt: string;
  body: string;
  image: string;
  imageAlt: string;
  categoryId: string;
  reporterId: string;
  locationIds: string[];
  tagNames: string[];
  isBreaking: boolean;
  isFeatured: boolean;
  metaTitle: string;
  metaDescription: string;
  ogImage: string;
  extra: StoryExtra;
}

export function toForm(story: Story | null): StoryForm {
  return {
    title: story?.title ?? "",
    titleHi: story?.titleHi ?? "",
    slug: story?.slug ?? "",
    excerpt: story?.excerpt ?? "",
    body: story?.body ?? "",
    image: story?.image ?? "",
    imageAlt: story?.imageAlt ?? "",
    categoryId: story?.category?.id ?? "",
    reporterId: story?.reporter?.id ?? "",
    locationIds: story?.locations.map((place) => place.id) ?? [],
    tagNames: story?.tags ?? [],
    isBreaking: story?.isBreaking ?? false,
    isFeatured: story?.isFeatured ?? false,
    metaTitle: story?.metaTitle ?? "",
    metaDescription: story?.metaDescription ?? "",
    ogImage: story?.ogImage ?? "",
    extra: story?.extra ?? {},
  };
}

/** Only the fields that changed, in the shape the API expects. */
export function changedFields(saved: StoryForm, now: StoryForm): Record<string, unknown> {
  const changes: Record<string, unknown> = {};
  for (const key of Object.keys(now) as (keyof StoryForm)[]) {
    if (JSON.stringify(saved[key]) === JSON.stringify(now[key])) continue;
    changes[key] = (key === "categoryId" || key === "reporterId") && now[key] === "" ? null : now[key];
  }
  return changes;
}

export function textLength(html: string): number {
  return html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim().length;
}

export interface Check { key: string; label: string; done: boolean; required: boolean }

/** The same rules as publish_checks in backend/cms/services.py, so the list updates while typing. The API has the last word. */
export function publishChecks(type: StoryType, form: StoryForm, hasOwnReporter: boolean): Check[] {
  const chapters = form.extra.chapters?.some((chapter) => chapter.title.trim() || chapter.body.trim()) ?? false;
  const checks: Check[] = [
    { key: "title", label: "Title", done: Boolean(form.title.trim()), required: true },
    { key: "body", label: type === "SPECIAL_REPORT" ? "Story text or chapters" : "Story text", done: textLength(form.body) > 0 || chapters, required: true },
    { key: "excerpt", label: "Short summary", done: form.excerpt.trim().length >= 10, required: true },
    { key: "image", label: "Cover image", done: Boolean(form.image), required: true },
    { key: "imageAlt", label: "Image description", done: Boolean(form.imageAlt.trim()), required: true },
    { key: "category", label: "Category", done: Boolean(form.categoryId), required: true },
    { key: "metaDescription", label: "Search description", done: Boolean(form.metaDescription.trim()), required: false },
    { key: "reporter", label: "Reporter name", done: Boolean(form.reporterId) || hasOwnReporter, required: false },
    { key: "locations", label: "Location", done: form.locationIds.length > 0, required: false },
  ];
  if (type === "INTERVIEW") checks.splice(1, 0, { key: "guestName", label: "Guest name", done: Boolean(form.extra.guestName?.trim()), required: true });
  return checks;
}
