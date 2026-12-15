"use client";

import { StyledName } from "@/components/StyledName";
import { useEffect, useState, type FormEvent } from "react";
import { Avatar } from "@/components/Avatar";
import { CheckIcon, CloseIcon, DeleteIcon, EditIcon, ShareIcon, SmileIcon } from "@/components/icons";
import { StaffBadge } from "@/components/admin/RoleBadge";
import { EmojiText, isSingleEmoji, useEmojis } from "@/components/emojis/EmojiContext";
import { ChatMedia } from "@/components/messages/ChatMedia";
import { supabase } from "@/integrations/supabase/client";
import { DM_MAX, DM_REACTIONS, dmProblem, groupErrorText, groupMessageActions, nextReaction, reactionChips } from "@/lib/messages/rules";
import { timeAgo } from "@/lib/watch/format";

export type GroupMsg = {
  id: string;
  body: string;
  created_at: string;
  sender_id: string;
  deleted_at: string | null;
  edited_at: string | null;
  reactions: Record<string, string> | null;
  reply_to: string | null;
  media_path?: string | null;
  media_type?: "image" | "video" | null;
  sender: { username: string; display_name: string; avatar_url: string | null } | null;
};
export type GroupQuote = { id: string; name: string; text: string; found: boolean };

/** One message in a group chat: reply, react, edit and delete sit beside the bubble. */
export function GroupMessage({
  m,
  me,
  canManage,
  color,
  quote,
  highlight,
  active,
  onToggle,
  onReply,
  onJump,
  onChanged,
  onError,
}: {
  m: GroupMsg;
  me: string;
  canManage: boolean;
  color: string;
  quote: GroupQuote | null;
  highlight: boolean;
  active: boolean;
  onToggle: () => void;
  onReply: () => void;
  onJump: (id: string) => void;
  onChanged: () => void;
  onError: (text: string | null) => void;
}) {
  const mine = m.sender_id === me;
  const name = m.sender?.display_name || m.sender?.username || "User";
  const can = groupMessageActions({ mine, canManage, deleted: Boolean(m.deleted_at) });
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(m.body);
  const [picker, setPicker] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const chips = reactionChips(m.reactions, me);
  const myReaction = m.reactions?.[me] ?? null;
  const customEmojis = useEmojis();
  const emojiOnly = !m.media_path && !quote && isSingleEmoji(m.body, customEmojis);

  useEffect(() => {
    if (!active) {
      setPicker(false);
      setConfirmDelete(false);
    }
  }, [active]);

  async function run(call: PromiseLike<{ error: { message: string } | null }>) {
    setBusy(true);
    const { error } = await call;
    setBusy(false);
    if (error) {
      onError(groupErrorText(error.message));
      return false;
    }
    onError(null);
    onChanged();
    return true;
  }

  const react = (emoji: string) => {
    setPicker(false);
    void run(supabase.rpc("group_message_react", { _id: m.id, _emoji: nextReaction(myReaction, emoji) ?? "" }));
  };

  async function saveEdit(e?: FormEvent) {
    e?.preventDefault();
    const problem = dmProblem(text);
    if (problem) return onError(problem);
    if (await run(supabase.rpc("group_message_edit", { _id: m.id, _body: text.trim() }))) setEditing(false);
  }

  const tool = "grid h-8 w-8 shrink-0 place-items-center rounded-full text-text-2 transition-colors hover:bg-hover hover:text-text disabled:opacity-40";

  return (
    <div
      id={`gm-${m.id}`}
      className={`group flex w-full min-w-0 max-w-full items-end gap-2 rounded-[12px] transition-colors duration-700 ${mine ? "flex-row-reverse" : ""} ${highlight ? "bg-[var(--active)]" : ""}`}
      data-group-message={mine ? "mine" : "theirs"}
    >
      {!mine && <Avatar name={name} url={m.sender?.avatar_url ?? null} size={28} />}
      <div className={`flex min-w-0 w-fit max-w-[78%] flex-col ${mine ? "items-end" : "items-start"}`}
        style={!mine ? { maxWidth: "min(78%, calc(100% - 36px))" } : undefined}>
        {!mine && (
          <p className="mb-0.5 text-[12px] text-text-2">
            <StyledName name={m.sender?.username} text={name} />
            <StaffBadge name={m.sender?.username} />
          </p>
        )}
        {m.deleted_at ? (
          <p className="rounded-[18px] border border-divider px-3.5 py-2 text-[13px] italic text-text-3">Message deleted</p>
        ) : editing ? (
          <form onSubmit={saveEdit} className="w-[min(420px,70vw)]" data-group-editing>
            <textarea
              value={text}
              maxLength={DM_MAX}
              autoFocus
              rows={2}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void saveEdit();
                }
                if (e.key === "Escape") setEditing(false);
              }}
              aria-label="Edit message"
              className="block w-full resize-none rounded-[14px] border border-[var(--focus)] bg-transparent px-3 py-2 text-[14px] text-text outline-none"
            />
            <div className="mt-1 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(false)} className="rounded-full px-3 py-1 text-[13px] text-text hover:bg-hover">
                Cancel
              </button>
              <button type="submit" disabled={busy || (!text.trim() && !m.media_path)} className="rounded-full bg-[var(--link)] px-3 py-1 text-[13px] font-medium text-white disabled:opacity-40">
                Save
              </button>
            </div>
          </form>
        ) : (
          <div
            onClick={onToggle}
            onDoubleClick={onReply}
            className={`block w-fit min-w-0 max-w-full cursor-pointer whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${emojiOnly ? "!bg-transparent px-0 py-0 text-[48px] leading-none shadow-none" : `rounded-[18px] px-3.5 py-2 text-[14px] leading-5 ${mine ? "text-white" : "bg-[var(--hover)] text-text"}`}`}
            style={mine && !emojiOnly ? { backgroundColor: color } : undefined}
            title={timeAgo(m.created_at)}
            data-group-bubble
            data-group-emoji-only={emojiOnly ? "true" : undefined}
          >
            {quote && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (quote.found) onJump(quote.id);
                }}
                className={`mb-1.5 block w-full min-w-0 rounded-[10px] border-l-4 px-2.5 py-1.5 text-left ${mine ? "border-white/80 bg-black/15" : "border-[var(--link)] bg-surface"}`}
                data-group-quote
                aria-label={`Reply to ${quote.name}: ${quote.text}`}
              >
                <span className={`block text-[12px] font-medium ${mine ? "text-white" : "text-[var(--link)]"}`}>{quote.name}</span>
                <span className={`line-clamp-2 block break-words text-[13px] [overflow-wrap:anywhere] ${mine ? "text-white/85" : "text-text-2"}`}>{quote.text}</span>
              </button>
            )}
            {m.media_path && m.media_type && <ChatMedia bucket="group-media" path={m.media_path} type={m.media_type} />}
            <span className="block min-w-0 max-w-full whitespace-pre-wrap [overflow-wrap:anywhere]"><EmojiText text={m.body} large={emojiOnly} /></span>
            {m.edited_at && <span className={`ml-1.5 text-[11px] ${mine ? "opacity-75" : "text-text-3"}`}>(edited)</span>}
          </div>
        )}
        {picker && (
          <div className="anim-in mt-1 flex gap-0.5 rounded-full bg-surface px-1.5 py-1 shadow-[var(--menu-shadow)]" role="menu" aria-label="Pick a reaction">
            {DM_REACTIONS.map((e) => (
              <button
                key={e}
                type="button"
                role="menuitem"
                onClick={() => react(e)}
                aria-label={`React ${e}`}
                className={`grid h-9 w-9 place-items-center rounded-full text-[20px] transition-transform hover:scale-125 ${myReaction === e ? "bg-[var(--active)]" : ""}`}
              >
                {e}
              </button>
            ))}
          </div>
        )}
        {chips.length > 0 && (
          <div className="-mt-1 flex gap-1 px-2" data-group-reactions>
            {chips.map((c) => (
              <button
                key={c.emoji}
                type="button"
                onClick={() => react(c.emoji)}
                aria-label={`${c.emoji} ${c.count}${c.mine ? ", yours" : ""}`}
                className={`flex h-6 items-center gap-1 rounded-full border px-1.5 text-[12px] text-text ${c.mine ? "border-[var(--link)] bg-[var(--active)]" : "border-divider bg-surface"}`}
              >
                <span>{c.emoji}</span>
                {c.count > 1 && <span>{c.count}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
      {!editing && (can.reply || can.remove) && (
        <div className={`${active ? "flex" : "hidden [@media(hover:hover)]:group-hover:flex"} shrink-0 flex-wrap items-center gap-0.5`} data-group-actions>
          {can.reply && (
            <button type="button" onClick={onReply} className={tool} aria-label="Reply" title="Reply">
              <ShareIcon className="h-4 w-4 -scale-x-100" />
            </button>
          )}
          {can.react && (
            <button type="button" onClick={() => setPicker((v) => !v)} className={tool} disabled={busy} aria-label="React" title="React">
              <SmileIcon className="h-4 w-4" />
            </button>
          )}
          {can.edit && (
            <button
              type="button"
              onClick={() => {
                setText(m.body);
                setEditing(true);
              }}
              className={tool}
              disabled={busy}
              aria-label="Edit"
              title="Edit"
            >
              <EditIcon className="h-4 w-4" />
            </button>
          )}
          {can.remove &&
            (confirmDelete ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    void run(supabase.from("group_chat_messages").update({ deleted_at: new Date().toISOString() }).eq("id", m.id)).then((ok) => {
                      if (ok && mine && m.media_path) void supabase.storage.from("group-media").remove([m.media_path]);
                    })
                  }
                  className={`${tool} text-[var(--error)]`}
                  disabled={busy}
                  aria-label="Confirm delete"
                  title="Confirm delete"
                >
                  <CheckIcon className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => setConfirmDelete(false)} className={tool} aria-label="Cancel delete" title="Cancel delete">
                  <CloseIcon className="h-4 w-4" />
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} className={`${tool} hover:text-[var(--error)]`} disabled={busy} aria-label="Delete" title="Delete">
                <DeleteIcon className="h-4 w-4" />
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
