// Site announcements: kinds, labels, limits and which one the banner shows.
// No imports, so tests can load it directly.

export const ANNOUNCEMENT_KINDS = ["updates", "casual", "suggestion", "feature", "fix", "maintenance", "update"] as const;
export type AnnouncementKind = (typeof ANNOUNCEMENT_KINDS)[number];

export const KIND_LABEL: Record<AnnouncementKind, string> = {
  update: "Update",
  updates: "Updates",
  casual: "Casual",
  suggestion: "Recommendation / Suggestion",
  feature: "New feature",
  fix: "Bug fix",
  maintenance: "Maintenance",
};

export const TITLE_MAX = 120;
export const BODY_MAX = 2000;

export type Announcement = {
  id: string;
  title: string;
  body: string;
  kind: AnnouncementKind;
  link: string | null;
  active: boolean;
  created_at: string;
  display_mode?: "banner" | "overlay";
  media_path?: string | null;
  media_type?: "image" | "video" | null;
  starts_at?: string | null;
  expires_at?: string | null;
};

/** The columns every announcement read asks for. */
export const ANNOUNCEMENT_COLUMNS = "id, title, body, kind, link, active, created_at, display_mode, media_path, media_type, starts_at, expires_at";

export function announcementMediaUrl(path: string | null | undefined): string | null {
  return path ? `/api/public/images/announcements/${path}` : null;
}

/** Showing now: switched on, started, and not expired. */
export function isLive(a: Announcement, now: number): boolean {
  if (!a.active) return false;
  if (a.starts_at && Date.parse(a.starts_at) > now) return false;
  if (a.expires_at && Date.parse(a.expires_at) <= now) return false;
  return true;
}

/** A link must be a full https address or a page on this site. */
export function linkProblem(link: string): string | null {
  const l = link.trim();
  if (!l) return null;
  if (l.startsWith("/") && !l.startsWith("//")) return null;
  if (/^https:\/\/[^\s]+$/i.test(l)) return null;
  return "Links must start with https:// or /";
}

export function announcementProblem(title: string, body: string, link: string): string | null {
  if (!title.trim()) return "Give the announcement a title.";
  if (title.trim().length > TITLE_MAX) return `Titles can be up to ${TITLE_MAX} characters.`;
  if (body.length > BODY_MAX) return `Messages can be up to ${BODY_MAX} characters.`;
  return linkProblem(link);
}

/** The banner shows the newest live announcement the person has not closed. */
export function bannerPick(list: readonly Announcement[], dismissed: ReadonlySet<string>, now: number = Date.now(), mode: "banner" | "overlay" = "banner"): Announcement | null {
  const live = list.filter((a) => isLive(a, now) && !dismissed.has(a.id) && (a.display_mode ?? "banner") === mode);
  live.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return live[0] ?? null;
}
