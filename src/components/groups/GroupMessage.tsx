"use client";

import { StyledName } from "@/components/StyledName";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Avatar } from "@/components/Avatar";
import { StaffBadge } from "@/components/admin/RoleBadge";
import { EmojiText } from "@/components/emojis/EmojiContext";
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
  const [reactionBurst, setReactionBurst] = useState<{ id: number; emoji: string } | null>(null);
  const reactionBurstSequence = useRef(0);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const chips = reactionChips(m.reactions, me);
  const myReaction = m.reactions?.[me] ?? null;

  useEffect(() => {
    if (!active) {
      setPicker(false);
      setConfirmDelete(false);
    }
  }, [active]);

  useEffect(() => {
    if (!contextMenu) return;
    const closeOnOutside = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setContextMenu(null);
        setConfirmDelete(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setContextMenu(null);
        setConfirmDelete(false);
      }
    };
    document.addEventListener("mousedown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [contextMenu]);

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
    const next = nextReaction(myReaction, emoji);
    setPicker(false);
    if (next) setReactionBurst({ id: ++reactionBurstSequence.current, emoji: next });
    void run(supabase.rpc("group_message_react", { _id: m.id, _emoji: next ?? "" }));
  };

  const openMessageMenu = (x: number, y: number) => {
    if (m.deleted_at || (!can.reply && !can.react && !can.edit && !can.remove)) return;
    setConfirmDelete(false);
    setPicker(false);
    const menuWidth = 224;
    const menuHeight = 280;
    setContextMenu({
      x: Math.max(8, Math.min(x, window.innerWidth - menuWidth - 8)),
      y: Math.max(8, Math.min(y, window.innerHeight - menuHeight - 8)),
    });
  };

  const copyMessage = () => {
    setContextMenu(null);
    if (!m.body.trim()) return onError("There is no text to copy.");
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(m.body).then(() => onError("Message copied.")).catch(() => onError("Could not copy the message."));
    } else {
      onError("Clipboard access is unavailable.");
    }
  };

  const deleteMessage = () => {
    void run(supabase.from("group_chat_messages").update({ deleted_at: new Date().toISOString() }).eq("id", m.id)).then((ok) => {
      if (ok && mine && m.media_path) void supabase.storage.from("group-media").remove([m.media_path]);
      if (ok) {
        setConfirmDelete(false);
        setContextMenu(null);
      }
    });
  };

  async function saveEdit(e?: FormEvent) {
    e?.preventDefault();
    const problem = dmProblem(text);
    if (problem) return onError(problem);
    if (await run(supabase.rpc("group_message_edit", { _id: m.id, _body: text.trim() }))) setEditing(false);
  }

  const tool = "grid h-8 min-w-8 place-items-center rounded-full px-2 text-[13px] text-text hover:bg-hover disabled:opacity-40";

  return (
    <div
      id={`gm-${m.id}`}
      className={`dm-message-entry group flex items-end gap-2 rounded-[12px] transition-colors duration-700 ${mine ? "flex-row-reverse" : ""} ${highlight ? "bg-[var(--active)]" : ""}`}
      data-group-message={mine ? "mine" : "theirs"}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
        openMessageMenu(event.clientX, event.clientY);
      }}
    >
      {!mine && <Avatar name={name} url={m.sender?.avatar_url ?? null} size={28} />}
      <div className={`flex min-w-0 max-w-[78%] flex-col ${mine ? "items-end" : "items-start"}`}>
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
            className={`dm-group-message-bubble relative cursor-pointer whitespace-pre-wrap break-words rounded-[18px] px-3.5 py-2 text-[14px] leading-5 ${mine ? "text-white" : "bg-[var(--hover)] text-text"}`}
            style={mine ? { backgroundColor: color } : undefined}
            title={timeAgo(m.created_at)}
            data-group-bubble
          >
            {quote && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (quote.found) onJump(quote.id);
                }}
                className={`mb-1.5 block w-full min-w-[140px] rounded-[10px] border-l-4 px-2.5 py-1.5 text-left ${mine ? "border-white/80 bg-black/15" : "border-[var(--link)] bg-surface"}`}
                data-group-quote
                aria-label={`Reply to ${quote.name}: ${quote.text}`}
              >
                <span className={`block text-[12px] font-medium ${mine ? "text-white" : "text-[var(--link)]"}`}>{quote.name}</span>
                <span className={`line-clamp-2 block text-[13px] ${mine ? "text-white/85" : "text-text-2"}`}>{quote.text}</span>
              </button>
            )}
            {m.media_path && m.media_type && <ChatMedia bucket="group-media" path={m.media_path} type={m.media_type} />}
            <EmojiText text={m.body} />
            {m.edited_at && <span className={`ml-1.5 text-[11px] ${mine ? "opacity-75" : "text-text-3"}`}>(edited)</span>}
            {reactionBurst && (
              <span
                key={reactionBurst.id}
                aria-hidden="true"
                data-message-reaction-burst
                onAnimationEnd={() => setReactionBurst((current) => (current?.id === reactionBurst.id ? null : current))}
              >
                {reactionBurst.emoji}
              </span>
            )}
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
        <div className={`${active ? "flex" : "hidden"} sm:hidden shrink-0 flex-wrap items-center gap-0.5`} data-group-actions>
          <button
            type="button"
            onClick={() => {
              if (!m.body.trim()) return onError("There is no text to copy.");
              if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(m.body).then(() => onError("Message copied.")).catch(() => onError("Could not copy the message."));
              else onError("Clipboard access is unavailable.");
            }}
            className={tool}
            disabled={busy || !m.body.trim()}
          >
            Copy
          </button>
          {can.reply && (
            <button type="button" onClick={onReply} className={tool}>
              Reply
            </button>
          )}
          {can.react && (
            <button type="button" onClick={() => setPicker((v) => !v)} className={tool} disabled={busy}>
              React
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
            >
              Edit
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
                  className={`${tool} font-medium text-[var(--error)]`}
                  disabled={busy}
                >
                  Delete?
                </button>
                <button type="button" onClick={() => setConfirmDelete(false)} className={tool}>
                  No
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} className={tool} disabled={busy}>
                Delete
              </button>
            ))}
        </div>
      )}
      {contextMenu && typeof document !== "undefined" && createPortal(
        <div
          ref={menuRef}
          className="fixed z-[140] max-h-[min(70vh,420px)] min-w-[208px] overflow-y-auto rounded-[12px] border border-divider bg-surface py-1 shadow-[var(--menu-shadow)]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          role="menu"
          aria-label="Group message actions"
          data-group-context-menu
          onContextMenu={(event) => event.preventDefault()}
        >
          {confirmDelete ? (
            <div className="px-3 py-2">
              <p className="px-1 pb-2 text-[13px] font-medium text-text">Delete this message?</p>
              <div className="flex items-center justify-end gap-2">
                <button type="button" onClick={() => { setConfirmDelete(false); setContextMenu(null); }} className="rounded-full px-3 py-1.5 text-[12px] text-text-2 hover:bg-hover">
                  Cancel
                </button>
                <button type="button" onClick={deleteMessage} disabled={busy} className="rounded-full bg-[var(--error)] px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-40">
                  Delete
                </button>
              </div>
            </div>
          ) : (
            <>
              {can.reply && (
                <button type="button" role="menuitem" onClick={() => { setContextMenu(null); onReply(); }} disabled={busy} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[13px] text-text hover:bg-hover disabled:opacity-40">
                  <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] text-icon" fill="currentColor" aria-hidden>
                    <path d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11Z" />
                  </svg>
                  Reply
                </button>
              )}
              {can.react && (
                <button type="button" role="menuitem" onClick={() => { setContextMenu(null); setPicker(true); }} disabled={busy} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[13px] text-text hover:bg-hover disabled:opacity-40">
                  <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] text-icon" fill="currentColor" aria-hidden>
                    <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm-3.5-9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm7 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM12 17.5c2.3 0 4.3-1.4 5.1-3.5H6.9c.8 2.1 2.8 3.5 5.1 3.5Z" />
                  </svg>
                  React
                </button>
              )}
              {m.body.trim() && (
                <button type="button" role="menuitem" onClick={copyMessage} disabled={busy} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[13px] text-text hover:bg-hover disabled:opacity-40">
                  <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] text-icon" fill="currentColor" aria-hidden>
                    <path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z" />
                  </svg>
                  Copy
                </button>
              )}
              {(can.edit || can.remove) && <div className="my-1 border-t border-divider" />}
              {can.edit && (
                <button type="button" role="menuitem" onClick={() => { setText(m.body); setEditing(true); setContextMenu(null); }} disabled={busy} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[13px] text-text hover:bg-hover disabled:opacity-40">
                  <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] text-icon" fill="currentColor" aria-hidden>
                    <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
                  </svg>
                  Edit
                </button>
              )}
              {can.remove && (
                <button type="button" role="menuitem" onClick={() => setConfirmDelete(true)} disabled={busy} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[13px] text-[var(--error)] hover:bg-hover disabled:opacity-40">
                  <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="currentColor" aria-hidden>
                    <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
                  </svg>
                  Delete
                </button>
              )}
            </>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}
