"use client";

import { create } from "zustand";
import { probeVideoFile } from "@/lib/shorts/probe";
import { CompressCancelled, compressVideo, grabFrames, posterAndMeta } from "@/lib/upload/compress";
import { supabase } from "@/integrations/supabase/client";
import { shortProblem } from "@/lib/shorts/rules";
import { useSession } from "@/lib/store/session";
import { saveCustomThumbnail } from "@/lib/studio/customThumbnail";
import { studioErrorMessage } from "@/lib/studio/rules";
import { SpeedMeter, UploadCancelled, uploadParts, xhrPutPart, type SignedPart } from "@/lib/upload/parts";
import {
  detailsProblem,
  fileProblem,
  MAX_UPLOAD_BYTES,
  SLOP_PLUS_UPLOAD_BYTES,
  titleFromFileName,
  uploadErrorText,
  videoTypeFor,
  type Details,
} from "@/lib/upload/rules";

export type UploadPhase = "idle" | "selected" | "compressing" | "checking" | "signing" | "uploading" | "finishing" | "done" | "failed";

/** What the built-in compressor did to the picked file. */
export type CompressInfo = { fraction: number; originalBytes: number; finalBytes: number | null; compressed: boolean | null; note: string | null };

/**
 * The "Upload as a Snip" box (feature 11). The file's shape is read in the
 * browser when it is picked; the box can only be ticked when the file is
 * vertical and 60 seconds or less, else `problem` says why. Ticked by itself
 * when the file qualifies. Saved after the upload, with the shorts flag on.
 */
export type ShortBox = { state: "checking" | "ready"; problem: string | null; on: boolean };

/**
 * The creator's own thumbnail, made in the thumbnail editor. Picked while the
 * video uploads, it is saved as soon as the video is ready.
 * "later": the video is still processing, so it can be set in Studio afterwards.
 */
export type CustomThumb = { blob: Blob; url: string; state: "waiting" | "saving" | "saved" | "failed" | "later"; error: string | null };

type SignResponse = { videoId: string; uploadId: string; parts: SignedPart[]; partSize?: number };

type UploadState = {
  phase: UploadPhase;
  fileName: string;
  selectedFile: File | null;
  allowCompression: boolean;
  total: number;
  sent: number;
  speed: number;
  details: Details;
  videoId: string | null;
  watchUrl: string | null;
  /** The video plays already (built-in storage publishes straight away). */
  ready?: boolean;
  error: string | null;
  /** A short line under the drop zone, like "Upload cancelled". */
  notice: string | null;
  short: ShortBox;
  compress: CompressInfo;
  thumb: CustomThumb | null;
  setThumb: (blob: Blob, url: string) => void;
  clearThumb: () => void;
  pick: (file: File) => void;
  start: () => void;
  setAllowCompression: (allowed: boolean) => void;
  setDetails: (patch: Partial<Details>) => void;
  setShortOn: (on: boolean) => void;
  cancel: () => Promise<void>;
  reset: () => void;
};

// The visibility here is what the Publish button applies; the upload itself is always saved as a private draft.
const emptyDetails: Details = { title: "", description: "", visibility: "public" };
const checkingShort: ShortBox = { state: "checking", problem: null, on: false };
const emptyCompress: CompressInfo = { fraction: 0, originalBytes: 0, finalBytes: null, compressed: null, note: null };

// The running upload lives outside the store: it is not something to render.
let running: { controller: AbortController; videoId: string | null; uploadId: string | null } | null = null;
// Counts picks, so a slow file probe never lands on the next file's box.
let picks = 0;

async function postJson<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string; message?: string };
  if (!res.ok) throw new Error(json.message || uploadErrorText(json.error));
  return json;
}

