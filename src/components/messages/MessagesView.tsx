"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { StaffBadge } from "@/components/admin/RoleBadge";
import { StyledName } from "@/components/StyledName";
import { Avatar } from "@/components/Avatar";
import { ChatIcon, SendIcon } from "@/components/icons";
import { GifButton } from "@/components/GifButton";
import { ChatMedia } from "./ChatMedia";
import { AttachmentPreview } from "./AttachmentPreview";
import { TypingIndicator } from "./TypingIndicator";
import { compressChatMedia } from "@/lib/messages/compressMedia";
import { CHAT_COMPRESS_THRESHOLD_BYTES } from "@/lib/messages/rules";
import { usePresence, type DmPresence } from "@/lib/messages/usePresence";
import { EmojiPicker, EmojiProvider, EmojiText } from "@/components/emojis/EmojiContext";
import { supabase } from "@/integrations/supabase/client";
import { DM_MAX, DM_REACTIONS, REPLY_SWIPE_PX, chatMediaPick, dmErrorText, dmMedia, dmProblem, dmSendProblem, nextReaction, reactionChips, replySnippet } from "@/lib/messages/rules";
import { useDmUnread } from "@/lib/store/dms";
import { useSession } from "@/lib/store/session";
import { parseUtc, timeAgo } from "@/lib/watch/format";

type Conversation = {
  other_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  last_body: string;
  last_at: string;
  last_from_me: boolean;
  unread: number;
};
type Message = {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
  edited_at: string | null;
  deleted_at: string | null;
  reactions: Record<string, string> | null;
  reply_to: string | null;
  media_path: string | null;
  media_type: "image" | "video" | null;
};
const MESSAGE_COLUMNS = "id, sender_id, recipient_id, body, created_at, read_at, edited_at, deleted_at, reactions, reply_to, media_path, media_type";
/** What a reply quote shows about the original message. */
type Quote = { id: string; name: string; text: string; mine: boolean; found: boolean };

function ReplyIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11Z" />
    </svg>
  );
}
type Person = { id: string; username: string; display_name: string; avatar_url: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function NewChatButton({ onClick, compact = false }: { onClick: () => void; compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={compact
        ? "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--link)] px-5 text-[13px] font-semibold text-white shadow-sm transition hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]"
        : "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--link)] px-4 text-[13px] font-semibold text-white shadow-sm transition hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]"}
      data-dm-new-conversation
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="currentColor" aria-hidden>
        <path d="M19 3H5a2 2 0 0 0-2 2v14l4-3h12a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Zm-6 9h-2V9H8V7h3V4h2v3h3v2h-3v3Z" />
      </svg>
      New conversation
    </button>
  );
}

function NewChat({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (p: Person) => void }) {
  const me = useSession((s) => s.user);
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);

  useEffect(() => {
    if (!open) {
      setQ("");
      setPeople([]);
      setLoading(false);
      setSearchFailed(false);
      return;
    }
    const focus = window.setTimeout(() => input.current?.focus(), 0);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(focus);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const term = q.trim().replace(/^@/, "");
    if (term.length < 2) {
      setPeople([]);
      setLoading(false);
      setSearchFailed(false);
      return;
    }
    setLoading(true);
    setSearchFailed(false);
    let active = true;
    const t = setTimeout(async () => {
      const safe = term.replace(/[%_,()]/g, "");
      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .or(`username.ilike.${safe}%,display_name.ilike.${safe}%`)
        .eq("onboarded", true)
        .neq("id", me?.id ?? "")
        .limit(8);
      if (!active) return;
      setLoading(false);
      setSearchFailed(Boolean(error));
      setPeople((data ?? []) as Person[]);
    }, 200);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [open, q, me?.id]);
  if (!open) return null;
  const normalized = q.trim().replace(/^@/, "");
  return createPortal(
    <div
      className="fixed inset-0 z-[150] grid place-items-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="new-conversation-title" className="anim-in flex max-h-[min(680px,calc(100dvh-32px))] w-full max-w-[480px] flex-col overflow-hidden rounded-2xl border border-divider bg-surface shadow-2xl" data-new-conversation-dialog>
        <header className="flex items-center justify-between border-b border-divider px-5 py-4">
          <div>
            <h2 id="new-conversation-title" className="text-[18px] font-semibold text-text">New conversation</h2>
            <p className="mt-1 text-[13px] text-text-2">Find a SlopTube user to message.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close new conversation" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-text-2 transition hover:bg-hover">×</button>
        </header>
        <div className="p-4">
          <div className="flex h-11 items-center gap-2 rounded-xl border border-[var(--input-border)] bg-[var(--hover)] px-3 transition focus-within:border-[var(--link)]">
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-icon" fill="currentColor" aria-hidden>
              <path d="M15.5 14h-.79l-.28-.27a6.5 6.5 0 1 0-.71.71l.27.28v.78l5 5 1.5-1.5-5-5Zm-5 0A4.5 4.5 0 1 1 10.5 5a4.5 4.5 0 0 1 0 9Z" />
            </svg>
            <input
              ref={input}
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Search by name or @handle"
              aria-label="Search people to message"
              aria-describedby="new-conversation-hint"
              className="min-w-0 flex-1 bg-transparent text-[14px] text-text outline-none placeholder:text-text-3"
            />
            {q && <button type="button" onClick={() => setQ("")} aria-label="Clear people search" className="grid h-7 w-7 place-items-center rounded-full text-text-3 hover:bg-surface">×</button>}
          </div>
          <p id="new-conversation-hint" className="mt-2 px-1 text-[12px] text-text-3">Type at least two characters to find a person.</p>
        </div>
        <div className="min-h-28 overflow-y-auto border-t border-divider p-2" aria-live="polite">
          {normalized.length < 2 && (
            <div className="px-4 py-7 text-center">
              <p className="text-[14px] font-medium text-text">Who would you like to message?</p>
              <p className="mt-1 text-[13px] text-text-2">Search for a display name or username above.</p>
            </div>
          )}
          {loading && (
            <div className="space-y-2 p-2" aria-label="Searching people">
              {[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-skeleton" />)}
            </div>
          )}
          {searchFailed && !loading && <p className="px-4 py-7 text-center text-[13px] text-[var(--error)]" role="alert">People couldn’t be found right now. Try again in a moment.</p>}
          {!loading && !searchFailed && normalized.length >= 2 && people.length === 0 && (
            <div className="px-4 py-7 text-center">
              <p className="text-[14px] font-medium text-text">No people found</p>
              <p className="mt-1 text-[13px] text-text-2">Try another name or username.</p>
            </div>
          )}
          {!loading && people.length > 0 && (
            <div className="space-y-1">
              {people.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => {
                    setQ("");
                    setPeople([]);
                    onPick(person);
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--link)]"
                  data-dm-person={person.username}
                >
                  <Avatar name={person.display_name} url={person.avatar_url} size={42} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold text-text">{person.display_name}</span>
                    <span className="block truncate text-[12px] text-text-2">@{person.username}</span>
                  </span>
                  <span className="shrink-0 text-[12px] font-semibold text-[var(--link)]">Message</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
}

function MessageBubble({
  m,
  me,
  active,
  quote,
  highlight,
  onToggle,
  onReply,
  onJump,
  onChanged,
  onError,
  onForward,
}: {
  m: Message;
  me: string;
  active: boolean;
  quote: Quote | null;
  highlight: boolean;
  onToggle: () => void;
  onReply: () => void;
  onJump: (id: string) => void;
  onChanged: (m: Message) => void;
  onError: (text: string) => void;
  onForward: () => void;
}) {
  const mine = m.sender_id === me;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(m.body);
  const [picker, setPicker] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [swipe, setSwipe] = useState(0);
  const [reactionBurst, setReactionBurst] = useState<{ id: number; emoji: string } | null>(null);
  const reactionBurstSequence = useRef(0);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number; on: boolean } | null>(null);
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
      if (!menuRef.current?.contains(event.target as Node)) setContextMenu(null);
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

  async function run(call: PromiseLike<{ data: unknown; error: { message: string } | null }>) {
    setBusy(true);
    const { data, error } = await call;
    setBusy(false);
    if (error) {
      const text = dmErrorText(error.message);
      onError(text.startsWith("The message didn't send") ? "That didn't work. Try again." : text);
      return false;
    }
    if (data) onChanged(data as Message);
    return true;
  }

  const react = (emoji: string) => {
    const next = nextReaction(myReaction, emoji);
    setPicker(false);
    if (next) setReactionBurst({ id: ++reactionBurstSequence.current, emoji: next });
    void run(supabase.rpc("dm_react", { _id: m.id, _emoji: next ?? "" }));
  };

  const copyMessage = () => {
    setContextMenu(null);
    if (!m.body.trim()) return;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(m.body).then(() => onError("Message copied.")).catch(() => onError("Could not copy the message."));
    } else {
      onError("Clipboard access is unavailable.");
    }
  };

  const deleteMessage = () => {
    const path = m.media_path;
    void run(supabase.rpc("dm_delete", { _id: m.id })).then((ok) => {
      if (ok && path) void supabase.storage.from("dm-media").remove([path]);
      if (ok) {
        setConfirmDelete(false);
        setContextMenu(null);
      }
    });
  };

  const reportMessage = () => {
    setContextMenu(null);
    const reason = window.prompt("Why are you reporting this message? Staff will see the last 10 messages of this chat.")?.trim();
    if (!reason) return;
    void supabase.rpc("report_dm_message", { p_message_id: m.id, p_reason: reason }).then(({ error }) => {
      onError(error ? "The report didn't send. Try again." : "Thanks. Staff will review this message.");
    });
  };

  const openMessageMenu = (x: number, y: number) => {
    setConfirmDelete(false);
    setPicker(false);
    const menuWidth = 232;
    const menuHeight = mine ? 330 : 250;
    setContextMenu({
      x: Math.max(8, Math.min(x, window.innerWidth - menuWidth - 8)),
      y: Math.max(8, Math.min(y, window.innerHeight - menuHeight - 8)),
    });
  };

  async function saveEdit(e?: FormEvent) {
    e?.preventDefault();
    const problem = dmProblem(text);
    if (problem) return onError(problem);
    if (await run(supabase.rpc("dm_edit", { _id: m.id, _body: text.trim() }))) {
      setEditing(false);
      onToggle();
    }
  }

  if (m.deleted_at) {
    return (
      <div id={`dm-${m.id}`} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
        <p className="max-w-[78%] rounded-[18px] border border-divider px-3.5 py-2 text-[13px] italic text-text-3" data-dm-message="deleted">
          Message deleted
        </p>
      </div>
    );
  }

  if (editing) {
    return (
      <form onSubmit={saveEdit} className="flex justify-end" data-dm-editing>
        <div className="w-full max-w-[78%]">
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
            <button type="submit" disabled={busy || !text.trim()} className="rounded-full bg-[var(--link)] px-3 py-1 text-[13px] font-medium text-white disabled:opacity-40">
              Save
            </button>
          </div>
        </div>
      </form>
    );
  }

  const tool = "grid h-8 min-w-8 place-items-center rounded-full px-2 text-[13px] text-text hover:bg-hover disabled:opacity-40";
  return (
    <div
      id={`dm-${m.id}`}
      className={`group relative flex flex-col rounded-[12px] transition-colors duration-700 ${mine ? "items-end" : "items-start"} ${highlight ? "bg-[var(--active)]" : ""}`}
    >
      {swipe > 0 && (
        <span
          className="absolute left-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-[var(--hover)] text-icon"
          style={{ opacity: Math.min(1, swipe / REPLY_SWIPE_PX) }}
          aria-hidden
        >
          <ReplyIcon className="h-4 w-4" />
        </span>
      )}
      <div
        className={`flex w-full items-center gap-1 ${mine ? "flex-row-reverse" : ""}`}
        style={swipe ? { transform: `translateX(${swipe}px)` } : { transition: "transform 150ms" }}
        onContextMenu={(event) => {
          event.preventDefault();
          event.stopPropagation();
          openMessageMenu(event.clientX, event.clientY);
        }}
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) touch.current = { x: t.clientX, y: t.clientY, on: false };
        }}
        onTouchMove={(e) => {
          const t = e.touches[0];
          const start = touch.current;
          if (!t || !start) return;
          const dx = t.clientX - start.x;
          const dy = Math.abs(t.clientY - start.y);
          if (!start.on && (dy > 12 || dx < 0)) {
            touch.current = null;
            setSwipe(0);
            return;
          }
          if (dx > 10) start.on = true;
          if (start.on) setSwipe(Math.min(Math.max(dx, 0), REPLY_SWIPE_PX + 20));
        }}
        onTouchEnd={() => {
          if (swipe >= REPLY_SWIPE_PX) onReply();
          touch.current = null;
          setSwipe(0);
        }}
      >
        <div
          onClick={onToggle}
          onDoubleClick={onReply}
          className={`dm-message-bubble relative max-w-[78%] cursor-pointer whitespace-pre-wrap break-words rounded-[18px] px-3.5 py-2 text-[14px] leading-5 ${
            mine ? "rounded-br-[6px] bg-[var(--link)] text-white [&_a]:text-[var(--page)] [&_a]:underline" : "rounded-bl-[6px] bg-[var(--hover)] text-text"
          }`}
          data-dm-message={mine ? "mine" : "theirs"}
        >
          {quote && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (quote.found) onJump(quote.id);
              }}
              className={`mb-1.5 block w-full min-w-[140px] rounded-[10px] border-l-4 px-2.5 py-1.5 text-left ${
                mine ? "border-white/80 bg-black/15" : "border-[var(--link)] bg-surface"
              }`}
              data-dm-quote
              aria-label={`Reply to ${quote.name}: ${quote.text}`}
            >
              <span className={`block text-[12px] font-medium ${mine ? "text-white" : "text-[var(--link)]"}`}>{quote.name}</span>
              <span className={`line-clamp-2 block text-[13px] ${mine ? "text-white/85" : "text-text-2"}`}>{quote.text}</span>
            </button>
          )}
          {m.media_path && m.media_type && <ChatMedia bucket="dm-media" path={m.media_path} type={m.media_type} />}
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
        <div className={`${active ? "flex" : "hidden"} sm:hidden shrink-0 items-center gap-0.5`} data-dm-actions>
          <button type="button" aria-label="Reply" title="Reply" onClick={onReply} className={tool}>
            <ReplyIcon className="h-[18px] w-[18px]" />
          </button>
          <button
            type="button"
            aria-label="Copy message"
            title="Copy message"
            onClick={copyMessage}
            className={tool}
            disabled={busy || !m.body.trim()}
          >
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden>
              <path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z" />
            </svg>
          </button>
          {m.body.trim() && (
            <button type="button" aria-label="Forward message" title="Forward message" onClick={onForward} className={tool} disabled={busy}>
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden>
                <path d="M14 3v4C7 7 4 11 3 17c2-3 5-4 11-4v4l7-7-7-7z" />
              </svg>
            </button>
          )}
          <button type="button" aria-label="React" onClick={() => setPicker((v) => !v)} className={tool} disabled={busy}>
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden>
              <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm-3.5-9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm7 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM12 17.5c2.3 0 4.3-1.4 5.1-3.5H6.9c.8 2.1 2.8 3.5 5.1 3.5Z" />
            </svg>
          </button>
          {mine && (
            <>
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
              {confirmDelete ? (
                <>
                  <button type="button" onClick={() => {
                      const path = m.media_path;
                      void run(supabase.rpc("dm_delete", { _id: m.id })).then((ok) => {
                        if (ok && path) void supabase.storage.from("dm-media").remove([path]);
                      });
                    }} className={`${tool} font-medium text-[var(--error)]`} disabled={busy}>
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
              )}
            </>
          )}
          {!mine && (
            <button
              type="button"
              title="Report message"
              data-dm-report
              className={tool}
              disabled={busy}
              onClick={() => {
                const reason = window.prompt("Why are you reporting this message? Staff will see the last 10 messages of this chat.")?.trim();
                if (!reason) return;
                void supabase.rpc("report_dm_message", { p_message_id: m.id, p_reason: reason }).then(({ error }) => {
                  onError(error ? "The report didn't send. Try again." : "Thanks. Staff will review this message.");
                });
              }}
            >
              Report
            </button>
          )}
        </div>
      </div>
      {contextMenu && typeof document !== "undefined" && createPortal(
        <div
          ref={menuRef}
          className="fixed z-[140] max-h-[min(70vh,420px)] min-w-[216px] overflow-y-auto rounded-[12px] border border-divider bg-surface py-1 shadow-[var(--menu-shadow)]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          role="menu"
          aria-label="Message actions"
          data-dm-context-menu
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
              <button type="button" role="menuitem" onClick={() => { setContextMenu(null); onReply(); }} disabled={busy} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[13px] text-text hover:bg-hover disabled:opacity-40">
                <ReplyIcon className="h-[17px] w-[17px] text-icon" />
                Reply
              </button>
              <button type="button" role="menuitem" onClick={() => { setContextMenu(null); setPicker(true); }} disabled={busy} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[13px] text-text hover:bg-hover disabled:opacity-40">
                <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] text-icon" fill="currentColor" aria-hidden>
                  <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm-3.5-9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm7 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM12 17.5c2.3 0 4.3-1.4 5.1-3.5H6.9c.8 2.1 2.8 3.5 5.1 3.5Z" />
                </svg>
                React
              </button>
              {m.body.trim() && (
                <>
                  <button type="button" role="menuitem" onClick={copyMessage} disabled={busy} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[13px] text-text hover:bg-hover disabled:opacity-40">
                    <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] text-icon" fill="currentColor" aria-hidden>
                      <path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z" />
                    </svg>
                    Copy
                  </button>
                  <button type="button" role="menuitem" onClick={() => { setContextMenu(null); onForward(); }} disabled={busy} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[13px] text-text hover:bg-hover disabled:opacity-40">
                    <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] text-icon" fill="currentColor" aria-hidden>
                      <path d="M14 3v4C7 7 4 11 3 17c2-3 5-4 11-4v4l7-7-7-7z" />
                    </svg>
                    Forward
                  </button>
                </>
              )}
              <div className="my-1 border-t border-divider" />
              {mine ? (
                <>
                  <button type="button" role="menuitem" onClick={() => { setText(m.body); setEditing(true); setContextMenu(null); }} disabled={busy} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[13px] text-text hover:bg-hover disabled:opacity-40">
                    <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] text-icon" fill="currentColor" aria-hidden>
                      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
                    </svg>
                    Edit
                  </button>
                  <button type="button" role="menuitem" onClick={() => setConfirmDelete(true)} disabled={busy} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[13px] text-[var(--error)] hover:bg-hover disabled:opacity-40">
                    <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="currentColor" aria-hidden>
                      <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
                    </svg>
                    Delete
                  </button>
                </>
              ) : (
                <button type="button" role="menuitem" onClick={reportMessage} disabled={busy} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[13px] text-text hover:bg-hover disabled:opacity-40">
                  <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] text-icon" fill="currentColor" aria-hidden>
                    <path d="M6 3h2v2h10l-2 4 2 4H8v8H6V3z" />
                  </svg>
                  Report
                </button>
              )}
            </>
          )}
        </div>,
        document.body,
      )}
      {mine && <span className="pr-2 text-[11px] text-text-3" aria-label={m.read_at ? "Seen" : "Sent"}>{m.read_at ? "Seen" : "Sent"}</span>}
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
        <div className="-mt-1 flex gap-1 px-2" data-dm-reactions>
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
  );
}

