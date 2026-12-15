// Where a live stream comes from. No imports, so tests can load it directly.
// Keep in step with live_streams_source_check in the database.

export type LiveProvider = "youtube" | "twitch" | "kick" | "hls" | "screen";
export type LiveSource = { provider: LiveProvider; youtube_id: string; external_ref: string | null };

export const LIVE_PROVIDERS: { key: LiveProvider; label: string; hint: string }[] = [
  { key: "youtube", label: "OBS via YouTube", hint: "Free. Stream from OBS to YouTube Live, then paste the stream's link." },
  { key: "twitch", label: "Twitch", hint: "Paste your Twitch channel link. Your Twitch stream plays on your sloptube live page." },
  { key: "kick", label: "Kick", hint: "Paste your Kick channel link. Your Kick stream plays on your sloptube live page." },
  { key: "hls", label: "Own stream link", hint: "For your own RTMP server (Owncast, MediaMTX, nginx-rtmp): paste its https .m3u8 playback link." },
  { key: "screen", label: "Share screen", hint: "Broadcast a browser tab, a window or a game straight from this browser. No extra apps." },
];

const YT = /(?:youtube\.com\/(?:live\/|watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;
const NAME = /^[A-Za-z0-9_]{2,40}$/;

function channelFrom(link: string, host: RegExp): string | null {
  const raw = link.trim();
  if (NAME.test(raw)) return raw.toLowerCase();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (!host.test(url.hostname.toLowerCase())) return null;
  const name = url.pathname.split("/").filter(Boolean)[0] ?? "";
  return NAME.test(name) ? name.toLowerCase() : null;
}

/** What to save for a link someone pasted, or null when it doesn't fit the chosen source. */
export function parseLiveSource(provider: LiveProvider, link: string): LiveSource | null {
  const raw = link.trim();
  switch (provider) {
    case "youtube": {
      const id = YT.exec(raw)?.[1] ?? (/^[A-Za-z0-9_-]{11}$/.test(raw) ? raw : null);
      return id ? { provider, youtube_id: id, external_ref: null } : null;
    }
    case "twitch": {
      const name = channelFrom(raw, /^(www\.|m\.)?twitch\.tv$/);
      return name ? { provider, youtube_id: "", external_ref: name } : null;
    }
    case "kick": {
      const name = channelFrom(raw, /^(www\.)?kick\.com$/);
      return name ? { provider, youtube_id: "", external_ref: name } : null;
    }
    case "hls":
      return raw.length <= 500 && /^https:\/\/[^\s"<>]+\.m3u8(\?[^\s"<>]*)?$/.test(raw) ? { provider, youtube_id: "", external_ref: raw } : null;
    case "screen":
      return { provider, youtube_id: "", external_ref: null };
  }
}

export function liveSourceProblem(provider: LiveProvider): string {
  switch (provider) {
    case "youtube":
      return "Paste the link to your YouTube live stream (like https://youtube.com/live/...).";
    case "twitch":
      return "Paste your Twitch channel link (like https://twitch.tv/yourname).";
    case "kick":
      return "Paste your Kick channel link (like https://kick.com/yourname).";
    case "hls":
      return "Paste an https link that ends in .m3u8.";
    case "screen":
      return "Screen sharing couldn't start.";
  }
}

/** The player address for sources that play in a frame; null for own stream links and screen shares. */
export function liveEmbedUrl(s: { provider: string; youtube_id: string; external_ref: string | null }, host: string): string | null {
  if (s.provider === "youtube") return `https://www.youtube-nocookie.com/embed/${s.youtube_id}?autoplay=1&rel=0`;
  if (s.provider === "twitch" && s.external_ref) return `https://player.twitch.tv/?channel=${encodeURIComponent(s.external_ref)}&parent=${encodeURIComponent(host)}&autoplay=true`;
  if (s.provider === "kick" && s.external_ref) return `https://player.kick.com/${encodeURIComponent(s.external_ref)}?autoplay=true`;
  return null;
}

/** A picture for the stream's card, when its source offers one. */
export function liveThumbUrl(s: { provider: string; youtube_id: string; external_ref: string | null }): string | null {
  if (s.provider === "youtube") return `https://i.ytimg.com/vi/${s.youtube_id}/hqdefault.jpg`;
  if (s.provider === "twitch" && s.external_ref) return `https://static-cdn.jtvnw.net/previews-ttv/live_user_${s.external_ref}-640x360.jpg`;
  return null;
}

/** Live chat: trimmed text ready to send, or what is wrong with it. */
export const LIVE_CHAT_MAX = 300;
export function liveChatProblem(body: string): string | null {
  const t = body.trim();
  if (!t) return "Write a message first.";
  if (t.length > LIVE_CHAT_MAX) return `Chat messages can be at most ${LIVE_CHAT_MAX} characters.`;
  return null;
}
export function liveChatErrorText(message: string): string {
  if (message.includes("live_chat_rate_limited")) return "You're chatting too fast. Wait a few seconds.";
  if (message.includes("row-level security")) return "You can't chat here right now (the stream ended, or you're timed out).";
  return "The message didn't send. Try again.";
}