export const useUpload = create<UploadState>((set, get) => ({
  phase: "idle",
  fileName: "",
  selectedFile: null,
  allowCompression: false,
  total: 0,
  sent: 0,
  speed: 0,
  details: emptyDetails,
  videoId: null,
  watchUrl: null,
  error: null,
  notice: null,
  short: checkingShort,
  compress: emptyCompress,
  thumb: null,

  setThumb(blob, url) {
    const old = get().thumb;
    if (old) URL.revokeObjectURL(old.url);
    set({ thumb: { blob, url, state: "waiting", error: null } });
    void applyThumb();
  },

  clearThumb() {
    const old = get().thumb;
    if (old) URL.revokeObjectURL(old.url);
    set({ thumb: null });
  },

  pick(file) {
    if (running) return;
    // Check the file locally. The account's size limit is checked when Upload is pressed.
    const problem = fileProblem({ name: file.name, type: file.type, size: Math.min(file.size, 1) });
    if (problem) {
      set({ notice: problem });
      return;
    }
    get().clearThumb();
    const details = { ...emptyDetails, title: titleFromFileName(file.name) };
    set({
      phase: "selected",
      selectedFile: file,
      allowCompression: false,
      compress: { ...emptyCompress, originalBytes: file.size },
      fileName: file.name,
      total: file.size,
      sent: 0,
      speed: 0,
      details,
      videoId: null,
      watchUrl: null,
      ready: false,
      error: null,
      notice: null,
      short: checkingShort,
    });

    const seq = ++picks;
    void probeVideoFile(file).then((shape) => {
      if (seq !== picks) return;
      const problem = shortProblem(shape);
      set({ short: { state: "ready", problem, on: problem === null } });
    });
  },

  setAllowCompression(allowed) {
    if (get().phase === "selected") set({ allowCompression: allowed, notice: null });
  },

  start() {
    const { selectedFile: file, details, allowCompression, phase } = get();
    if (!file || phase !== "selected" || running) return;
    const problem = detailsProblem(details);
    if (problem) {
      set({ notice: problem });
      return;
    }
    const controller = new AbortController();
    running = { controller, videoId: null, uploadId: null };
    set({ phase: "checking", notice: null, error: null });

    void (async () => {
      const job = running!;
      try {
        // Check the account limit before sending any video data.
        let lastPaint = 0;
        // Slop+ members get 200 MB; the database checks again when the upload starts.
        const cap = await supabase
          .rpc("slop_plus_status")
          .then(({ data }) => (data ?? [])[0]?.active ? SLOP_PLUS_UPLOAD_BYTES : MAX_UPLOAD_BYTES, () => MAX_UPLOAD_BYTES);
        const capText = `${Math.round(cap / (1024 * 1024))} MB`;
        if (controller.signal.aborted) return;
        if (file.size > cap && !allowCompression) {
          running = null;
          set({ phase: "selected", notice: `This file exceeds your ${capText} limit. Choose a smaller file or enable compression.` });
          return;
        }
        let result: Awaited<ReturnType<typeof compressVideo>> = {
          file, compressed: false, originalBytes: file.size, reason: "not_smaller",
        };
        if (allowCompression) {
          set({ phase: "compressing" });
          result = await compressVideo(file, {
            limitBytes: cap,
            signal: controller.signal,
            onProgress: (fraction) => {
              const now = Date.now();
              if (now - lastPaint > 150 || fraction >= 1) {
                lastPaint = now;
                set({ compress: { ...get().compress, fraction } });
              }
            },
          });
        }
        const upload = result.file;
        set({
          total: upload.size,
          compress: {
            fraction: 1,
            originalBytes: file.size,
            finalBytes: upload.size,
            compressed: result.compressed,
            note: upload === file && file.size <= cap ? "Uploading the original file without compression." : result.compressed
              ? null
              : result.reason === "not_smaller"
                ? "Your file was already smaller than the compressed version, so it is uploaded as it is."
                : result.reason === "too_long"
                  ? `This video is too long to fit ${capText}, even compressed. Try a shorter clip.`
                  : `This browser couldn't compress the video to fit ${capText}. Choose a smaller file.`,
          },
        });
        const sizeProblem = fileProblem(upload, cap);
        if (sizeProblem && !result.compressed && result.reason === "unsupported" && upload.size > cap) {
          throw new Error(`This browser can't compress video. Choose a file under ${capText} or try another browser.`);
        }
        if (sizeProblem) throw new Error(sizeProblem);
        const mime = videoTypeFor(upload)!;

        // 2. The content check, on a few stills from the video.
        set({ phase: "checking" });
        const [frames, poster] = await Promise.all([grabFrames(upload), posterAndMeta(upload)]);

        set({ phase: "signing" });
        const signed = await postJson<SignResponse>(
          "/api/upload/sign",
          { title: details.title, bytes: upload.size, mime },
          controller.signal,
        );
        job.videoId = signed.videoId;
        job.uploadId = signed.uploadId;

        if (frames.length > 0) {
          const verdict = await postJson<{ blocked: boolean }>(
            "/api/moderation/scan",
            { videoId: signed.videoId, frames },
            controller.signal,
          ).catch(() => ({ blocked: false }));
          if (verdict.blocked) {
            void postJson("/api/upload/abort", { videoId: signed.videoId, uploadId: signed.uploadId }).catch(() => undefined);
            running = null;
            set({
              phase: "failed",
              error: "This video breaks the Community Guidelines (sexual content). It was removed and your account is banned.",
            });
            setTimeout(() => {
              void supabase.auth.signOut({ scope: "local" }).then(() => window.location.assign("/login?banned=1"));
            }, 4000);
            return;
          }
        }
        set({ phase: "uploading", videoId: signed.videoId });

        const meter = new SpeedMeter();
        lastPaint = 0;
        const parts = await uploadParts({
          file: upload,
          parts: signed.parts,
          putPart: xhrPutPart,
          signal: controller.signal,
          partSize: signed.partSize,
          onProgress: (sent) => {
            const speed = meter.add(sent);
            const now = Date.now();
            // Paint at most five times a second.
            if (now - lastPaint > 200 || sent === upload.size) {
              lastPaint = now;
              set({ sent, speed });
            }
          },
        });

        set({ phase: "finishing", sent: upload.size });
        const d = get().details;
        const finalDetails = detailsProblem(d) ? { ...d, title: d.title.trim() || details.title } : d;
        const done = await postJson<{ watchUrl: string; status?: string }>(
          "/api/upload/complete",
          {
            videoId: signed.videoId,
            uploadId: signed.uploadId,
            parts,
            ...finalDetails,
            // Saved as a draft: nothing goes live until the creator presses Publish.
            visibility: "private",
            thumbnail: poster.thumbnail,
            durationS: poster.durationS,
            width: poster.width,
            height: poster.height,
          },
          controller.signal,
        );
        running = null;
        set({ phase: "done", selectedFile: null, watchUrl: done.watchUrl, details: finalDetails, ready: done.status === "ready" });
        void applyThumb();
        // The "Upload as a Snip" box. Only a file that qualifies has a say;
        // the rest is decided by shape after processing either way.
        const box = get().short;
        if (useSession.getState().flags.shorts && box.state === "ready" && box.problem === null) {
          void postJson("/api/shorts/choice", { videoId: signed.videoId, on: box.on }).catch(() => undefined);
        }
      } catch (err) {
        if (err instanceof UploadCancelled || err instanceof CompressCancelled || controller.signal.aborted) return;
        running = null;
        // Throw the parts away so they do not sit in the bucket.
        if (job.videoId && job.uploadId) {
          void postJson("/api/upload/abort", { videoId: job.videoId, uploadId: job.uploadId }).catch(() => undefined);
        }
        set({ phase: "failed", error: (err as Error).message || uploadErrorText(null) });
      }
    })();
  },

  setDetails(patch) {
    set({ details: { ...get().details, ...patch } });
  },

  setShortOn(on) {
    const { short: box, phase, videoId } = get();
    if (box.state !== "ready" || box.problem !== null) return;
    set({ short: { ...box, on } });
    // Changed after the upload finished: save it now.
    if (phase === "done" && videoId && useSession.getState().flags.shorts) {
      void postJson("/api/shorts/choice", { videoId, on }).catch(() => undefined);
    }
  },

  async cancel() {
    const job = running;
    running = null;
    if (!job) return;
    picks++;
    job.controller.abort();
    get().clearThumb();
    set({ ...initialView(), notice: "Upload cancelled." });
    if (job.videoId && job.uploadId) {
      await postJson("/api/upload/abort", { videoId: job.videoId, uploadId: job.uploadId }).catch(() => undefined);
    }
  },

  reset() {
    if (running) return;
    picks++;
    get().clearThumb();
    set(initialView());
  },
}));

