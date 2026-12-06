"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Avatar } from "@/components/Avatar";
import { GifButton } from "@/components/GifButton";
import { EmojiPicker, EmojiProvider, EmojiText } from "@/components/emojis/EmojiContext";
import { supabase } from "@/integrations/supabase/client";
import { usePerms } from "@/lib/store/perms";
import { useSession } from "@/lib/store/session";
import { groupErrorText, replySnippet } from "@/lib/messages/rules";
import { GroupMessage, type GroupMsg as Msg, type GroupQuote } from "./GroupMessage";

type Group = { id: string; name: string; avatar_path: string | null; theme_color: string; owner_id: string | null; kind: "user" | "global_all" | "global_slop_plus" };
type Member = { user_id: string; role: string; profile: { username: string; display_name: string } | null };

const field = "block w-full rounded-[4px] border border-[var(--input-border)] bg-transparent px-3 py-2 text-[14px] text-text outline-none focus:border-[var(--focus)]";
const groupPicture = (path: string | null) => (path ? `/api/public/images/group-avatars/${path}` : null);
const KIND_NOTE: Record<Group["kind"], string> = { user: "Group", global_all: "Official · everyone", global_slop_plus: "Official · Slop+ members" };

function GroupsContent() {
  const user = useSession((s) => s.user);
  const loaded = useSession((s) => s.loaded);
  const isAdmin = usePerms((s) => s.forUser === (user?.id ?? null) && s.isAdmin);
  const loadPerms = usePerms((s) => s.load);
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [draft, setDraft] = useState("");
  const [newName, setNewName] = useState("");
  const [settings, setSettings] = useState(false);
  const [edit, setEdit] = useState({ name: "", color: "#1d9bf0" });
  const [addName, setAddName] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [replyId, setReplyId] = useState<string | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const composer = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadPerms(user?.id ?? null);
  }, [loadPerms, user?.id]);

  const loadGroups = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase.from("group_chats").select("id, name, avatar_path, theme_color, owner_id, kind").order("kind").order("created_at");
    const list = (data ?? []) as Group[];
    // Official chats first.
    list.sort((a, b) => Number(a.kind === "user") - Number(b.kind === "user"));
    setGroups(list);
  }, [user]);
  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  const group = groups?.find((g) => g.id === openId) ?? null;

  const loadChat = useCallback(async () => {
    if (!openId) return;
    const [m, mem] = await Promise.all([
      supabase
        .from("group_chat_messages")
        .select("id, body, created_at, sender_id, deleted_at, edited_at, reactions, reply_to, sender:profiles!group_chat_messages_sender_id_fkey(username, display_name, avatar_url)")
        .eq("group_id", openId)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase.from("group_chat_members").select("user_id, role, profile:profiles!group_chat_members_user_id_fkey(username, display_name)").eq("group_id", openId),
    ]);
    setMsgs(((m.data ?? []) as unknown as Msg[]).reverse());
    setMembers((mem.data ?? []) as unknown as Member[]);
  }, [openId]);

  useEffect(() => {
    setMsgs([]);
    setSettings(false);
    setReplyId(null);
    setActiveId(null);
    void loadChat();
    const t = setInterval(() => void loadChat(), 5000);
    return () => clearInterval(t);
  }, [loadChat]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs.length]);

  const myRole = members.find((m) => m.user_id === user?.id)?.role;
  const canManage = Boolean(group && user && (isAdmin || (group.kind === "user" && (group.owner_id === user.id || myRole === "owner" || myRole === "admin"))));

  async function create(e: FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!user || !name) return;
    const { data, error } = await supabase.from("group_chats").insert({ name, owner_id: user.id, kind: "user" }).select("id").single();
    if (error || !data) return setNote("The group could not be created.");
    await supabase.from("group_chat_members").insert({ group_id: data.id, user_id: user.id, role: "owner" });
    setNewName("");
    setNote(null);
    await loadGroups();
    setOpenId(data.id);
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!user || !group || !body) return;
    setDraft("");
    const { error } = await supabase.from("group_chat_messages").insert({ group_id: group.id, sender_id: user.id, body, reply_to: replyId });
    if (error) {
      setDraft(body);
      const text = groupErrorText(error.message);
      return setNote(text.startsWith("That didn't work") ? "The message didn't send. Try again." : text);
    }
    setNote(null);
    setReplyId(null);
    void loadChat();
  }

  const byId = new Map(msgs.map((x) => [x.id, x]));
  const quoteFor = (id: string | null): GroupQuote | null => {
    if (!id) return null;
    const o = byId.get(id);
    if (!o) return { id, name: "Earlier message", text: "This message is further back in the chat.", found: false };
    return { id, name: o.sender_id === user?.id ? "You" : o.sender?.display_name || o.sender?.username || "User", text: replySnippet(o.body, Boolean(o.deleted_at)), found: true };
  };
  const replying = quoteFor(replyId);
  const startReply = (id: string) => {
    setReplyId(id);
    setActiveId(null);
    requestAnimationFrame(() => composer.current?.focus());
  };
  const jumpTo = (id: string) => {
    document.getElementById(`gm-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    setHighlightId(id);
    window.setTimeout(() => setHighlightId((h) => (h === id ? null : h)), 1600);
  };

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    if (!group) return;
    const { error } = await supabase.from("group_chats").update({ name: edit.name.trim() || group.name, theme_color: edit.color, updated_at: new Date().toISOString() }).eq("id", group.id);
    setNote(error ? "The group could not be saved." : null);
    void loadGroups();
  }

  async function setPicture(file: File | undefined) {
    if (!file || !group || !user) return;
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : file.type === "image/gif" ? "gif" : file.type === "image/jpeg" ? "jpg" : null;
    if (!ext || file.size > 5 * 1024 * 1024) return setNote("Pick a PNG, JPG, WebP or GIF picture up to 5 MB.");
    const path = `${user.id}/${Date.now()}.${ext}`;
    const up = await supabase.storage.from("group-avatars").upload(path, file, { contentType: file.type });
    if (up.error) return setNote("The picture could not be uploaded.");
    const { error } = await supabase.from("group_chats").update({ avatar_path: path, updated_at: new Date().toISOString() }).eq("id", group.id);
    setNote(error ? "The picture could not be saved." : null);
    void loadGroups();
  }

  async function addMember(e: FormEvent) {
    e.preventDefault();
    const name = addName.trim().replace(/^@/, "").toLowerCase();
    if (!group || !name) return;
    const { data: p } = await supabase.from("profiles").select("id").eq("username", name).maybeSingle();
    if (!p) return setNote(`Nobody is called @${name}.`);
    const { error } = await supabase.from("group_chat_members").insert({ group_id: group.id, user_id: (p as { id: string }).id, role: "member" });
    if (error && error.code !== "23505") return setNote("Only the group's owner or admins can add people.");
    setAddName("");
    setNote(null);
    void loadChat();
  }

  async function removeMember(m: Member) {
    if (!group) return;
    await supabase.from("group_chat_members").delete().eq("group_id", group.id).eq("user_id", m.user_id);
    if (m.user_id === user?.id) {
      setOpenId(null);
      void loadGroups();
    } else void loadChat();
  }

  async function deleteGroup() {
    if (!group || !window.confirm(`Delete the group "${group.name}" and all its messages?`)) return;
    await supabase.from("group_chats").delete().eq("id", group.id);
    setOpenId(null);
    void loadGroups();
  }

  if (loaded && !user) {
    return (
      <div className="px-6 py-16 text-center">
        <h1 className="text-[20px] font-medium text-text">Group chats</h1>
        <p className="mt-2 text-[14px] text-text-2">Sign in to join the community chat and make your own groups.</p>
        <Link href="/login?next=/groups" className="btn-blue mt-4 inline-flex">
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-[calc(100dvh-56px)] max-w-[1100px] overflow-hidden bg-surface sm:my-4 sm:h-[calc(100dvh-88px)] sm:rounded-[12px] sm:border sm:border-divider" data-groups>
      <aside className={`${group ? "hidden sm:flex" : "flex"} w-full shrink-0 flex-col border-divider sm:w-[320px] sm:border-r`}>
        <div className="flex h-14 items-center justify-between border-b border-divider px-4">
          <h1 className="text-[18px] font-medium text-text">Group chats</h1>
          <Link href="/messages" className="text-[13px] text-[var(--link)]">
            Direct messages
          </Link>
        </div>
        <form onSubmit={create} className="flex gap-2 border-b border-divider p-3">
          <input value={newName} maxLength={60} onChange={(e) => setNewName(e.target.value)} placeholder="New group name" aria-label="New group name" className={field} />
          <button type="submit" disabled={!newName.trim()} className="btn-blue shrink-0">
            Create
          </button>
        </form>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {groups === null && <p className="px-4 py-4 text-[13px] text-text-2">Loading...</p>}
          {groups?.map((g) => (
            <button key={g.id} type="button" onClick={() => setOpenId(g.id)} data-group={g.kind} className={`flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-hover ${g.id === openId ? "bg-active" : ""}`}>
              <Avatar name={g.name} url={groupPicture(g.avatar_path)} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium text-text">{g.name}</span>
                <span className="block text-[12px] text-text-2">{KIND_NOTE[g.kind]}</span>
              </span>
              <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: g.theme_color }} />
            </button>
          ))}
          <p className="px-4 py-4 text-[12px] leading-[18px] text-text-3">
            The Slop+ Lounge shows here for <Link href="/slop-plus" className="text-[var(--link)]">Slop+</Link> members.
          </p>
        </div>
      </aside>
      <section className={`${group ? "flex" : "hidden sm:flex"} min-w-0 flex-1 flex-col`}>
        {!group ? (
          <p className="m-auto px-6 text-center text-[14px] text-text-2">Pick a group or make a new one.</p>
        ) : (
          <>
            <header className="flex h-14 shrink-0 items-center gap-3 border-b-2 px-2 sm:px-4" style={{ borderColor: group.theme_color }}>
              <button type="button" onClick={() => setOpenId(null)} aria-label="Back to groups" className="grid h-10 w-10 place-items-center rounded-full text-[20px] text-icon hover:bg-hover sm:hidden">
                ←
              </button>
              <Avatar name={group.name} url={groupPicture(group.avatar_path)} size={32} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium text-text">{group.name}</span>
                <span className="block text-[12px] text-text-2">{group.kind === "user" ? `${members.length} members` : KIND_NOTE[group.kind]}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setEdit({ name: group.name, color: group.theme_color });
                  setSettings((v) => !v);
                }}
                className="btn-text !px-2"
                data-group-settings
              >
                {settings ? "Back to chat" : canManage ? "Settings" : "Members"}
              </button>
            </header>
            {settings ? (
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
                {canManage && (
                  <form onSubmit={saveSettings} className="space-y-3">
                    <label className="block text-[13px] text-text-2">
                      Group name
                      <input value={edit.name} maxLength={60} onChange={(e) => setEdit({ ...edit, name: e.target.value })} className={`${field} mt-1`} />
                    </label>
                    <label className="block text-[13px] text-text-2">
                      Chat colour
                      <input type="color" value={edit.color} onChange={(e) => setEdit({ ...edit, color: e.target.value })} aria-label="Chat colour" className="mt-1 block h-9 w-14 cursor-pointer rounded-[4px] bg-transparent" />
                    </label>
                    <label className="block text-[13px] text-text-2">
                      Group picture
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => void setPicture(e.target.files?.[0])} className="mt-1 block text-[13px] text-text" />
                    </label>
                    <button type="submit" className="btn-blue">
                      Save
                    </button>
                  </form>
                )}
                {group.kind === "user" && (
                  <div>
                    <h2 className="text-[15px] font-medium text-text">Members</h2>
                    <div className="mt-2 space-y-1">
                      {members.map((m) => (
                        <p key={m.user_id} className="flex items-center gap-2 text-[14px] text-text">
                          <span className="min-w-0 flex-1 truncate">
                            {m.profile?.display_name || m.profile?.username} <span className="text-text-2">@{m.profile?.username}</span>
                            {m.role !== "member" && <span className="ml-1 text-[11px] uppercase text-text-3">{m.role}</span>}
                          </span>
                          {(m.user_id === user?.id ? m.role !== "owner" : canManage && m.role !== "owner") && (
                            <button type="button" onClick={() => void removeMember(m)} className="btn-text !px-2">
                              {m.user_id === user?.id ? "Leave" : "Remove"}
                            </button>
                          )}
                        </p>
                      ))}
                    </div>
                    {canManage && (
                      <form onSubmit={addMember} className="mt-3 flex gap-2">
                        <input value={addName} onChange={(e) => setAddName(e.target.value)} placeholder="@username" aria-label="Add a member" className={field} />
                        <button type="submit" className="btn-blue shrink-0">
                          Add
                        </button>
                      </form>
                    )}
                    {canManage && (
                      <button type="button" onClick={() => void deleteGroup()} className="btn-text mt-4 !px-0 !text-[var(--error)]">
                        Delete group
                      </button>
                    )}
                  </div>
                )}
                {note && <p className="text-[13px] text-[var(--error)]">{note}</p>}
              </div>
            ) : (
              <>
                <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-3 py-4 sm:px-6" data-group-thread>
                  {msgs.length === 0 && <p className="py-10 text-center text-[13px] text-text-2">No messages yet. Say hi.</p>}
                  {user &&
                    msgs.map((m) => (
                      <GroupMessage
                        key={m.id}
                        m={m}
                        me={user.id}
                        canManage={canManage}
                        color={group.theme_color}
                        quote={quoteFor(m.reply_to)}
                        highlight={highlightId === m.id}
                        active={activeId === m.id}
                        onToggle={() => setActiveId((a) => (a === m.id ? null : m.id))}
                        onReply={() => startReply(m.id)}
                        onJump={jumpTo}
                        onChanged={() => void loadChat()}
                        onError={setNote}
                      />
                    ))}
                  <div ref={end} />
                </div>
                {note && <p className="px-4 pb-1 text-[13px] text-[var(--error)]">{note}</p>}
                {replying && (
                  <div className="anim-in flex shrink-0 items-center gap-3 border-t border-divider bg-[var(--hover)] px-3 py-2 sm:px-4" data-group-replying>
                    <button type="button" onClick={() => replying.found && jumpTo(replying.id)} className="min-w-0 flex-1 rounded-[8px] border-l-4 bg-surface px-3 py-1.5 text-left" style={{ borderColor: group.theme_color }}>
                      <span className="block text-[12px] font-medium text-text">Replying to {replying.name}</span>
                      <span className="block truncate text-[13px] text-text-2">{replying.text}</span>
                    </button>
                    <button type="button" onClick={() => setReplyId(null)} aria-label="Cancel reply" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[18px] text-icon hover:bg-surface">
                      ×
                    </button>
                  </div>
                )}
                <form onSubmit={send} className="flex shrink-0 items-center gap-2 border-t border-divider p-3">
                  <EmojiPicker onPick={(code) => setDraft((t) => `${t}${t && !/\s$/.test(t) ? " " : ""}${code}`.slice(0, 2000))} />
                  <GifButton onAdd={(link) => setDraft((t) => `${t}${t && !/\s$/.test(t) ? " " : ""}${link}`.slice(0, 2000))} onError={setNote} />
                  <input ref={composer} value={draft} maxLength={2000} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setReplyId(null)} placeholder={replying ? "Write a reply" : "Message"} aria-label="Message" className={`${field} rounded-full`} />
                  <button type="submit" disabled={!draft.trim()} className="btn-blue shrink-0" style={{ backgroundColor: group.theme_color }}>
                    Send
                  </button>
                </form>
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}

/** /groups: official community chats and groups people make. */
export function GroupsView() {
  return (
    <EmojiProvider>
      <GroupsContent />
    </EmojiProvider>
  );
}