/** /messages: conversations on the left, the open chat on the right (one at a time on phones). */
function MessagesContent() {
  const me = useSession((s) => s.user);
  const loaded = useSession((s) => s.loaded);
  const router = useRouter();
  const params = useSearchParams();
  const to = params.get("to");
  const otherId = to && UUID.test(to) ? to : null;
  const refreshBadge = useDmUnread((s) => s.refresh);

  const [convos, setConvos] = useState<Conversation[] | null>(null);
  const [other, setOther] = useState<Person | null>(null);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [replyId, setReplyId] = useState<string | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());
  const [conversationQuery, setConversationQuery] = useState("");
  const [conversationFilter, setConversationFilter] = useState<"all" | "unread">("all");
  const [newChatOpen, setNewChatOpen] = useState(false);
  const closeNewChat = useCallback(() => setNewChatOpen(false), []);
  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  const [dnd, setDnd] = useState(false);
  const [threadSearch, setThreadSearch] = useState("");
  const [showThreadSearch, setShowThreadSearch] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [forwardMessage, setForwardMessage] = useState<Message | null>(null);
  const [forwardQuery, setForwardQuery] = useState("");
  const [forwardPeople, setForwardPeople] = useState<Person[]>([]);
  const [forwarding, setForwarding] = useState(false);
  const presence = usePresence<DmPresence>(otherId ? `dm:${otherId}` : null, draft);
  const fileInput = useRef<HTMLInputElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  const preserveScroll = useRef(false);
  const otherRef = useRef<string | null>(null);
  otherRef.current = otherId;

  useEffect(() => {
    if (!me?.id) {
      setPinnedIds([]);
      setDnd(false);
      return;
    }
    try {
      const saved = JSON.parse(localStorage.getItem("sloptube-dm-pins:" + me.id) ?? "[]");
      setPinnedIds(Array.isArray(saved) ? saved.filter((x): x is string => typeof x === "string") : []);
      setDnd(localStorage.getItem("sloptube-dm-dnd:" + me.id) === "1");
    } catch {
      setPinnedIds([]);
      setDnd(false);
    }
  }, [me?.id]);

  useEffect(() => {
    const term = forwardQuery.trim().replace(/^@/, "");
    if (term.length < 2 || !me?.id) {
      setForwardPeople([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      const safe = term.replace(/[%_,()]/g, "");
      const { data } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .or(`username.ilike.${safe}%,display_name.ilike.${safe}%`)
        .eq("onboarded", true)
        .neq("id", me.id)
        .limit(8);
      setForwardPeople((data ?? []) as Person[]);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [forwardQuery, me?.id]);

  const loadConvos = useCallback(async () => {
    const { data } = await supabase.rpc("dm_conversations");
    const list = (data ?? []) as Conversation[];
    setConvos(list);
    if (list.length) void supabase.rpc("presence_online", { p_users: list.slice(0, 100).map((c) => c.other_id) }).then(({ data: on }) => setOnlineIds(new Set((on ?? []) as string[])));
    setNow(Date.now());
  }, []);

  const loadThread = useCallback(
    async (id: string) => {
      if (!me) return;
      const [{ data: person }, { data: rows }] = await Promise.all([
        supabase.from("profiles").select("id, username, display_name, avatar_url").eq("id", id).maybeSingle(),
        supabase
          .from("direct_messages")
          .select(MESSAGE_COLUMNS)
          .or(`and(sender_id.eq.${me.id},recipient_id.eq.${id}),and(sender_id.eq.${id},recipient_id.eq.${me.id})`)
          .order("created_at", { ascending: false })
          .limit(200),
      ]);
      if (otherRef.current !== id) return;
      setOther((person as Person | null) ?? null);
      const history = (rows ?? []) as Message[];
      setMessages(history.slice().reverse());
      setHasMore(history.length >= 200);
      const { data: marked } = await supabase.rpc("dm_mark_read", { other: id });
      if (Number(marked) > 0) {
        void refreshBadge();
        void loadConvos();
      }
    },
    [me, refreshBadge, loadConvos],
  );

  useEffect(() => {
    if (me) void loadConvos();
  }, [me, loadConvos]);

  useEffect(() => {
    setMessages(null);
    setOther(null);
    setError(null);
    setActiveId(null);
    setReplyId(null);
    setAttachment(null);
    setHasMore(false);
    setLoadingOlder(false);
    setThreadSearch("");
    setShowThreadSearch(false);
    setForwardMessage(null);
    setForwardQuery("");
    if (otherId) void loadThread(otherId);
  }, [otherId, loadThread]);

  useEffect(() => {
    const panel = thread.current;
    if (!panel || !otherId || document.documentElement.dataset.motion === "reduced" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const animation = panel.animate(
      [{ opacity: 0.78, transform: "translateY(5px)" }, { opacity: 1, transform: "translateY(0)" }],
      { duration: 180, easing: "cubic-bezier(.2,.8,.2,1)" },
    );
    return () => animation.cancel();
  }, [otherId]);

  async function loadOlder() {
    const first = messages?.[0];
    if (!me || !otherId || !first || loadingOlder) return;
    const list = thread.current;
    const oldHeight = list?.scrollHeight ?? 0;
    const oldTop = list?.scrollTop ?? 0;
    setLoadingOlder(true);
    const { data, error: olderError } = await supabase
      .from("direct_messages")
      .select(MESSAGE_COLUMNS)
      .or(`and(sender_id.eq.${me.id},recipient_id.eq.${otherId}),and(sender_id.eq.${otherId},recipient_id.eq.${me.id})`)
      .lt("created_at", first.created_at)
      .order("created_at", { ascending: false })
      .limit(200);
    setLoadingOlder(false);
    if (olderError) {
      setError("Earlier messages could not be loaded. Try again.");
      return;
    }
    const older = ((data ?? []) as Message[]).reverse();
    setHasMore(older.length >= 200);
    if (!older.length) return;
    preserveScroll.current = true;
    setMessages((current) => {
      if (!current) return older;
      const existing = new Set(current.map((m) => m.id));
      return [...older.filter((m) => !existing.has(m.id)), ...current];
    });
    requestAnimationFrame(() => {
      if (thread.current) thread.current.scrollTop = thread.current.scrollHeight - oldHeight + oldTop;
    });
  }

  // New messages arrive live; the database only sends this person's own.
  useEffect(() => {
    if (!me) return;
    const channel = supabase
      .channel(`dm-view-${me.id}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "direct_messages" }, (payload) => {
        const m = payload.new as Message;
        const current = otherRef.current;
        if (current && (m.sender_id === current || m.recipient_id === current)) {
          setMessages((list) => (list && !list.some((x) => x.id === m.id) ? [...list, m] : list));
          if (m.sender_id === current) void supabase.rpc("dm_mark_read", { other: current }).then(() => void refreshBadge());
        }
        void loadConvos();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "direct_messages" }, (payload) => {
        const m = payload.new as Message;
        setMessages((list) => (list ? list.map((x) => (x.id === m.id ? { ...x, ...m } : x)) : list));
        if (m.deleted_at || m.edited_at) void loadConvos();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [me, loadConvos, refreshBadge]);

  useEffect(() => {
    const list = thread.current;
    if (!list) return;
    // Scroll only the conversation list; scrollIntoView also moved the document
    // and exposed the site footer underneath the fixed mobile navigation.
    if (preserveScroll.current) {
      preserveScroll.current = false;
      return;
    }
    list.scrollTop = list.scrollHeight;
  }, [messages?.length]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!me || !otherId || sending) return;
    const problem = dmSendProblem(draft, attachment !== null);
    if (problem) return setError(problem);
    setSending(true);
    setError(null);
    let media: { media_path: string; media_type: "image" | "video" } | null = null;
    if (attachment) {
      const compressing = attachment.size > CHAT_COMPRESS_THRESHOLD_BYTES;
      setStatus(compressing ? "Making the attachment smaller..." : "Preparing attachment...");
      const file = await compressChatMedia(attachment, compressing ? (f) => setStatus(`Making the attachment smaller... ${Math.round(f * 100)}%`) : undefined);
      setStatus("Sending...");
      const kind = dmMedia(file);
      if (!kind.ok) {
        setSending(false);
        setStatus(null);
        return setError(kind.error);
      }
      const path = `${me.id}/${Date.now()}.${kind.ext}`;
      const up = await supabase.storage.from("dm-media").upload(path, file, { contentType: file.type });
      if (up.error) {
        setSending(false);
        setStatus(null);
        return setError("The attachment could not be uploaded. Try again.");
      }
      media = { media_path: path, media_type: kind.kind };
    }
    const { data, error: err } = await supabase
      .from("direct_messages")
      .insert({ sender_id: me.id, recipient_id: otherId, body: draft.trim(), reply_to: replyId, ...(media ?? {}) })
      .select(MESSAGE_COLUMNS)
      .single();
    setSending(false);
    setStatus(null);
    if (err) {
      if (media) void supabase.storage.from("dm-media").remove([media.media_path]);
      return setError(dmErrorText(err.message));
    }
    setDraft("");
    setAttachment(null);
    setReplyId(null);
    setMessages((list) => (list && data && !list.some((x) => x.id === (data as Message).id) ? [...list, data as Message] : list));
    void loadConvos();
  }

  if (loaded && !me) {
    return (
      <div className="flex flex-col items-center px-6 py-20 text-center" data-dm-state="signed-out">
        <ChatIcon className="h-[96px] w-[96px] text-text-3" />
        <h1 className="mt-6 text-[24px] text-text">Messages</h1>
        <p className="mt-2 text-[14px] text-text-2">Sign in to message other people on sloptube.</p>
        <Link href="/login?next=%2Fmessages" className="btn-blue mt-6">
          Sign in
        </Link>
      </div>
    );
  }

  const open = (id: string) => router.push(`/messages?to=${id}`, { scroll: false });

  const togglePinned = (id: string) => {
    const next = pinnedIds.includes(id) ? pinnedIds.filter((x) => x !== id) : [id, ...pinnedIds];
    setPinnedIds(next);
    try {
      if (me?.id) localStorage.setItem("sloptube-dm-pins:" + me.id, JSON.stringify(next));
    } catch {
      // Keep the preference active for this view when storage is unavailable.
    }
  };
  const toggleDnd = () => {
    const next = !dnd;
    setDnd(next);
    try {
      if (me?.id) localStorage.setItem("sloptube-dm-dnd:" + me.id, next ? "1" : "0");
    } catch {
      // The setting remains active for this view when storage is unavailable.
    }
  };
  const forwardTo = async (person: Person) => {
    if (!me || !forwardMessage || forwarding) return;
    const original = forwardMessage.body.trim();
    if (!original) {
      setError("Only text messages can be forwarded right now.");
      return;
    }
    setForwarding(true);
    const source = forwardMessage.sender_id === me.id ? "you" : "@" + (other?.username ?? "another user");
    const body = (`Forwarded from ${source}:\n` + original).slice(0, DM_MAX);
    const { error: forwardError } = await supabase.from("direct_messages").insert({
      sender_id: me.id,
      recipient_id: person.id,
      body,
    });
    setForwarding(false);
    if (forwardError) {
      setError(dmErrorText(forwardError.message));
      return;
    }
    setForwardMessage(null);
    setForwardQuery("");
    setForwardPeople([]);
    setStatus("Message forwarded to @" + person.username + ".");
  };
  const visibleConvos = [...(convos ?? [])]
    .filter((c) => conversationFilter !== "unread" || c.unread > 0)
    .filter((c) => {
      const q = conversationQuery.trim().replace(/^@/, "").toLowerCase();
      return !q || c.username.toLowerCase().includes(q) || c.display_name.toLowerCase().includes(q) || c.last_body.toLowerCase().includes(q);
    })
    .sort((a, b) => Number(pinnedIds.includes(b.other_id)) - Number(pinnedIds.includes(a.other_id)));
  const unreadConvos = (convos ?? []).reduce((count, conversation) => count + (conversation.unread > 0 ? 1 : 0), 0);

  const byId = new Map((messages ?? []).map((x) => [x.id, x]));
  const quoteFor = (id: string | null): Quote | null => {
    if (!id) return null;
    const o = byId.get(id);
    if (!o) return { id, name: "Earlier message", text: "This message is further back in the chat.", mine: false, found: false };
    const mine = o.sender_id === me?.id;
    return { id, name: mine ? "You" : (other?.display_name ?? "Them"), text: replySnippet(o.body, Boolean(o.deleted_at)), mine, found: true };
  };
  const replying = quoteFor(replyId);
  const matchingMessages = messages?.filter((m) => !threadSearch.trim() || m.body.toLowerCase().includes(threadSearch.trim().toLowerCase())) ?? null;
  const startReply = (id: string) => {
    setReplyId(id);
    setActiveId(null);
    requestAnimationFrame(() => composer.current?.focus());
  };
  const jumpTo = (id: string) => {
    document.getElementById(`dm-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    setHighlightId(id);
    window.setTimeout(() => setHighlightId((h) => (h === id ? null : h)), 1600);
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-128px-env(safe-area-inset-bottom))] max-w-[1240px] overflow-hidden bg-surface sm:my-4 sm:h-[calc(100dvh-88px)] sm:rounded-[12px] sm:border sm:border-divider dm-messages-shell" data-dm-view>
      <aside className={`dm-conversation-sidebar min-h-0 w-full shrink-0 flex-col border-divider sm:flex sm:w-[340px] sm:border-r ${otherId ? "hidden" : "flex"}`}>
        <div className="flex items-center justify-between px-5 pb-1 pt-5">
          <h1 className="text-[22px] font-semibold tracking-tight text-text">Messages</h1>
          <Link href="/groups" className="rounded-full px-3 py-1.5 text-[12px] font-semibold text-[var(--link)] transition-colors hover:bg-hover" data-dm-groups-link>
            Groups
          </Link>
        </div>
        <div className="px-4 pb-3">
          <NewChatButton onClick={() => setNewChatOpen(true)} />
        </div>
        <div className="flex items-center justify-between px-5 pb-3">
          <p className="text-[12px] text-text-3">Your conversations</p>
          <button type="button" onClick={toggleDnd} aria-pressed={dnd} title={dnd ? "Turn message sounds back on" : "Mute message sounds"} className={`rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors ${dnd ? "border-[var(--link)] bg-[var(--active)] text-[var(--link)]" : "border-divider text-text-2 hover:bg-hover"}`} data-dm-dnd>
            {dnd ? "Sound muted" : "Sound on"}
          </button>
        </div>
        <div className="px-4 pb-3">
          <input value={conversationQuery} onChange={(e) => setConversationQuery(e.target.value)} placeholder="Search conversations" aria-label="Search conversations" className="block h-10 w-full rounded-full border border-[var(--input-border)] bg-[var(--hover)] px-4 text-[13px] text-text outline-none transition-colors placeholder:text-text-3 focus:border-[var(--link)]" data-dm-conversation-search />
        </div>
        <div className="flex items-center gap-2 px-4 pb-3">
          <button type="button" onClick={() => setConversationFilter("all")} data-dm-filter="all" aria-pressed={conversationFilter === "all"} className={`dm-filter-chip rounded-full px-4 py-1.5 text-[12px] font-semibold transition-colors ${conversationFilter === "all" ? "bg-[var(--active)] text-[var(--link)]" : "text-text-2 hover:bg-hover"}`}>
            All
          </button>
          <button type="button" onClick={() => setConversationFilter("unread")} data-dm-filter="unread" aria-pressed={conversationFilter === "unread"} className={`dm-filter-chip rounded-full px-4 py-1.5 text-[12px] font-semibold transition-colors ${conversationFilter === "unread" ? "bg-[var(--active)] text-[var(--link)]" : "text-text-2 hover:bg-hover"}`}>
            <span>Unread</span>
            {unreadConvos > 0 && <span className="ml-1 rounded-full bg-[var(--hover)] px-1.5 py-0.5 text-[10px] leading-none">{unreadConvos}</span>}
          </button>
          <span className="ml-auto text-[11px] text-text-3">{visibleConvos.length} chats</span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {convos === null && <p className="p-4 text-[14px] text-text-2">Loading...</p>}
          {convos?.length === 0 && <p className="p-5 text-[13px] leading-5 text-text-2">No conversations yet. Start a new one to message someone.</p>}
          {convos && visibleConvos.length === 0 && convos.length > 0 && (
            <div className="p-5">
              <p className="text-[13px] leading-5 text-text-2">{conversationFilter === "unread" && !conversationQuery ? "No unread conversations." : "No conversations match this search."}</p>
              <button type="button" onClick={() => { setConversationFilter("all"); setConversationQuery(""); }} className="mt-2 text-[12px] font-semibold text-[var(--link)] hover:underline">Show all chats</button>
            </div>
          )}
          {visibleConvos.map((c) => (
            <div key={c.other_id} className={`group flex items-center gap-1 border-b border-divider/60 px-2 py-1 transition-colors hover:bg-hover ${otherId === c.other_id ? "bg-[var(--active)]" : ""}`}>
              <button type="button" onClick={() => open(c.other_id)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 text-left" data-dm-convo={c.username}>
                <span className="relative shrink-0">
                  <Avatar name={c.display_name} url={c.avatar_url} size={46} />
                  {onlineIds.has(c.other_id) && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[var(--surface,#fff)] bg-[#22c55e]" title="Online" data-dm-online />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className={`min-w-0 flex-1 truncate text-[14px] text-text ${c.unread ? "font-semibold" : "font-medium"}`}><StyledName name={c.username} text={c.display_name} /></span>
                    <span className="shrink-0 text-[11px] text-text-3">{timeAgo(c.last_at, now)}</span>
                  </span>
                  <span className={`mt-0.5 block truncate text-[12px] ${c.unread ? "font-medium text-text" : "text-text-2"}`}>
                    {c.last_from_me ? "You: " : ""}<EmojiText text={c.last_body} />
                  </span>
                  {pinnedIds.includes(c.other_id) && <span className="mt-1 inline-flex rounded-full bg-[var(--active)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--link)]">Pinned</span>}
                </span>
                {c.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[var(--link)] px-1 text-[11px] font-semibold text-white">{c.unread}</span>}
              </button>
              <button type="button" onClick={() => togglePinned(c.other_id)} aria-label={pinnedIds.includes(c.other_id) ? "Unpin conversation" : "Pin conversation"} title={pinnedIds.includes(c.other_id) ? "Unpin conversation" : "Pin conversation"} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[13px] text-text-3 transition-all hover:bg-[var(--active)] hover:text-[var(--link)] focus:opacity-100 sm:opacity-100">
                {pinnedIds.includes(c.other_id) ? "📌" : "＋"}
              </button>
            </div>
          ))}
        </div>
      </aside>

      <NewChat
        open={newChatOpen}
        onClose={closeNewChat}
        onPick={(person) => {
          closeNewChat();
          setConversationQuery("");
          open(person.id);
        }}
      />

      <section className={`dm-chat-panel min-h-0 min-w-0 flex-1 flex-col ${otherId ? "flex" : "hidden sm:flex"}`}>
        {!otherId ? (
          <div className="dm-empty-state m-auto px-6 text-center text-text-2">
            <ChatIcon className="mx-auto h-16 w-16 text-text-3" />
            <p className="mt-3 text-[14px]">Choose someone to start a private conversation.</p>
            <div className="mt-5 flex justify-center">
              <NewChatButton compact onClick={() => setNewChatOpen(true)} />
            </div>
          </div>
        ) : (
          <>
            <header className="flex h-14 shrink-0 items-center gap-3 border-b border-divider px-2 sm:px-4">
              <button type="button" onClick={() => router.push("/messages")} aria-label="Back to chats" className="grid h-10 w-10 place-items-center rounded-full text-icon hover:bg-hover sm:hidden">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden>
                  <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
                </svg>
              </button>
              {other ? (
                <Link href={`/@${other.username}`} className="flex min-w-0 items-center gap-3">
                  <Avatar name={other.display_name} url={other.avatar_url} size={32} />
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-medium text-text">
                      <StyledName name={other.username} text={other.display_name} />
                      <StaffBadge name={other.username} />
                    </span>
                    <span className="block truncate text-[12px] text-text-2" data-dm-status>
                      {presence?.typing ? <TypingIndicator /> : presence?.online ? <span className="text-[#22c55e]">online</span> : presence?.last_seen ? `last seen ${timeAgo(presence.last_seen, now)}` : `@${other.username}`}
                    </span>
                  </span>
                </Link>
              ) : (
                <span className="h-4 w-32 bg-skeleton" />
              )}
              <button type="button" onClick={() => setShowThreadSearch((v) => !v)} aria-pressed={showThreadSearch} className="ml-auto shrink-0 rounded-full px-3 py-2 text-[12px] font-semibold text-[var(--link)] transition-colors hover:bg-hover">
                Search
              </button>
            </header>
            {showThreadSearch && (
              <div className="flex shrink-0 items-center gap-2 border-b border-divider px-3 py-2 sm:px-4">
                <input value={threadSearch} onChange={(e) => setThreadSearch(e.target.value)} placeholder="Search loaded messages" aria-label="Search this conversation" className="h-9 min-w-0 flex-1 rounded-full border border-[var(--input-border)] bg-[var(--hover)] px-4 text-[13px] text-text outline-none focus:border-[var(--link)]" />
                <span className="shrink-0 text-[11px] text-text-3">{matchingMessages?.length ?? 0} found</span>
                <button type="button" onClick={() => { setThreadSearch(""); setShowThreadSearch(false); }} aria-label="Close message search" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-text-2 hover:bg-hover">×</button>
              </div>
            )}
            <div ref={thread} className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-6" data-dm-thread>
              {messages === null && <p className="text-center text-[14px] text-text-2">Loading...</p>}
              {messages?.length === 0 && <p className="text-center text-[14px] text-text-2">Say hi to {other?.display_name ?? "them"}.</p>}
              {hasMore && messages && messages.length > 0 && (
                <div className="flex justify-center pb-3">
                  <button type="button" onClick={() => void loadOlder()} disabled={loadingOlder} className="rounded-full border border-divider px-4 py-2 text-[12px] font-semibold text-[var(--link)] transition-colors hover:bg-hover disabled:opacity-50">
                    {loadingOlder ? "Loading earlier messages…" : "Load earlier messages"}
                  </button>
                </div>
              )}
              {messages && matchingMessages?.length === 0 && threadSearch.trim() && <p className="py-5 text-center text-[13px] text-text-3">No loaded messages match your search.</p>}
              {matchingMessages?.map((m, i) => {
                const prev = matchingMessages[i - 1];
                const gap = !prev || parseUtc(m.created_at) - parseUtc(prev.created_at) > 10 * 60_000;
                return (
                  <div key={m.id} className="dm-message-entry">
                    {gap && <p className="py-2 text-center text-[11px] text-text-3">{timeAgo(m.created_at, now)}</p>}
                    {me && (
                      <MessageBubble
                        m={m}
                        me={me.id}
                        active={activeId === m.id}
                        quote={quoteFor(m.reply_to)}
                        highlight={highlightId === m.id}
                        onToggle={() => setActiveId((a) => (a === m.id ? null : m.id))}
                        onReply={() => startReply(m.id)}
                        onJump={jumpTo}
                        onChanged={(next) => {
                          setError(null);
                          setMessages((list) => (list ? list.map((x) => (x.id === next.id ? next : x)) : list));
                          if (next.deleted_at || next.edited_at) void loadConvos();
                        }}
                        onError={setError}
                        onForward={() => {
                          setError(null);
                          setForwardMessage(m);
                          setForwardQuery("");
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
            {replying && (
              <div className="anim-in flex shrink-0 items-center gap-3 border-t border-divider bg-[var(--hover)] px-3 py-2 sm:px-4" data-dm-replying>
                <ReplyIcon className="h-5 w-5 shrink-0 text-icon" />
                <button
                  type="button"
                  onClick={() => replying.found && jumpTo(replying.id)}
                  className="min-w-0 flex-1 rounded-[8px] border-l-4 border-[var(--link)] bg-surface px-3 py-1.5 text-left"
                >
                  <span className="block text-[12px] font-medium text-[var(--link)]">Replying to {replying.name}</span>
                  <span className="block truncate text-[13px] text-text-2">{replying.text}</span>
                </button>
                <button type="button" onClick={() => setReplyId(null)} aria-label="Cancel reply" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-icon hover:bg-surface">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
                    <path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
                  </svg>
                </button>
              </div>
            )}
            {attachment && (
              <AttachmentPreview file={attachment} onRemove={() => setAttachment(null)} />
            )}
            <form onSubmit={send} className={`flex shrink-0 items-end gap-2 p-2 sm:p-3 ${replying || attachment ? "" : "border-t border-divider"}`}>
              <input
                ref={fileInput}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  const problem = chatMediaPick(f);
                  if (problem) return setError(problem);
                  setError(null);
                  setAttachment(f);
                }}
              />
              <button type="button" onClick={() => fileInput.current?.click()} aria-label="Attach a picture, GIF or video" title="Attach a picture, GIF or video" className="grid h-10 w-9 shrink-0 place-items-center rounded-full text-icon hover:bg-hover" data-dm-attach>
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden>
                  <path d="M16.5 6v11.5a4 4 0 0 1-8 0V5a2.5 2.5 0 0 1 5 0v10.5a1 1 0 0 1-2 0V6H10v9.5a2.5 2.5 0 0 0 5 0V5a4 4 0 0 0-8 0v12.5a5.5 5.5 0 0 0 11 0V6h-1.5Z" />
                </svg>
              </button>
              <EmojiPicker
                onPick={(code) => setDraft((current) => (current && !/\s$/.test(current) ? current + " " + code : current + code))}
              />
              <span className="mb-1"><GifButton onAdd={(link) => setDraft((t) => `${t}${t && !/\s$/.test(t) ? " " : ""}${link}`.slice(0, DM_MAX))} onError={setError} /></span>
              <textarea
                ref={composer}
                value={draft}
                maxLength={DM_MAX}
                rows={1}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                  if (e.key === "Escape" && replyId) {
                    e.preventDefault();
                    setReplyId(null);
                  }
                }}
                placeholder={replying ? "Write a reply" : "Write a message"}
                aria-label="Message"
                data-dm-composer
                className="max-h-32 min-h-10 flex-1 resize-none rounded-[20px] border border-[var(--input-border)] bg-transparent px-4 py-2 text-[14px] text-text outline-none focus:border-[var(--focus)]"
              />
              <button type="submit" disabled={sending || (!draft.trim() && !attachment)} aria-label="Send" className="dm-send-button press grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--link)] text-white transition-transform hover:scale-[1.03] disabled:opacity-40">
                <SendIcon className="h-5 w-5" />
              </button>
            </form>
            {status && <p role="status" className="px-4 pb-2 text-[13px] text-text-2">{status}</p>}
            {error && <p role="alert" className="px-4 pb-2 text-[13px] text-[var(--error)]">{error}</p>}
          </>
        )}
      </section>
      {forwardMessage && (
        <div className="fixed inset-0 z-[120] grid place-items-center bg-black/60 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !forwarding) setForwardMessage(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="forward-message-title" className="anim-in w-full max-w-[420px] overflow-hidden rounded-2xl border border-divider bg-surface shadow-2xl">
            <header className="flex items-center justify-between border-b border-divider px-5 py-4">
              <div><h2 id="forward-message-title" className="text-[17px] font-semibold text-text">Forward message</h2><p className="mt-1 text-[12px] text-text-3">Choose a SlopTube user</p></div>
              <button type="button" onClick={() => setForwardMessage(null)} disabled={forwarding} aria-label="Close forward dialog" className="grid h-9 w-9 place-items-center rounded-full text-text-2 hover:bg-hover">×</button>
            </header>
            <div className="space-y-3 p-4">
              <p className="line-clamp-3 rounded-xl bg-[var(--hover)] px-3 py-2 text-[13px] text-text-2">{forwardMessage.body}</p>
              <input value={forwardQuery} onChange={(e) => setForwardQuery(e.target.value)} autoFocus placeholder="Search by username or name" aria-label="Find a user to forward to" className="h-11 w-full rounded-full border border-[var(--input-border)] bg-transparent px-4 text-[13px] text-text outline-none focus:border-[var(--link)]" />
              <div className="max-h-60 overflow-y-auto">
                {forwardPeople.map((person) => (
                  <button key={person.id} type="button" onClick={() => void forwardTo(person)} disabled={forwarding} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-hover disabled:opacity-50">
                    <Avatar name={person.display_name} url={person.avatar_url} size={38} />
                    <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold text-text">{person.display_name}</span><span className="block truncate text-[12px] text-text-2">@{person.username}</span></span>
                    <span className="text-[12px] font-semibold text-[var(--link)]">{forwarding ? "Sending…" : "Forward"}</span>
                  </button>
                ))}
                {forwardQuery.trim().length >= 2 && forwardPeople.length === 0 && <p className="px-2 py-4 text-center text-[12px] text-text-3">No users found.</p>}
                {forwardQuery.trim().length < 2 && <p className="px-2 py-4 text-center text-[12px] text-text-3">Type at least two characters to find someone.</p>}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}


/** Direct messages use the same publicly shared channel emoji library as video comments. */
export function MessagesView() {
  return (
    <EmojiProvider>
      <MessagesContent />
    </EmojiProvider>
  );
}

