"use client";

// The built-in compressor. Every picked video is re-encoded in the browser
// (WebCodecs, through mediabunny) to H.264/AAC MP4 at the settings from
// compressPlan.ts before anything is uploaded. There is no switch to turn it
// off. The only time the original goes up is when this browser cannot
// encode video at all, or the result would be bigger than the original.

import { PLATFORM_LIMIT_BYTES, planCompression, type CompressPlan } from "./compressPlan";
import { planChatCompression } from "../messages/chatCompressionPlan";

export type CompressResult = {
  file: File;
  /** false when the original was kept (see reason). */
  compressed: boolean;
  originalBytes: number;
  reason?: "unsupported" | "not_smaller" | "failed" | "too_long";
  plan?: CompressPlan;
};

export class CompressCancelled extends Error {
  constructor() {
    super("cancelled");
  }
}

function outputName(name: string): string {
  const base = name.replace(/\.[^./\\]{1,8}$/, "") || "video";
  return `${base}.mp4`;
}

/**
 * Compresses `file` to fit the platform limit. When the encoder overshoots
 * (busy scenes), it makes up to four measured follow-up attempts with a lower target.
 */
export async function compressVideo(
  file: File,
  opts: { signal?: AbortSignal; onProgress?: (fraction: number) => void; limitBytes?: number; profile?: "chat" } = {},
): Promise<CompressResult> {
  const cap = opts.limitBytes ?? PLATFORM_LIMIT_BYTES;
  let limit = cap;
  let last: CompressResult | null = null;
  const maxAttempts = opts.profile === "chat" ? 2 : 5;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const result = await compressOnce(file, limit, {
      signal: opts.signal,
      profile: opts.profile,
      // Keep progress moving forward when a difficult video needs another encode.
      onProgress: (fraction) => opts.onProgress?.(opts.profile === "chat"
        ? attempt === 0 ? fraction * 0.9 : 0.9 + fraction * 0.1
        : (attempt + fraction) / maxAttempts),
    });
    last = result;
    if (!result.compressed || result.file.size <= cap) return result;
    // Use a measured correction with a small safety margin rather than
    // immediately dropping the bitrate too aggressively.
    limit = Math.max(1, Math.floor(limit * (cap / result.file.size) * 0.92));
  }
  return last!;
}

async function compressOnce(
  file: File,
  limitBytes: number,
  opts: { signal?: AbortSignal; onProgress?: (fraction: number) => void; profile?: "chat" } = {},
): Promise<CompressResult> {
  const keep = (reason: CompressResult["reason"]): CompressResult => ({ file, compressed: false, originalBytes: file.size, reason });
  if (typeof window === "undefined" || typeof (window as { VideoEncoder?: unknown }).VideoEncoder === "undefined") {
    return keep("unsupported");
  }

  const mb = await import("mediabunny");
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const videoTrack = await input.getPrimaryVideoTrack();
    if (!videoTrack) return keep("failed");
    const audioTrack = await input.getPrimaryAudioTrack();
    const durationS = opts.profile === "chat"
      ? (await input.getDurationFromMetadata()) ?? (await input.computeDuration())
      : await input.computeDuration();
    let fps: number | null = null;
    if (opts.profile !== "chat") {
      try {
        const stats = await videoTrack.computePacketStats(120);
        fps = stats.averagePacketRate || null;
      } catch {
        fps = null;
      }
    }
    const planner = opts.profile === "chat" ? planChatCompression : planCompression;
    const plan = planner({
      width: videoTrack.displayWidth,
      height: videoTrack.displayHeight,
      fps,
      durationS,
    }, limitBytes);
    if (!plan.fits) return { ...keep("too_long"), plan };

    const codec = await mb.getFirstEncodableVideoCodec(["avc", "hevc", "vp9", "av1"], {
      width: plan.width,
      height: plan.height,
      bitrate: plan.videoBitrate,
    });
    if (!codec) return keep("unsupported");
    // Chat can copy an existing AAC track into MP4 without running an audio encoder.
    const copyChatAudio = opts.profile === "chat" && audioTrack && (await audioTrack.getCodec()) === "aac";
    const audioCodec = audioTrack && !copyChatAudio
      ? await mb.getFirstEncodableAudioCodec(["aac", "opus"], {
          numberOfChannels: Math.min(2, audioTrack.numberOfChannels || 2),
          sampleRate: 48000,
          bitrate: plan.audioBitrate,
        })
      : null;

    const target = new mb.BufferTarget();
    const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target });
    const conversion = await mb.Conversion.init({
      input,
      output,
      tracks: "primary",
      video: {
        width: plan.width,
        height: plan.height,
        fit: "contain",
        frameRate: plan.frameRate,
        codec,
        bitrate: plan.videoBitrate,
        keyFrameInterval: opts.profile === "chat" ? 4 : 2,
        hardwareAcceleration: "no-preference",
        forceTranscode: true,
      },
      audio: copyChatAudio ? {} : audioCodec
        ? { codec: audioCodec, bitrate: plan.audioBitrate, numberOfChannels: Math.min(2, audioTrack!.numberOfChannels || 2), sampleRate: 48000, forceTranscode: opts.profile !== "chat" }
        : { discard: true },
    });
    if (!conversion.isValid || (opts.profile === "chat" && audioTrack && !conversion.utilizedTracks.includes(audioTrack))) {
      return keep("unsupported");
    }

    const onAbort = () => void conversion.cancel();
    opts.signal?.addEventListener("abort", onAbort, { once: true });
    conversion.onProgress = (p) => opts.onProgress?.(Math.max(0, Math.min(1, p)));
    try {
      await conversion.execute();
    } finally {
      opts.signal?.removeEventListener("abort", onAbort);
    }
    if (opts.signal?.aborted) throw new CompressCancelled();

    const buffer = target.buffer;
    if (!buffer || buffer.byteLength === 0) return keep("failed");
    if (buffer.byteLength >= file.size && file.size <= limitBytes && !(opts.profile === "chat" && file.type === "video/quicktime")) return { ...keep("not_smaller"), plan };
    const out = new File([buffer], outputName(file.name), { type: "video/mp4" });
    return { file: out, compressed: true, originalBytes: file.size, plan };
  } catch (err) {
    if (opts.signal?.aborted) throw new CompressCancelled();
    console.warn("compressor failed, keeping the original", err);
    return keep("failed");
  } finally {
    input.dispose?.();
  }
}

