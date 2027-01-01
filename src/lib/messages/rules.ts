// Direct message rules shared by the browser and the tests. No imports.

export const DM_MAX = 2000;

/** The reactions people can put on a message (one each; the database checks the same list). */
export const DM_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🔥"] as const;

/** Trimmed text ready to send, or an error message. */
export function dmProblem(body: string): string | null {
  const t = body.trim();
  if (!t) return "Write a message first.";
  if (t.length > DM_MAX) return `Messages can be at most ${DM_MAX} characters.`;
  return null;
}

export type ReactionChip = { emoji: string; count: number; mine: boolean };

/** Reactions on one message (user id -> emoji), grouped for display in the fixed order. */
export function reactionChips(reactions: Record<string, string> | null | undefined, me: string | null | undefined): ReactionChip[] {
  const all = Object.entries(reactions ?? {});
  return DM_REACTIONS.flatMap((emoji) => {
    const who = all.filter(([, e]) => e === emoji);
    return who.length ? [{ emoji, count: who.length, mine: who.some(([id]) => id === me) }] : [];
  });
}

/** What clicking an emoji does: picking your current reaction again removes it. */
export function nextReaction(current: string | null | undefined, picked: string): string | null {
  return current === picked ? null : picked;
}

/** The short line shown in a reply quote: deleted, empty or long messages are trimmed down. */
export function replySnippet(body: string | null | undefined, deleted: boolean, max = 120): string {
  if (deleted) return "Message deleted";
  const t = (body ?? "").replace(/\s+/g, " ").trim();
  if (!t) return "Message";
  return t.length > max ? t.slice(0, max - 1).trimEnd() + "…" : t;
}

/** A swipe this far to the right (in pixels) on a phone starts a reply. */
export const REPLY_SWIPE_PX = 56;

export function dmErrorText(message: string): string {
  if (message.includes("dm_rate_limited")) return "You're sending messages too fast. Wait a minute.";
  if (message.includes("row-level security")) return "You can't message this account.";
  if (message.includes("direct_messages_not_self")) return "You can't message yourself.";
  if (message.includes("dm_not_yours")) return "You can only change your own messages.";
  if (message.includes("dm_empty")) return "Write a message first.";
  if (message.includes("dm_too_long")) return `Messages can be at most ${DM_MAX} characters.`;
  if (message.includes("dm_not_found")) return "That message is gone.";
  if (message.includes("dm_bad_reply")) return "You can only reply to messages in this chat.";
  return "The message didn't send. Try again.";
}

/** What someone may do with one group message: only its sender edits it; the sender or a group manager deletes it. */
export function groupMessageActions(m: { mine: boolean; canManage: boolean; deleted: boolean }): { reply: boolean; react: boolean; edit: boolean; remove: boolean } {
  if (m.deleted) return { reply: false, react: false, edit: false, remove: false };
  return { reply: true, react: true, edit: m.mine, remove: m.mine || m.canManage };
}

export function groupErrorText(message: string): string {
  if (message.includes("timed_out")) return "You're timed out and can't send messages right now.";
  if (message.includes("group_not_yours")) return "You can only edit your own messages.";
  if (message.includes("group_empty")) return "Write a message first.";
  if (message.includes("group_too_long")) return `Messages can be at most ${DM_MAX} characters.`;
  if (message.includes("group_bad_reply")) return "You can only reply to messages in this group.";
  if (message.includes("group_not_found")) return "That message is gone.";
  if (message.includes("group_bad_name")) return "Give the group a name of 1 to 60 characters.";
  if (message.includes("group_too_many")) return "You can own up to 25 groups.";
  if (message.includes("group_not_allowed")) return "This account can't use groups.";
  if (message.includes("group_bad_invite")) return "That invite link doesn't work any more.";
  if (message.includes("group_full")) return "That group is full.";
  if (message.includes("group_not_manager")) return "Only the group's owner or admins can do that.";
  if (message.includes("group_not_signed_in")) return "Sign in first.";
  if (message.includes("group_media_slop_plus")) return "Only Slop+ members can send pictures, videos and GIFs in this chat.";
  if (message.includes("group_bad_media")) return "That attachment can't be sent.";
  return "That didn't work. Try again.";
}

