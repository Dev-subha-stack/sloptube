import type { FeedCard } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

function byId(cards: FeedCard[]): FeedCard[] {
  return [...cards].sort((a, b) => a.id.localeCompare(b.id));
}

/** Videos for one UTC day; today's uploads roll into tomorrow's featured pool. */
function poolForDay(cards: FeedCard[], dayStart: number): FeedCard[] {
  const beforeToday = cards.filter((card) => !card.isShort && Date.parse(card.publishedAt) < dayStart);
  const fromPreviousDay = beforeToday.filter((card) => Date.parse(card.publishedAt) >= dayStart - DAY_MS);
  return byId(fromPreviousDay.length ? fromPreviousDay : beforeToday);
}

function pick(pool: FeedCard[], day: number): FeedCard | null {
  if (!pool.length) return null;
  return pool[((day % pool.length) + pool.length) % pool.length] ?? null;
}

/** Same 24-hour featured choice for everyone, independent of personalized home ranking. */
export function pickFeaturedForDay(cards: FeedCard[], now = Date.now()): FeedCard | null {
  const day = Math.floor(now / DAY_MS);
  const dayStart = day * DAY_MS;
  const pool = poolForDay(cards, dayStart);
  if (!pool.length) return null;

  const selected = pick(pool, day);
  const previous = pick(poolForDay(cards, dayStart - DAY_MS), day - 1);
  if (selected && previous?.id === selected.id && pool.length > 1) {
    return pool[(pool.findIndex((card) => card.id === selected.id) + 1) % pool.length] ?? selected;
  }
  return selected;
}

/** Prefer the newest eligible video from the platform owner's public channel. */
export function pickOwnerFeatured(
  cards: FeedCard[],
  badges: { badge: string; channel_handle: string | null }[],
): FeedCard | null {
  const handles = new Set(badges.filter((b) => b.badge === "owner" && b.channel_handle)
    .map((b) => b.channel_handle!.toLowerCase()));
  return cards.filter((c) => !c.isShort && handles.has(c.channel.handle.toLowerCase()))
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || a.id.localeCompare(b.id))[0] ?? null;
}