/**
 * A few small JPEG stills from across the video, for the content filter.
 * Read with a hidden <video>, nothing uploaded for it. Empty when the browser
 * cannot play the file.
 */
export async function grabFrames(file: File, count = 4, maxSide = 384): Promise<string[]> {
  if (typeof document === "undefined") return [];
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  const wait = (ev: string, ms = 8000) =>
    new Promise<boolean>((resolve) => {
      const t = setTimeout(() => resolve(false), ms);
      video.addEventListener(ev, () => { clearTimeout(t); resolve(true); }, { once: true });
      video.addEventListener("error", () => { clearTimeout(t); resolve(false); }, { once: true });
    });
  try {
    if (!(await wait("loadeddata"))) return [];
    const d = Number.isFinite(video.duration) ? video.duration : 0;
    if (!video.videoWidth || d <= 0) return [];
    const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return [];
    const frames: string[] = [];
    for (let i = 0; i < count; i++) {
      video.currentTime = Math.min(d - 0.05, (d * (i + 0.5)) / count);
      if (!(await wait("seeked"))) continue;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push(canvas.toDataURL("image/jpeg", 0.7));
    }
    return frames;
  } catch {
    return [];
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

/** The poster frame (a JPEG about 1280 px wide) plus the length and size, read in the browser. */
export async function posterAndMeta(file: File): Promise<{ thumbnail: string | null; durationS: number; width: number; height: number }> {
  const empty = { thumbnail: null, durationS: 0, width: 0, height: 0 };
  if (typeof document === "undefined") return empty;
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  const wait = (ev: string, ms = 10000) =>
    new Promise<boolean>((resolve) => {
      const t = setTimeout(() => resolve(false), ms);
      video.addEventListener(ev, () => { clearTimeout(t); resolve(true); }, { once: true });
      video.addEventListener("error", () => { clearTimeout(t); resolve(false); }, { once: true });
    });
  try {
    if (!(await wait("loadeddata"))) return empty;
    const d = Number.isFinite(video.duration) ? video.duration : 0;
    const meta = { durationS: d, width: video.videoWidth, height: video.videoHeight };
    if (!video.videoWidth) return { ...empty, ...meta };
    video.currentTime = Math.min(Math.max(0, d - 0.05), Math.max(1, d * 0.25));
    await wait("seeked");
    const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return { ...empty, ...meta };
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return { thumbnail: canvas.toDataURL("image/jpeg", 0.82), ...meta };
  } catch {
    return empty;
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}
