import { planCompression, type CompressPlan } from "../upload/compressPlan";

/** Limit the number of pixels and frames encoded for chat while honoring the size budget. */
export function planChatCompression(
  source: { width: number; height: number; fps: number | null; durationS: number },
  limitBytes: number,
): CompressPlan {
  const base = planCompression({ ...source, fps: Math.min(source.fps || 24, 24) }, limitBytes);
  const scale = Math.min(
    1,
    960 / Math.max(base.width, base.height),
    540 / Math.min(base.width, base.height),
  );
  const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);
  const width = even(base.width * scale);
  const height = even(base.height * scale);
  const frameRate = Math.min(24, base.frameRate);
  const audioBitrate = Math.min(96_000, base.audioBitrate);
  const videoBitrate = Math.min(base.videoBitrate, Math.round(width * height * frameRate * 0.09));
  const estimatedBytes = Math.round(
    ((videoBitrate + audioBitrate) * Math.max(1, source.durationS)) / 8,
  );
  return { width, height, frameRate, audioBitrate, videoBitrate, estimatedBytes, fits: base.fits };
}
