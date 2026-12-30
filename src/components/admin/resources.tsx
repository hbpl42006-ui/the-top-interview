"use client";

import { ResourceManager, type ResourceConfig } from "@/components/admin/resource-manager";
import { ROLE_HELP, ROLE_LABELS } from "@/lib/admin/roles";
import { istDateTime } from "@/lib/admin/time";
import type { Named, StateRow } from "@/lib/admin/types";
import type { UserRole } from "@/types/domain";

const stories = (count: number) => (count === 1 ? "1 story" : `${count} stories`);

export interface CategoryRow extends Named { slug: string; storyCount: number }

const categories: ResourceConfig<CategoryRow> = {
  endpoint: "categories",
  noun: "category",
  title: (row) => row.name,
  subtitle: (row) => stories(row.storyCount),
  fields: [{ name: "name", label: "Name", required: true }],
  emptyText: "Categories group stories on the website, for example Politics or Education.",
};

export function CategoryManager({ rows }: { rows: CategoryRow[] }) {
  return <ResourceManager rows={rows} config={categories} />;
}

const states: ResourceConfig<StateRow> = {
  endpoint: "states",
  noun: "state",
  title: (row) => row.name,
  subtitle: (row) => `${row.cities.map((city) => city.name).join(", ") || "No cities yet"} (${stories(row.storyCount)})`,
  toForm: (row) => ({ cities: row.cities.map((city) => city.name).join("\n") }),
  fields: [
    { name: "name", label: "State", required: true },
    { name: "cities", label: "Cities and districts", type: "lines", hint: "One on each line" },
  ],
  emptyText: "Add a state and its cities so stories can be tagged with a place.",
};

export function StateManager({ rows }: { rows: StateRow[] }) {
  return <ResourceManager rows={rows} config={states} />;
}

export interface ReporterRow extends Named { designation: string; bio: string; photo: string; email: string | null; twitter: string | null; instagram: string | null; locationId: string | null; userId: string | null; storyCount: number }

export function ReporterManager({ rows, cities, logins, canEdit }: { rows: ReporterRow[]; cities: { value: string; label: string }[]; logins: { value: string; label: string }[] | null; canEdit: boolean }) {
  const config: ResourceConfig<ReporterRow> = {
    endpoint: "reporters",
    noun: "reporter",
    title: (row) => row.name,
    subtitle: (row) => [row.designation, stories(row.storyCount)].filter(Boolean).join(", "),
    image: (row) => row.photo,
    fields: [
      { name: "name", label: "Full name", required: true },
      { name: "designation", label: "Job title", required: true, placeholder: "Ground Reporter" },
      { name: "bio", label: "About", type: "textarea", required: true, hint: "Two or three lines, shown on the reporter's page" },
      { name: "photo", label: "Photo", type: "image", folder: "reporters" },
      { name: "locationId", label: "Based in", type: "select", options: [{ value: "", label: "Not set" }, ...cities] },
      ...(logins ? [{ name: "userId", label: "Login account", type: "select" as const, options: [{ value: "", label: "No login" }, ...logins], hint: "This person can then sign in and write their own stories" }] : []),
      { name: "email", label: "Public email", type: "email" },
      { name: "twitter", label: "X (Twitter) link", type: "url" },
      { name: "instagram", label: "Instagram link", type: "url" },
    ],
    emptyText: "Add the people whose names appear on stories.",
  };
  return <ResourceManager rows={rows} config={config} canEdit={canEdit} />;
}

export interface TeamRow extends Named { designation: string; bio: string; photo: string; isActive: boolean; displayOrder: number }

const team: ResourceConfig<TeamRow> = {
  endpoint: "team",
  noun: "team member",
  title: (row) => row.name,
  subtitle: (row) => row.designation,
  image: (row) => row.photo,
  status: (row) => (row.isActive ? undefined : "UNPUBLISHED"),
  defaults: { isActive: true, displayOrder: 0 },
  fields: [
    { name: "name", label: "Full name", required: true },
    { name: "designation", label: "Job title", required: true },
    { name: "bio", label: "About", type: "textarea", required: true },
    { name: "photo", label: "Photo", type: "image", folder: "team-members" },
    { name: "displayOrder", label: "Position in the list", type: "number", hint: "Smaller numbers come first" },
    { name: "isActive", label: "Show on the website", type: "checkbox" },
    { name: "twitter", label: "X (Twitter) link", type: "url" },
    { name: "instagram", label: "Instagram link", type: "url" },
    { name: "facebook", label: "Facebook link", type: "url" },
    { name: "linkedin", label: "LinkedIn link", type: "url" },
  ],
  emptyText: "Team members are shown on the About page.",
};

export function TeamManager({ rows }: { rows: TeamRow[] }) {
  return <ResourceManager rows={rows} config={team} />;
}

export interface UserRow { id: string; name: string; email: string; role: UserRole; is_active: boolean; reporterName: string; mustChangePassword?: boolean; locked?: boolean }

const MAIN_ROLES: UserRole[] = ["SUPER_ADMIN", "EDITOR", "REPORTER", "VIEWER"];
const OLDER_ROLES: UserRole[] = ["ADMIN", "VIDEO_EDITOR", "PODCAST_MANAGER", "MODERATOR", "USER"];

