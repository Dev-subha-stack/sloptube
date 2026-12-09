// GIF search rules (Gifsnap). No imports, so tests can load it.
// Gifsnap has no adult-content switch, so the app refuses adult searches and
// drops results whose title reads as adult before anything is shown.

export type SnapGif = { id: string; title: string; url: string; preview_url: string; width: number; height: number };

/** Whole words that mark a search or a GIF title as adult. */
const BLOCKED_WORDS = [
  "nsfw", "porn", "porno", "pornhub", "xxx", "sex", "sexy", "sexual", "nude", "nudes", "naked", "nudity", "boob", "boobs", "tits", "titties",
  "ass", "booty", "butt", "twerk", "twerking", "dick", "cock", "penis", "pussy", "vagina", "cum", "cumshot", "blowjob", "handjob", "bj",
  "hentai", "ecchi", "lewd", "horny", "fetish", "bdsm", "kink", "kinky", "strip", "stripper", "striptease", "thong", "lingerie", "bikini",
  "erotic", "erotica", "orgasm", "milf", "onlyfans", "escort", "hooker", "whore", "slut", "fuck", "fucking", "fap", "nipple", "nipples",
  "topless", "upskirt", "camgirl", "hot", "thirst", "thirsty", "seduce", "seductive", "gore", "beheading",
];
/** Pieces that are adult wherever they sit inside a word. */
const BLOCKED_PIECES = ["porn", "hentai", "nsfw", "xxx", "blowjob", "handjob", "cumshot", "onlyfans", "striptease"];

const words = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** True when this text (a search or a GIF title) reads as adult. */
export function gifTextBlocked(text: string): boolean {
  const lower = text.toLowerCase();
  if (BLOCKED_PIECES.some((p) => lower.includes(p))) return true;
  return words(text).some((w) => BLOCKED_WORDS.includes(w));
}

const SNAP_URL = /^https:\/\/media\.gifsnap\.com\/(?:gifs|stickers)\/[A-Za-z0-9_-]{1,120}\.(?:gif|webp)$/;

/** Only Gifsnap's own picture addresses are shown as GIFs. */
export function isSnapGifUrl(url: string): boolean {
  return SNAP_URL.test(url);
}

/** The results that may be shown: safe title, a real Gifsnap picture, no repeats. */
export function safeGifs(list: readonly SnapGif[]): SnapGif[] {
  const seen = new Set<string>();
  return list.filter((g) => {
    if (!g || typeof g.url !== "string" || !isSnapGifUrl(g.url) || gifTextBlocked(`${g.title ?? ""} ${g.id ?? ""}`)) return false;
    if (seen.has(g.url)) return false;
    seen.add(g.url);
    return true;
  });
}
