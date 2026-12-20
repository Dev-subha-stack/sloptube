// KLIPY GIF URL validation and response mapping. No imports, so tests can load it.

export type KlipyGif = {
  id: string;
  title: string;
  url: string;
  preview_url: string;
  width: number;
  height: number;
};

type JsonRecord = Record<string, unknown>;

const asRecord = (value: unknown): JsonRecord | null =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;

const KLIPY_MEDIA_HOSTS = new Set([
  "static.klipy.com",
  "static1.klipy.com",
  "static2.klipy.com",
]);

/** Accept only HTTPS media delivered by KLIPY's documented media hosts. */
export function isKlipyGifUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      KLIPY_MEDIA_HOSTS.has(url.hostname.toLowerCase()) &&
      /^\/.+\.(?:gif|webp)$/i.test(url.pathname)
    );
  } catch {
    return false;
  }
}

/** Keep old Gifsnap posts renderable while newly selected GIFs use KLIPY. */
const LEGACY_GIFSNAP_URL =
  /^https:\/\/media\.gifsnap\.com\/(?:gifs|stickers)\/[A-Za-z0-9_-]{1,120}\.(?:gif|webp)$/;

export function isGifProviderUrl(value: string): boolean {
  return isKlipyGifUrl(value) || LEGACY_GIFSNAP_URL.test(value);
}

type KlipyFile = { url: string; width: number; height: number };

/** Read one rendition from KLIPY's file.hd/md/sm/xs response structure. */
function rendition(file: JsonRecord | null, size: string, format: string): KlipyFile | null {
  const dimension = asRecord(file?.[size]);
  const media = asRecord(dimension?.[format]);
  const url = media?.url;
  if (typeof url !== "string" || !isKlipyGifUrl(url)) return null;
  return {
    url,
    width: Number(media?.width) || 0,
    height: Number(media?.height) || 0,
  };
}

/**
 * Map KLIPY's nested response in provider order. No client-side keyword/title
 * filtering is applied; content_filter is set on the API request so KLIPY
 * controls the returned safety level.
 */
export function parseKlipyGifs(payload: unknown): KlipyGif[] {
  const envelope = asRecord(payload);
  if (envelope?.result === false) return [];

  const page = asRecord(envelope?.data);
  const rows = Array.isArray(page?.data) ? page.data : [];
  const mapped: KlipyGif[] = [];

  for (const value of rows) {
    const item = asRecord(value);
    if (!item) continue;

    const file = asRecord(item.file);
    if (!file) continue;

    const primary =
      rendition(file, "hd", "gif") ??
      rendition(file, "hd", "webp") ??
      rendition(file, "md", "gif") ??
      rendition(file, "md", "webp") ??
      rendition(file, "sm", "gif") ??
      rendition(file, "sm", "webp") ??
      rendition(file, "xs", "gif") ??
      rendition(file, "xs", "webp");

    if (!primary) continue;

    const preview =
      rendition(file, "sm", "webp") ??
      rendition(file, "xs", "webp") ??
      rendition(file, "sm", "gif") ??
      rendition(file, "xs", "gif") ??
      primary;

    const slug = typeof item.slug === "string" ? item.slug : "";
    const title = typeof item.title === "string" ? item.title : "";

    mapped.push({
      id: slug || primary.url,
      title,
      url: primary.url,
      preview_url: preview.url,
      width: primary.width,
      height: primary.height,
    });
  }

  return mapped;
}

/** Validate and de-duplicate browser-stored favourites before rendering them. */
export function parseKlipyFavorites(payload: unknown): KlipyGif[] {
  if (!Array.isArray(payload)) return [];

  const favourites: KlipyGif[] = [];
  const seen = new Set<string>();

  for (const value of payload) {
    const item = asRecord(value);
    if (
      !item ||
      typeof item.id !== "string" ||
      !item.id ||
      typeof item.title !== "string" ||
      typeof item.url !== "string" ||
      typeof item.preview_url !== "string" ||
      !isKlipyGifUrl(item.url) ||
      !isKlipyGifUrl(item.preview_url)
    ) {
      continue;
    }

    const id = item.id.slice(0, 200);
    if (seen.has(id)) continue;
    seen.add(id);

    favourites.push({
      id,
      title: item.title.slice(0, 200),
      url: item.url,
      preview_url: item.preview_url,
      width: typeof item.width === "number" && Number.isFinite(item.width) ? Math.max(0, item.width) : 0,
      height: typeof item.height === "number" && Number.isFinite(item.height) ? Math.max(0, item.height) : 0,
    });

    if (favourites.length >= 100) break;
  }

  return favourites;
}