/** Saves the waiting custom thumbnail once the video is uploaded and ready. */
async function applyThumb() {
  const { thumb, phase, ready, videoId } = useUpload.getState();
  if (!thumb || thumb.state !== "waiting" || phase !== "done" || !videoId) return;
  if (!ready) {
    useUpload.setState({ thumb: { ...thumb, state: "later" } });
    return;
  }
  useUpload.setState({ thumb: { ...thumb, state: "saving" } });
  const file = new File([thumb.blob], "thumbnail.jpg", { type: thumb.blob.type || "image/jpeg" });
  try {
    await saveCustomThumbnail(videoId, file);
    if (useUpload.getState().thumb?.blob === thumb.blob) useUpload.setState({ thumb: { ...thumb, state: "saved" } });
  } catch (err) {
    if (useUpload.getState().thumb?.blob === thumb.blob)
      useUpload.setState({ thumb: { ...thumb, state: "failed", error: studioErrorMessage(err instanceof Error ? err.message : "failed") } });
  }
}

function initialView() {
  return {
    phase: "idle" as const,
    fileName: "",
    selectedFile: null,
    allowCompression: false,
    total: 0,
    sent: 0,
    speed: 0,
    details: emptyDetails,
    videoId: null,
    watchUrl: null,
    error: null,
    notice: null,
    short: checkingShort,
    compress: emptyCompress,
    thumb: null,
  };
}
