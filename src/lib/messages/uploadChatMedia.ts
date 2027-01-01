import { supabase } from "@/integrations/supabase/client";
import { compressChatMedia } from "./compressMedia";
import { CHAT_COMPRESS_THRESHOLD_BYTES, dmMedia } from "./rules";

type Bucket = "dm-media" | "group-media";
export type ChatMediaAttachment = { media_path: string; media_type: "image" | "video" };
let lastTimestamp = 0;

/** Upload a captured attachment independently of the currently open chat. */
export async function uploadChatMedia(
  file: File | null,
  bucket: Bucket,
  prefix: string,
  report: (status: string) => void,
): Promise<ChatMediaAttachment | undefined> {
  if (!file) return undefined;
  const compressing = file.size > CHAT_COMPRESS_THRESHOLD_BYTES;
  report(compressing ? "Making the attachment smaller..." : "Preparing attachment...");
  const prepared = await compressChatMedia(
    file,
    compressing
      ? (fraction) => report(`Making the attachment smaller... ${Math.round(fraction * 100)}%`)
      : undefined,
  );
  const kind = dmMedia(prepared);
  if (!kind.ok) throw new Error(kind.error);
  report("Uploading attachment...");
  lastTimestamp = Math.max(Date.now(), lastTimestamp + 1);
  const path = `${prefix}/${lastTimestamp}.${kind.ext}`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, prepared, { contentType: prepared.type });
  if (error) throw new Error("The attachment could not be uploaded. Try again.");
  return { media_path: path, media_type: kind.kind };
}

export function removeChatMedia(bucket: Bucket, media?: ChatMediaAttachment) {
  if (media) void supabase.storage.from(bucket).remove([media.media_path]);
}
