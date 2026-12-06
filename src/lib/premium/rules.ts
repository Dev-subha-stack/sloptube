// Slop+, timeouts and staff tools: the fixed choices, as plain data.
// Keep in step with slop_plus_grant(), admin_set_timeout() and create_upload() in the database.
// No imports, so tests can load it directly.

export const STANDARD_UPLOAD_BYTES = 100 * 1024 * 1024;
export const SLOP_PLUS_UPLOAD_BYTES = 200 * 1024 * 1024;

/** The most one upload can be: 200 MB with Slop+, 100 MB without. */
export function uploadLimitBytes(slopPlus: boolean): number {
  return slopPlus ? SLOP_PLUS_UPLOAD_BYTES : STANDARD_UPLOAD_BYTES;
}

/** What people can buy, with the starting prices (the owner can change prices in the admin panel). */
export const PLAN_TIERS = [
  { tier: "1m", label: "1 Month", days: 30, defaultCents: 500 },
  { tier: "3m", label: "3 Months", days: 90, defaultCents: 1500 },
  { tier: "6m", label: "6 Months", days: 180, defaultCents: 3000 },
  { tier: "1y", label: "1 Year", days: 365, defaultCents: 5000 },
] as const;

/** What admins can give for free. */
export const GRANT_DURATIONS = [
  { key: "1d", label: "1 Day", days: 1 },
  { key: "1w", label: "1 Week", days: 7 },
  { key: "1m", label: "1 Month", days: 30 },
  { key: "3m", label: "3 Months", days: 90 },
  { key: "6m", label: "6 Months", days: 180 },
  { key: "1y", label: "1 Year", days: 365 },
] as const;

export function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}

/** "12.50" -> 1250. Null when it is not a price between $0 and $10,000. */
export function parsePrice(text: string): number | null {
  const t = text.trim().replace(/^\$/, "");
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(t)) return null;
  const cents = Math.round(Number(t) * 100);
  return cents >= 0 && cents <= 1_000_000 ? cents : null;
}

/** The badge a member wears, by days of unbroken membership. */
export function tenureBadge(days: number): string {
  if (days >= 365) return "Slop+ 1Y";
  if (days >= 180) return "Slop+ 6M";
  if (days >= 90) return "Slop+ 3M";
  if (days >= 30) return "Slop+ 1M";
  return "Slop+";
}

export const TIMEOUT_TIERS = [
  { tier: 1, label: "Tier 1", can: "Can watch and comment", cannot: "Cannot upload videos" },
  { tier: 2, label: "Tier 2", can: "Can watch", cannot: "Cannot comment or upload videos" },
  { tier: 3, label: "Tier 3", can: "Nothing", cannot: "Cannot watch, comment or upload videos" },
] as const;

export type TimeoutAbility = "watch" | "comment" | "upload";

/** What a timeout tier still allows (0 = no timeout). */
export function timeoutAllows(tier: number, what: TimeoutAbility): boolean {
  if (what === "upload") return tier < 1;
  if (what === "comment") return tier < 2;
  return tier < 3;
}

export const TIMEOUT_UNITS = { minutes: 1, hours: 60, days: 1440 } as const;
export type TimeoutUnit = keyof typeof TIMEOUT_UNITS;
export const TIMEOUT_MAX_MINUTES = 525_600; // one year

/** A custom length in minutes, or null when it is not between one minute and one year. */
export function timeoutMinutes(amount: number, unit: TimeoutUnit): number | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const minutes = Math.round(amount * TIMEOUT_UNITS[unit]);
  return minutes >= 1 && minutes <= TIMEOUT_MAX_MINUTES ? minutes : null;
}

export const ANNOUNCEMENT_IMAGE_MAX = 10 * 1024 * 1024;
export const ANNOUNCEMENT_VIDEO_MAX = 100 * 1024 * 1024;

/** Announcement attachments: PNG/JPG pictures, or an MP4 under 100 MB. */
export function announcementMedia(file: { type: string; size: number }): { ok: true; kind: "image" | "video"; ext: string } | { ok: false; error: string } {
  if (file.type === "image/png" || file.type === "image/jpeg") {
    if (file.size > ANNOUNCEMENT_IMAGE_MAX) return { ok: false, error: "Pictures can be up to 10 MB." };
    return { ok: true, kind: "image", ext: file.type === "image/png" ? "png" : "jpg" };
  }
  if (file.type === "video/mp4") {
    if (file.size >= ANNOUNCEMENT_VIDEO_MAX) return { ok: false, error: "Videos must be under 100 MB." };
    return { ok: true, kind: "video", ext: "mp4" };
  }
  return { ok: false, error: "Attach a PNG or JPG picture, or an MP4 video." };
}

/** Is an announcement showing right now, given its switch and schedule? */
export function announcementLive(a: { active: boolean; starts_at?: string | null; expires_at?: string | null }, now: number): boolean {
  if (!a.active) return false;
  if (a.starts_at && Date.parse(a.starts_at) > now) return false;
  if (a.expires_at && Date.parse(a.expires_at) <= now) return false;
  return true;
}

/** Only Google Forms links can be used for applications. */
export function googleFormProblem(url: string): string | null {
  return /^https:\/\/(docs\.google\.com\/forms\/|forms\.gle\/)\S+$/.test(url.trim()) ? null : "Paste a Google Forms link (https://docs.google.com/forms/... or https://forms.gle/...).";
}

/** Read notifications are deleted a day after they were seen; unseen ones are kept. */
export function notificationExpired(n: { read: boolean; read_at: string | null }, now: number): boolean {
  return n.read && n.read_at !== null && now - Date.parse(n.read_at) > 24 * 60 * 60 * 1000;
}

export const COMMENT_QUARANTINE_DAYS = 30;