const users: ResourceConfig<UserRow> = {
  endpoint: "users",
  noun: "user",
  title: (row) => row.name,
  subtitle: (row) => (
    <>
      {row.email}
      <span className="block">{ROLE_LABELS[row.role]}: {ROLE_HELP[row.role]}{row.role === "REPORTER" && !row.reporterName && ". Not linked to a reporter page yet"}{row.mustChangePassword ? ". Must change password on next login" : ""}</span>
    </>
  ),
  status: (row) => (row.locked ? "LOCKED" : row.is_active ? undefined : "INACTIVE"),
  defaults: { role: "REPORTER", is_active: true },
  fields: [
    { name: "name", label: "Full name", required: true },
    { name: "email", label: "Email", type: "email", required: true },
    { name: "role", label: "Role", type: "select", required: true, options: [...MAIN_ROLES, ...OLDER_ROLES].map((role) => ({ value: role, label: `${ROLE_LABELS[role]}: ${ROLE_HELP[role]}` })) },
    { name: "password", label: "Password", type: "password", hint: "At least 8 characters. When editing, leave empty to keep the old one." },
    { name: "is_active", label: "Can sign in", type: "checkbox" },
  ],
  emptyText: "Add the people who need to sign in here.",
  deleteWarning: (row) => <><strong className="text-foreground">{row.name}</strong> will not be able to sign in any more. Their stories stay. To block someone for a while, edit them and untick “Can sign in”.</>,
};

export function UserManager({ rows }: { rows: UserRow[] }) {
  return <ResourceManager rows={rows} config={users} />;
}

export interface AdRow extends Named { placement: string; creativeUrl: string | null; targetUrl: string | null; isActive: boolean; startDate: string | null; endDate: string | null }

const PLACEMENTS = [
  ["HEADER", "Top of the page"], ["IN_ARTICLE", "Inside stories"], ["SIDEBAR", "Sidebar"], ["HOMEPAGE", "Home page"],
  ["VIDEO_PAGE", "Video page"], ["PODCAST_PAGE", "Podcast page"], ["FOOTER", "Bottom of the page"],
].map(([value, label]) => ({ value, label }));

const ads: ResourceConfig<AdRow> = {
  endpoint: "ads",
  noun: "advertisement",
  title: (row) => row.name,
  subtitle: (row) => [PLACEMENTS.find((p) => p.value === row.placement)?.label, row.endDate && `until ${istDateTime(row.endDate)}`].filter(Boolean).join(", "),
  status: (row) => (row.isActive ? "ACTIVE" : "INACTIVE"),
  defaults: { placement: "HOMEPAGE", isActive: false },
  fields: [
    { name: "name", label: "Name", required: true, hint: "Only the team sees this" },
    { name: "placement", label: "Where it shows", type: "select", required: true, options: PLACEMENTS },
    { name: "creativeUrl", label: "Picture", type: "image", folder: "advertisements" },
    { name: "targetUrl", label: "Link when clicked", type: "url", placeholder: "https://" },
    { name: "startDate", label: "Start (optional)", type: "datetime" },
    { name: "endDate", label: "End (optional)", type: "datetime" },
    { name: "isActive", label: "Running", type: "checkbox" },
  ],
  emptyText: "Advertisements appear on the website between their start and end dates.",
};

export function AdManager({ rows }: { rows: AdRow[] }) {
  return <ResourceManager rows={rows} config={ads} />;
}

export interface EpisodeRow { id: string; title: string; episodeNumber: number; guestName: string; cover: string; status: string; publishedAt: string | null; audioUrl: string }

const episodes: ResourceConfig<EpisodeRow> = {
  endpoint: "episodes",
  noun: "episode",
  title: (row) => row.title,
  subtitle: (row) => (
    <>
      {[`Episode ${row.episodeNumber}`, row.guestName, row.publishedAt && istDateTime(row.publishedAt)].filter(Boolean).join(", ")}
      {row.audioUrl.includes("soundhelix.com") && <span className="block font-medium text-foreground">Demo episode with sample music. It is not shown on the website.</span>}
    </>
  ),
  status: (row) => (row.status === "PUBLISHED" && row.publishedAt && new Date(row.publishedAt) > new Date() ? "SCHEDULED" : row.status),
  defaults: { status: "DRAFT", featured: false },
  fields: [
    { name: "title", label: "Title", required: true },
    { name: "guestName", label: "Guest", required: true },
    { name: "description", label: "About this episode", type: "textarea", required: true },
    { name: "cover", label: "Cover image", type: "image", folder: "podcasts" },
    { name: "audioUrl", label: "Audio link", type: "url", required: true, hint: "The address of the MP3 file, starting with https://" },
    { name: "youtubeUrl", label: "YouTube link", type: "url" },
    { name: "spotifyUrl", label: "Spotify link", type: "url" },
    { name: "applePodcastsUrl", label: "Apple Podcasts link", type: "url" },
    { name: "duration", label: "Length", placeholder: "32:10" },
    { name: "category", label: "Topic", type: "select", required: true, options: ["Education", "Ground Reports", "Business", "Social Issues", "Politics", "Environment"].map((value) => ({ value, label: value })) },
    { name: "status", label: "Status", type: "select", required: true, options: [{ value: "DRAFT", label: "Draft (not on the website)" }, { value: "PUBLISHED", label: "Published" }, { value: "UNPUBLISHED", label: "Hidden" }] },
    { name: "publishedAt", label: "Publish date (optional)", type: "datetime", hint: "Pick a future time to schedule it. Indian time." },
    { name: "featured", label: "Featured episode", type: "checkbox" },
  ],
  emptyText: "Add an episode with its audio link. Podcast videos from YouTube are listed on the Podcasts page by themselves.",
};

export function EpisodeManager({ rows, canEdit }: { rows: EpisodeRow[]; canEdit: boolean }) {
  return <ResourceManager rows={rows} config={episodes} canEdit={canEdit} />;
}
