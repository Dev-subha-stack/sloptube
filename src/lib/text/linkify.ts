// Splits plain text into text and safe links. No imports, so tests can load it.

export type TextPart = { kind: "text"; text: string } | { kind: "link"; text: string; href: string };

const URL_RE = /\b((?:https?:\/\/|www\.)[^\s<>"']+)/gi;
const TRAILING = /[.,!?;:)\]}'"]+$/;

/** http(s) and www. addresses become links; anything else (javascript:, data:) stays text. */
export function linkify(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    const start = m.index ?? 0;
    let raw = m[1];
    const trail = raw.match(TRAILING)?.[0] ?? "";
    // Keep a closing bracket when the link has its own opening one, like Wikipedia links.
    if (trail && !(trail.startsWith(")") && raw.includes("("))) raw = raw.slice(0, raw.length - trail.length);
    const href = raw.toLowerCase().startsWith("www.") ? `https://${raw}` : raw;
    let ok = false;
    try {
      const u = new URL(href);
      ok = u.protocol === "https:" || u.protocol === "http:";
    } catch {
      ok = false;
    }
    if (!ok) continue;
    if (start > last) parts.push({ kind: "text", text: text.slice(last, start) });
    parts.push({ kind: "link", text: raw, href });
    last = start + raw.length;
  }
  if (last < text.length) parts.push({ kind: "text", text: text.slice(last) });
  return parts;
}

export type RichPart = TextPart | { kind: "tag"; text: string; tag: string } | { kind: "gif"; src: string } | { kind: "mention"; text: string; name: string };

const GIF_PATH = /^\/api\/public\/images\/gifs\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/\d{1,16}\.gif$/;

const SNAP_GIF = /^https:\/\/media\.gifsnap\.com\/(?:gifs|stickers)\/[A-Za-z0-9_-]{1,120}\.(?:gif|webp)$/;

/** The picture address for a GIF link, or null: a Gifsnap GIF as is, or the site's own path for an older uploaded GIF. */
export function gifPath(href: string): string | null {
  if (SNAP_GIF.test(href)) return href;
  try {
    const path = new URL(href).pathname;
    return GIF_PATH.test(path) ? path : null;
  } catch {
    return null;
  }
}

const TAG_RE = /(^|[^\p{L}\p{N}_&/])#([\p{L}\p{N}_]{2,50})/gu;

/** A hashtag the way it is stored and looked up: lower case, no #. Null for bad ones (only digits, too short). */
export function cleanHashtag(raw: string): string | null {
  const t = raw.trim().replace(/^#/, "").toLowerCase();
  return /^[\p{L}\p{N}_]{2,50}$/u.test(t) && !/^\d+$/.test(t) ? t : null;
}

const MENTION_RE = /(^|[^A-Za-z0-9_@/.])@([A-Za-z0-9_]{3,30})/g;

/** Splits @username pings out of plain text. */
function withMentions(text: string): RichPart[] {
  const out: RichPart[] = [];
  let last = 0;
  for (const m of text.matchAll(MENTION_RE)) {
    const start = (m.index ?? 0) + (m[1]?.length ?? 0);
    if (start > last) out.push({ kind: "text", text: text.slice(last, start) });
    out.push({ kind: "mention", text: `@${m[2]}`, name: (m[2] ?? "").toLowerCase() });
    last = start + 1 + (m[2]?.length ?? 0);
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  return out;
}

/** linkify() plus #hashtags, @username pings, and GIFs (shown as pictures). */
export function richParts(text: string): RichPart[] {
  return richPartsNoMentions(text).flatMap((p) => (p.kind === "text" ? withMentions(p.text) : [p]));
}

function richPartsNoMentions(text: string): RichPart[] {
  const out: RichPart[] = [];
  for (const p of linkify(text)) {
    if (p.kind === "link") {
      const gif = gifPath(p.href);
      out.push(gif ? { kind: "gif", src: gif } : p);
      continue;
    }
    let last = 0;
    for (const m of p.text.matchAll(TAG_RE)) {
      const tag = cleanHashtag(m[2] ?? "");
      if (!tag) continue;
      const start = (m.index ?? 0) + (m[1]?.length ?? 0);
      if (start > last) out.push({ kind: "text", text: p.text.slice(last, start) });
      out.push({ kind: "tag", text: `#${m[2]}`, tag });
      last = start + 1 + (m[2]?.length ?? 0);
    }
    if (last < p.text.length) out.push({ kind: "text", text: p.text.slice(last) });
  }
  return out;
}

const TRUSTED_HOSTS = ["sloptube.lovable.app", "youtube.com", "youtu.be", "youtube-nocookie.com"];

/** Links that open without the "you're leaving" screen: this site and YouTube. Everything else on the web asks first. */
export function isTrustedLink(href: string, currentHost: string): boolean {
  let u: URL;
  try {
    u = new URL(href, `https://${currentHost}`);
  } catch {
    return true;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return true;
  const host = u.hostname.toLowerCase();
  if (host === currentHost.toLowerCase().split(":")[0]) return true;
  return TRUSTED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}

/** The 11-character video id from a YouTube link (watch, live, youtu.be, embed), or null. */
export function youtubeId(input: string): string | null {
  const t = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(t)) return t;
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/^(www|m)\./, "");
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const m = /^\/(?:live|embed|shorts|v)\/([^/?]+)/.exec(u.pathname);
    id = m?.[1] ?? u.searchParams.get("v");
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}
