"use client";

// Attachments up to 50 MB go straight to upload. Larger pictures and videos
// use the fast chat preset. GIFs stay animated and are never re-encoded.

import { CHAT_COMPRESS_THRESHOLD_BYTES, DM_MEDIA_MAX_BYTES, chatImagePlan } from "./rules";

async function compressImage(file: File): Promise<File> {
  let bitmap: ImageBitmap | undefined;
  try {
    bitmap = await createImageBitmap(file);
    const plan = chatImagePlan(bitmap.width, bitmap.height, 1600);
    const canvas = document.createElement("canvas");
    canvas.width = plan.width;
    canvas.height = plan.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, plan.width, plan.height);
    bitmap.close();
    bitmap = undefined;
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.75));
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
  } catch {
    return file;
  } finally {
    bitmap?.close();
  }
}

/** The smaller file to send in place of `file` (or `file` itself when it can't be made smaller). */
export async function compressChatMedia(
  file: File,
  onProgress?: (fraction: number) => void,
): Promise<File> {
  if (file.size <= CHAT_COMPRESS_THRESHOLD_BYTES) {
    if (file.type === "video/quicktime") {
      try {
        const { remuxChatVideo } = await import("./remuxChatVideo");
        return await remuxChatVideo(file);
      } catch {
        return file;
      }
    }
    return file;
  }
  // Canvas conversion would flatten animated GIFs.
  if (file.type === "image/gif") return file;
  if (file.type.startsWith("image/")) return compressImage(file);
  if (file.type.startsWith("video/")) {
    try {
      const { compressVideo } = await import("@/lib/upload/compress");
      const out = await compressVideo(file, {
        limitBytes: DM_MEDIA_MAX_BYTES,
        profile: "chat",
        ...(onProgress ? { onProgress } : {}),
      });
      return out.file;
    } catch {
      return file;
    }
  }
  return file;
}