export const GIF_MAX_BYTES = 8 * 1024 * 1024;

/** Why this file can't be added as a GIF, or null. */
export function gifProblem(file: { type: string; size: number }): string | null {
  if (file.type !== "image/gif") return "Pick a GIF file.";
  if (file.size > GIF_MAX_BYTES) return "GIFs can be up to 8 MB.";
  return null;
}

export const DM_MEDIA_MAX_BYTES = 50 * 1024 * 1024;
export const CHAT_COMPRESS_THRESHOLD_BYTES = DM_MEDIA_MAX_BYTES;
const DM_MEDIA: Record<string, { kind: "image" | "video"; ext: string }> = {
  "image/png": { kind: "image", ext: "png" },
  "image/jpeg": { kind: "image", ext: "jpg" },
  "image/webp": { kind: "image", ext: "webp" },
  "image/gif": { kind: "image", ext: "gif" },
  "video/mp4": { kind: "video", ext: "mp4" },
  "video/webm": { kind: "video", ext: "webm" },
};

/** What a message attachment is (picture or video), or why it can't be sent. */
export function dmMedia(file: { type: string; size: number }): { ok: true; kind: "image" | "video"; ext: string } | { ok: false; error: string } {
  if (file.type === "video/quicktime") return { ok: false, error: "This MOV could not be converted. Choose an MP4 or WebM file." };
  const m = DM_MEDIA[file.type];
  if (!m) return { ok: false, error: "Attach a picture (PNG, JPG, WebP, GIF) or a video (MP4, WebM)." };
  if (file.size > DM_MEDIA_MAX_BYTES) return { ok: false, error: "Attachments can be up to 50 MB." };
  return { ok: true, ...m };
}

/** The size a chat picture is saved at: the longer side at most 1920, never bigger than the original. */
export function chatImagePlan(width: number, height: number, maxSide = 1920): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Who may send pictures, videos and GIFs in a group: in the Community chat only Slop+ members (and admins); everywhere else every member. */
export function canSendGroupMedia(kind: "user" | "global_all" | "global_slop_plus", who: { slopPlus: boolean; admin: boolean }): boolean {
  return kind !== "global_all" || who.slopPlus || who.admin;
}

/** The @name being typed at the end of the text ("" right after @), or null. */
export function mentionQuery(text: string): string | null {
  const m = /(?:^|[^A-Za-z0-9_@/.])@([A-Za-z0-9_]{0,30})$/.exec(text);
  return m ? (m[1] ?? "").toLowerCase() : null;
}

/** The biggest original that may be picked before compression. */
export const CHAT_PICK_MAX_BYTES = 300 * 1024 * 1024;

/** Why this file can't be picked as a chat attachment, or null. Pictures and videos are made smaller before sending. */
export function chatMediaPick(file: { type: string; size: number }): string | null {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type) && !/^video\/(mp4|webm|quicktime)$/.test(file.type)) return "Attach a picture (PNG, JPG, WebP, GIF) or a video.";
  if (file.type === "image/gif" && file.size > DM_MEDIA_MAX_BYTES) return "GIFs can be up to 50 MB.";
  if (file.size > CHAT_PICK_MAX_BYTES) return "That file is too big to attach.";
  return null;
}

/** A message needs text or an attachment. */
export function dmSendProblem(body: string, hasMedia: boolean): string | null {
  if (hasMedia && !body.trim()) return null;
  return dmProblem(body);
}

export function collabErrorText(message: string): string {
  if (message.includes("collab_no_channel")) return "No channel has that handle.";
  if (message.includes("collab_self")) return "You can't invite your own channel.";
  if (message.includes("collab_limit")) return "A video can have up to 5 collaborators.";
  if (message.includes("collab_already")) return "That channel is already invited.";
  if (message.includes("timed_out")) return "You're timed out and can't invite collaborators right now.";
  if (message.includes("collab_not_found")) return "That invitation is gone.";
  return "That didn't work. Try again.";
}
