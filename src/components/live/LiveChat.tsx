"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { StaffBadge } from "@/components/admin/RoleBadge";
import { Avatar } from "@/components/Avatar";
import { EmojiProvider, EmojiText } from "@/components/emojis/EmojiContext";
import { StyledName } from "@/components/StyledName";
import { supabase } from "@/integrations/supabase/client";
import { LIVE_CHAT_MAX, liveChatErrorText, liveChatProblem } from "@/lib/live/source";
import { usePerms } from "@/lib/store/perms";
import { useSession } from "@/lib/store/session";

type ChatMessage = {
  id: string;
  author_id: string;
  body: string;
  created_at: string;
  author: { username: string; display_name: string; avatar_url: string | null } | null;
};
const COLUMNS = "id, author_id, body, created_at, author:profiles!live_chat_messages_author_id_fkey(username, display_name, avatar_url)";

/** sloptube's own chat beside a live stream: anyone reads, signed-in people post while the stream is live. */
export function LiveChat({ streamId, ownerId, live }: { streamId: string; ownerId: string; live: boolean }) {
  const user = useSession((s) => s.user);
  const isAdmin = usePerms((s) => s.isAdmin);
  const perms = usePerms((s) => s.perms);
  const loadPerms = usePerms((s) => s.load);
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const canModerate = Boolean(user && (user.id === ownerId || isAdmin || perms?.has("manage_comments")));

  useEffect(() => {
    loadPerms(user?.id ?? null);
  }, [loadPerms, user?.id]);

  const load = useCallback(async () => {
    const { data } = await supabase.from("live_chat_messages").select(COLUMNS).eq("stream_id", streamId).order("created_at", { ascending: false }).limit(150);
    setMessages(((data ?? []) as unknown as ChatMessage[]).reverse());
  }, [streamId]);

  useEffect(() => {
    void load();
    const channel = supabase
      .channel(`live-chat-${streamId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "live_chat_messages", filter: `stream_id=eq.${streamId}` }, () => void load())
      .subscribe();
    // Also catches deleted messages and anything missed while the connection dropped.
    const t = setInterval(() => void load(), 8000);
    return () => {
      clearInterval(t);
      void supabase.removeChannel(channel);
    };
  }, [streamId, load]);

  const count = messages?.length ?? 0;
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!user || busy) return;
    const problem = liveChatProblem(draft);
    if (problem) return setNote(problem);
    setBusy(true);
    const { error } = await supabase.from("live_chat_messages").insert({ stream_id: streamId, author_id: user.id, body: draft.trim() });
    setBusy(false);
    if (error) return setNote(liveChatErrorText(error.message));
    setDraft("");
    setNote(null);
    void load();
  }
  async function remove(id: string) {
    setMessages((m) => (m ?? []).filter((x) => x.id !== id));
    await supabase.from("live_chat_messages").delete().eq("id", id);
  }

  return (
    <EmojiProvider>
      <aside className="flex h-[480px] flex-col overflow-hidden border border-divider bg-surface sm:rounded-xl lg:h-[calc(100dvh-120px)] lg:max-h-[760px]" data-live-chat>
        <h2 className="shrink-0 border-b border-divider px-4 py-3 text-[15px] font-medium text-text">Live chat</h2>
        <div ref={list} className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-3 py-3">
          {messages === null && <p className="text-[13px] text-text-2">Loading...</p>}
          {messages?.length === 0 && <p className="text-[13px] text-text-2">{live ? "No messages yet. Say hi!" : "Nobody chatted during this stream."}</p>}
          {messages?.map((m) => {
            const name = m.author?.display_name || m.author?.username || "User";
            return (
              <div key={m.id} className="group flex items-start gap-2 text-[13px] leading-5" data-live-chat-message>
                <Avatar name={name} url={m.author?.avatar_url ?? null} size={24} />
                <p className="min-w-0 flex-1 break-words text-text">
                  <span className={`mr-1.5 font-medium ${m.author_id === ownerId ? "rounded-full bg-[var(--sub-bg)] px-1.5 py-px" : "text-text-2"}`}>
                    <StyledName name={m.author?.username} text={name} />
                  </span>
                  <StaffBadge name={m.author?.username} /> <EmojiText text={m.body} />
                </p>
                {(canModerate || m.author_id === user?.id) && (
                  <button type="button" onClick={() => void remove(m.id)} aria-label="Delete message" className="shrink-0 rounded px-1 text-[12px] text-text-3 opacity-0 hover:text-[var(--error)] focus:opacity-100 group-hover:opacity-100">
                    ✕
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <div className="shrink-0 border-t border-divider p-3">
          {!live ? (
            <p className="text-center text-[13px] text-text-2">Chat closed when the stream ended.</p>
          ) : !user ? (
            <Link href={`/login?next=/live/${streamId}`} className="btn-blue flex w-full justify-center">
              Sign in to chat
            </Link>
          ) : (
            <form onSubmit={send} className="flex gap-2">
              <input
                value={draft}
                maxLength={LIVE_CHAT_MAX}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Chat..."
                aria-label="Chat message"
                className="min-w-0 flex-1 rounded-full border border-[var(--input-border)] bg-transparent px-4 py-2 text-[14px] text-text outline-none focus:border-[var(--focus)]"
                data-live-chat-input
              />
              <button type="submit" disabled={busy || !draft.trim()} className="btn-blue shrink-0 disabled:opacity-50">
                Send
              </button>
            </form>
          )}
          {note && (
            <p role="alert" className="mt-2 text-[12px] text-[var(--error)]">
              {note}
            </p>
          )}
        </div>
      </aside>
    </EmojiProvider>
  );
}
