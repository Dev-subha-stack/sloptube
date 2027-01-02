import "server-only";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { flagOn } from "@/lib/flags";
import { readSupabaseConfig } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { readPublicBase } from "@/lib/watch/media";
import { decodeCursor, encodeCursor } from "./cursor";
import { pickFeaturedForDay, pickOwnerFeatured } from "./featured";
import { TRENDING_COUNT } from "./score";
import { rowToCard, type FeedCard, type FeedKind, type FeedPage, type FeedRow } from "./types";

/** The public bucket domain, when set (see the Watch page section of the README). */
function mediaPublicBase(): string | null {
  return readPublicBase(process.env.MEDIA_PUBLIC_URL);
}

/** Cards per page on the home grid and the channel Videos tab. */
export const FEED_PAGE_SIZE = 24;

export type FeedState =
  /** The feed flag is off: the pages keep their placeholders. */
  | { kind: "off" }
  | { kind: "no-db" }
  /** feed_videos() is not there yet: migration 008 not applied. */
  | { kind: "not-set-up" }
  /** `now` is when the page was read, so "3 days ago" is the same on the server and in the browser. */
  | { kind: "ready"; page: FeedPage; now: number };

function notSetUp(code: string | undefined) {
  return code === "PGRST202" || code === "42883";
}

/** Is the feed on for the person making this request? Reads the request. */
export async function feedGate(): Promise<"no-db" | "off" | "on"> {
  await connection();
  if (!readSupabaseConfig()) return "no-db";
  const user = await getCurrentUser();
  return (await flagOn("feed", user?.id ?? null)) ? "on" : "off";
}

/**
 * One page of the feed. `cursor` comes from the previous page's `next`.
 * Trending has one page, the top 50. Call inside <Suspense>: it reads the request.
 */
export async function feedState(
  kind: FeedKind,
  opts: { cursor?: string | null; channelId?: string | null; limit?: number } = {},
): Promise<FeedState> {
  const gate = await feedGate();
  if (gate !== "on") return { kind: gate };
  const supabase = await createClient();
  if (!supabase) return { kind: "no-db" };

  const limit = kind === "trending" ? TRENDING_COUNT : Math.min(Math.max(opts.limit ?? FEED_PAGE_SIZE, 1), 50);
  const cursor = kind === "trending" ? null : decodeCursor(opts.cursor);
  if (opts.cursor && kind !== "trending" && !cursor) return { kind: "ready", page: { cards: [], next: null }, now: Date.now() };
  const forChannel = kind === "channel" || kind === "channel_shorts";
  if (forChannel && !opts.channelId) return { kind: "ready", page: { cards: [], next: null }, now: Date.now() };

  // With the shorts flag on (feature 11, migration 013) shorts have their own
  // shelf and tab, so the home grid and the Videos tab leave them out.
  const shortsOn = await flagOn("shorts", (await getCurrentUser())?.id ?? null);
  if (kind === "channel_shorts" && !shortsOn) return { kind: "ready", page: { cards: [], next: null }, now: Date.now() };
  const { data, error } = await supabase.rpc("feed_videos", {
    kind,
    cursor: cursor?.publishedAt ?? null,
    cursor_id: cursor?.id ?? null,
    lim: limit,
    for_channel: forChannel ? opts.channelId : null,
    ...(shortsOn && (kind === "newest" || kind === "channel") ? { exclude_shorts: true } : {}),
  });
  if (error) return notSetUp(error.code) ? { kind: "not-set-up" } : { kind: "ready", page: { cards: [], next: null }, now: Date.now() };

  const rows = (Array.isArray(data) ? data : []) as FeedRow[];
  const publicBase = mediaPublicBase();
  const cards = rows.map((r) => rowToCard(r, publicBase));
  const last = rows[rows.length - 1];
  const next =
    kind !== "trending" && last && rows.length === limit ? encodeCursor({ publishedAt: last.published_at, id: last.id }) : null;
  return { kind: "ready", page: { cards, next }, now: Date.now() };
}

/** Most cards the home page lists in one read (all public videos, newest upload first). */
export const HOME_LIMIT = 1000;

/**
 * Home: every public video, newest upload first, in one light read
 * (home_videos(), card fields only). Snips stay on their shelf when the
 * shorts flag is on. No cursor: the browser caches the whole list.
 */
export async function homeState(): Promise<FeedState> {
  const gate = await feedGate();
  if (gate !== "on") return { kind: gate };
  const supabase = await createClient();
  if (!supabase) return { kind: "no-db" };
  const shortsOn = await flagOn("shorts", (await getCurrentUser())?.id ?? null);
  const { data, error } = await supabase.rpc("home_videos", { lim: HOME_LIMIT, exclude_shorts: shortsOn });
  if (error) {
    if (notSetUp(error.code)) return feedState("newest");
    return { kind: "ready", page: { cards: [], next: null }, now: Date.now() };
  }
  const rows = (Array.isArray(data) ? data : []) as FeedRow[];
  const publicBase = mediaPublicBase();
  // Home never plays video in the grid: no hover clip source.
  const cards = rows.map((r) => ({ ...rowToCard(r, publicBase), previewSrc: null }));
  const now = Date.now();
  const { data: badges } = await supabase.rpc("staff_badges");
  // The optional public selector exposes the existing manual pin to the home feed.
  const homeSelector = supabase as unknown as { rpc: (name: string) => PromiseLike<{ data: unknown; error: unknown }> };
  const { data: pinned } = await homeSelector.rpc("get_home_featured_video");
  const pin = Array.isArray(pinned) ? pinned[0] : pinned;
  const pinnedId = pin && typeof pin === "object" ? (pin as { video_id?: unknown }).video_id : null;
  const featured = cards.find((c) => !c.isShort && c.id === pinnedId)
    ?? pickOwnerFeatured(cards, Array.isArray(badges) ? badges as { badge: string; channel_handle: string | null }[] : [])
    ?? pickFeaturedForDay(cards, now);
  cards.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || b.id.localeCompare(a.id));
  return { kind: "ready", page: { cards, next: null, featured }, now };
}

/**
 * Up next for the watch page: same channel first, then the newest. null when
 * related_videos() is not there yet, so the caller can fall back.
 */
export async function relatedCards(videoId: string, limit = 12): Promise<FeedCard[] | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("related_videos", { video_id: videoId, lim: limit });
  if (error) return null;
  const publicBase = mediaPublicBase();
  return ((Array.isArray(data) ? data : []) as FeedRow[]).map((r) => rowToCard(r, publicBase));
}

export type HashtagCount = { tag: string; videos: number };

/** The most used hashtags on public videos (recent ones first), for the Trending page. */
export async function trendingHashtags(limit = 20): Promise<HashtagCount[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data, error } = await supabase.rpc("trending_hashtags", { lim: limit });
  if (error || !Array.isArray(data)) return [];
  return (data as { tag: string; videos: number }[]).map((r) => ({ tag: r.tag, videos: Number(r.videos) }));
}

/** Public videos carrying a hashtag (in the title, description or tags), most watched first. */
export async function hashtagCards(tag: string): Promise<{ cards: FeedCard[]; now: number }> {
  const supabase = await createClient();
  if (!supabase) return { cards: [], now: Date.now() };
  const { data, error } = await supabase.rpc("hashtag_videos", { _tag: tag, lim: 200 });
  if (error || !Array.isArray(data)) return { cards: [], now: Date.now() };
  const publicBase = mediaPublicBase();
  return { cards: (data as FeedRow[]).map((r) => ({ ...rowToCard(r, publicBase), previewSrc: null })), now: Date.now() };
}

