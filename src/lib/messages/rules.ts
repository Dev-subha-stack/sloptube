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
  return "That didn't work. Try again.";
}
