"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Avatar } from "@/components/Avatar";
import { GifButton } from "@/components/GifButton";
import { LinkIcon, SearchIcon, SendIcon } from "@/components/icons";
import { EmojiPicker, EmojiProvider } from "@/components/emojis/EmojiContext";
import { supabase } from "@/integrations/supabase/client";
import { usePerms } from "@/lib/store/perms";
import { useSession } from "@/lib/store/session";
import { useChatDraft, useChatOutbox } from "@/lib/messages/chatOutbox";
import { uploadChatMedia, removeChatMedia } from "@/lib/messages/uploadChatMedia";
import { ChatOutboxStatus } from "@/components/messages/ChatOutboxStatus";
import { usePresence, type GroupPresence } from "@/lib/messages/usePresence";
import { canSendGroupMedia, chatMediaPick, groupErrorText, mentionQuery, replySnippet } from "@/lib/messages/rules";
import { parseUtc, timeAgo } from "@/lib/watch/format";
import { GroupMessage, type GroupMsg as Msg, type GroupQuote } from "./GroupMessage";
import { TypingIndicator } from "@/components/messages/TypingIndicator";
import { AttachmentPreview } from "@/components/messages/AttachmentPreview";

type Group = { id: string; name: string; avatar_path: string | null; theme_color: string; owner_id: string | null; kind: "user" | "global_all" | "global_slop_plus"; is_public: boolean; description: string };
type Member = { user_id: string; role: string; profile: { username: string; display_name: string } | null };
type Listed = { id: string; name: string; avatar_path: string | null; theme_color: string; description: string; members: number; joined: boolean };

const field = "block w-full rounded-[4px] border border-[var(--input-border)] bg-transparent px-3 py-2 text-[14px] text-text outline-none focus:border-[var(--focus)]";
const groupPicture = (path: string | null, name?: string) => {
  if (path) return `/api/public/images/group-avatars/${path}`;
  const label = name?.trim().toLowerCase();
  if (label === "slop+ lounge") return "/lounges/slop-plus.svg";
  if (label === "staff lounge") return "/lounges/staff.svg";
  return null;
};
const KIND_NOTE: Record<Group["kind"], string> = { user: "Group", global_all: "Official · everyone", global_slop_plus: "Official · Slop+ members" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MEDIA_LOCKED = "Only Slop+ members can send pictures, videos and GIFs in this chat.";

function GroupsContent() {
  const user = useSession((s) => s.user);
  const loaded = useSession((s) => s.loaded);
  const isAdmin = usePerms((s) => s.forUser === (user?.id ?? null) && s.isAdmin);
  const loadPerms = usePerms((s) => s.load);
  const router = useRouter();
  const params = useSearchParams();
  const g = params.get("g");
  const openId = g && UUID.test(g) ? g : null;
  const scope = user && openId ? `group:${user.id}:${openId}` : null;
  const { draft, setDraft, attachment, setAttachment, replyId, setReplyId, clearDraft } = useChatDraft(scope);
  const openRef = useRef<string | null>(openId);
  const mounted = useRef(false);
  openRef.current = openId;
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const inviteCode = params.get("invite");
  const browsing = params.get("browse") !== null;
  const setOpenId = (id: string | null) => router.push(id ? `/groups?g=${id}` : "/groups", { scroll: false });

  const [groups, setGroups] = useState<Group[] | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPublic, setNewPublic] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [joinInviteOpen, setJoinInviteOpen] = useState(false);
  const [joinInviteLink, setJoinInviteLink] = useState("");
  const [joiningInvite, setJoiningInvite] = useState(false);
  const [joinInviteError, setJoinInviteError] = useState<string | null>(null);
  const [acceptingInvite, setAcceptingInvite] = useState(false);
  const [settings, setSettings] = useState(false);
  const [edit, setEdit] = useState({ name: "", color: "#16a34a", description: "", is_public: false });
  const [addName, setAddName] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [slopPlus, setSlopPlus] = useState(false);
  const [groupSearch, setGroupSearch] = useState("");
  const [threadSearch, setThreadSearch] = useState("");
  const [showThreadSearch, setShowThreadSearch] = useState(false);
  const [invite, setInvite] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [listed, setListed] = useState<Listed[] | null>(null);
  const [browseQ, setBrowseQ] = useState("");
  const [preview, setPreview] = useState<Listed | null | "bad">(null);
  const [people, setPeople] = useState<{ username: string; display_name: string }[]>([]);
  const composer = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const thread = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadPerms(user?.id ?? null);
    if (!user) return setSlopPlus(false);
    void supabase.rpc("is_slop_plus", { _user_id: user.id }).then(({ data }) => setSlopPlus(Boolean(data)));
  }, [loadPerms, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadGroups = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase.from("group_chats").select("id, name, avatar_path, theme_color, owner_id, kind, is_public, description").order("kind").order("created_at");
    const list = (data ?? []) as Group[];
    list.sort((a, b) => Number(a.kind === "user") - Number(b.kind === "user"));
    setGroups(list);
  }, [user]);
  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  const group = groups?.find((x) => x.id === openId) ?? null;

  const loadChat = useCallback(async () => {
    if (!openId) return;
    const [m, mem] = await Promise.all([
      supabase
        .from("group_chat_messages")
        .select("id, body, created_at, sender_id, deleted_at, edited_at, reactions, reply_to, media_path, media_type, sender:profiles!group_chat_messages_sender_id_fkey(username, display_name, avatar_url)")
        .eq("group_id", openId)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase.from("group_chat_members").select("user_id, role, profile:profiles!group_chat_members_user_id_fkey(username, display_name)").eq("group_id", openId),
    ]);
    if (openRef.current !== openId) return;
    setMsgs(((m.data ?? []) as unknown as Msg[]).reverse());
    setMembers((mem.data ?? []) as unknown as Member[]);
  }, [openId]);

  useEffect(() => {
    setMsgs([]);
    setSettings(false);
    setActiveId(null);
    setInvite(null);
    setNote(null);
    setThreadSearch("");
    setShowThreadSearch(false);
    void loadChat();
    const t = setInterval(() => void loadChat(), 5000);
    return () => clearInterval(t);
  }, [loadChat]);
  useEffect(() => {
    const list = thread.current;
    if (!list) return;
    list.scrollTop = list.scrollHeight;
  }, [msgs.length]);

  // Invite link: show what the link leads to before joining.
  useEffect(() => {
    if (!inviteCode || !user) {
      setPreview(null);
      return;
    }
    let active = true;
    setPreview(null);
    void supabase.rpc("group_invite_preview", { p_code: inviteCode }).then(({ data, error }) => {
      if (active) setPreview(error ? "bad" : ((data ?? []) as Listed[])[0] ?? "bad");
    });
    return () => {
      active = false;
    };
  }, [inviteCode, user]);

  // Browse: groups whose owners listed them.
  useEffect(() => {
    if (!browsing || !user) return;
    const t = setTimeout(() => void supabase.rpc("group_browse", { p_q: browseQ }).then(({ data }) => setListed((data ?? []) as Listed[])), 200);
    return () => clearTimeout(t);
  }, [browsing, browseQ, user]);

  const presence = usePresence<GroupPresence>(group ? `group:${group.id}` : null, draft);
  const myRole = members.find((m) => m.user_id === user?.id)?.role;
  const canManage = Boolean(group && user && (isAdmin || (group.kind === "user" && (group.owner_id === user.id || myRole === "owner" || myRole === "admin"))));
  const mediaOk = group ? canSendGroupMedia(group.kind, { slopPlus, admin: isAdmin }) : false;

  // @ping suggestions while typing a name.
  const pingQ = mentionQuery(draft);
  useEffect(() => {
    if (pingQ === null || !group) return setPeople([]);
    if (group.kind === "user") {
      const list = members.flatMap((m) => (m.profile && m.user_id !== user?.id && m.profile.username.startsWith(pingQ) ? [m.profile] : []));
      return setPeople([...(canManage && "everyone".startsWith(pingQ) ? [{ username: "everyone", display_name: "Notify the whole group" }] : []), ...list].slice(0, 6));
    }
    if (pingQ.length < 2) return setPeople([]);
    const t = setTimeout(async () => {
      const { data } = await supabase.from("profiles").select("username, display_name").ilike("username", `${pingQ}%`).eq("onboarded", true).limit(6);
      setPeople((data ?? []) as { username: string; display_name: string }[]);
    }, 200);
    return () => clearTimeout(t);
  }, [pingQ, group?.id, members.length]); // eslint-disable-line react-hooks/exhaustive-deps

  async function create(e: FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (creating) return;
    if (!user) return setNote("Sign in to create a group.");
    if (!name) return setNote("Enter a group name to create your group.");

    setNote(null);
    setCreating(true);
    const { data, error } = await supabase.rpc("group_create", { p_name: name, p_public: newPublic, p_description: newDescription.trim() });
    setCreating(false);
    if (error || !data) return setNote(error ? groupErrorText(error.message).replace("That didn't work. Try again.", "The group could not be created. Try again.") : "The group could not be created. Try again.");
    // Use SlopTube green for new groups; members can still customise it later.
    await supabase.from("group_chats").update({ theme_color: "#16a34a", updated_at: new Date().toISOString() }).eq("id", data as string);
    setNewName("");
    setNewDescription("");
    setNewPublic(false);
    setCreateOpen(false);
    setNote(null);
    await loadGroups();
    setOpenId(data as string);
  }

  async function join(call: PromiseLike<{ data: unknown; error: { message: string } | null }>) {
    const { data, error } = await call;
    if (error || !data) return setNote(groupErrorText(error?.message ?? ""));
    setNote(null);
    await loadGroups();
    setOpenId(data as string);
  }

  function closeJoinInvite() {
    if (joiningInvite) return;
    setJoinInviteOpen(false);
    setJoinInviteLink("");
    setJoinInviteError(null);
  }

  function getInviteCode(value: string): string | null {
    const text = value.trim();
    if (!text) return null;
    const looksLikeLink = /^https?:\/\//i.test(text) || text.startsWith("/") || text.startsWith("?") || /[?&]invite=/i.test(text);
    if (!looksLikeLink) return text;
    try {
      const url = new URL(text.startsWith("?") ? `/groups${text}` : text, window.location.origin);
      if (url.pathname.replace(/\/+$/, "") !== "/groups") return null;
      return url.searchParams.get("invite")?.trim() || null;
    } catch {
      return null;
    }
  }

  async function joinFromInviteLink(e: FormEvent) {
    e.preventDefault();
    if (joiningInvite) return;
    const code = getInviteCode(joinInviteLink);
    if (!code) return setJoinInviteError("Paste a valid Sloptube group invite link or code.");

    setJoiningInvite(true);
    setJoinInviteError(null);
    const { data, error } = await supabase.rpc("group_join", { p_code: code });
    setJoiningInvite(false);
    if (error || !data) return setJoinInviteError(groupErrorText(error?.message ?? ""));

    setJoinInviteOpen(false);
    setJoinInviteLink("");
    setJoinInviteError(null);
    setNote(null);
    await loadGroups();
    setOpenId(data as string);
  }

  async function pasteInviteLink() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) return setJoinInviteError("Your clipboard is empty. Paste the invite link into the field.");
      setJoinInviteLink(text.trim());
      setJoinInviteError(null);
    } catch {
      setJoinInviteError("Clipboard access is unavailable. Paste the invite link into the field.");
    }
  }

  function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!user || !group || !scope || (!body && !attachment)) return;
    clearDraft();
    setNote(null);
    useChatOutbox.getState().enqueue(scope, body || attachment?.name || "Message", async (report) => {
      const media = await uploadChatMedia(attachment, "group-media", `${group.id}/${user.id}`, report);
      try {
        report("Sending...");
        const { error } = await supabase.from("group_chat_messages").insert({ group_id: group.id, sender_id: user.id, body, reply_to: replyId, ...(media ?? {}) });
        if (error) {
          const text = groupErrorText(error.message);
          throw new Error(text.startsWith("That didn't work") ? "The message didn't send. Try again." : text);
        }
        if (mounted.current && openRef.current === group.id) void loadChat();
      } catch (error) {
        removeChatMedia("group-media", media);
        throw error;
      }
    });
  }

  const byId = new Map(msgs.map((x) => [x.id, x]));
  const quoteFor = (id: string | null): GroupQuote | null => {
    if (!id) return null;
    const o = byId.get(id);
    if (!o) return { id, name: "Earlier message", text: "This message is further back in the chat.", found: false };
    return { id, name: o.sender_id === user?.id ? "You" : o.sender?.display_name || o.sender?.username || "User", text: replySnippet(o.body || (o.media_path ? "Attachment" : ""), Boolean(o.deleted_at)), found: true };
  };
  const replying = quoteFor(replyId);
  const searchTerm = threadSearch.trim().toLowerCase();
  const matchingMsgs = msgs.filter((m) =>
    !searchTerm || `${m.body} ${m.sender?.username ?? ""} ${m.sender?.display_name ?? ""}`.toLowerCase().includes(searchTerm),
  );
  const visibleGroups = groups?.filter((x) => x.name.toLowerCase().includes(groupSearch.trim().toLowerCase()));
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
  const onGroupItemClick = (id: string) => setOpenId(id);
  const addToDraft = (piece: string) => setDraft((t) => `${t}${t && !/\s$/.test(t) ? " " : ""}${piece}`.slice(0, 2000));

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    if (!group) return;
    const { error } = await supabase
      .from("group_chats")
      .update({ name: edit.name.trim() || group.name, theme_color: edit.color, ...(group.kind === "user" ? { description: edit.description.trim().slice(0, 300), is_public: edit.is_public } : {}), updated_at: new Date().toISOString() })
      .eq("id", group.id);
    setNote(error ? "The group could not be saved." : null);
    void loadGroups();
  }

  async function loadInvite(reset = false) {
    if (!group) return;
    const { data, error } = await supabase.rpc("group_invite_code", { p_group: group.id, p_reset: reset });
    if (error || !data) return setNote(groupErrorText(error?.message ?? ""));
    setInvite(`${window.location.origin}/groups?invite=${data as string}`);
    setCopied(false);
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
    const next = inviteCode ? `/groups?invite=${inviteCode}` : "/groups";
    return (
      <div className="px-6 py-16 text-center">
        <h1 className="text-[20px] font-medium text-text">Group chats</h1>
        <p className="mt-2 text-[14px] text-text-2">{inviteCode ? "Sign in to join this group." : "Sign in to join the community chat and make your own groups."}</p>
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="btn-blue mt-4 inline-flex">
          Sign in
        </Link>
      </div>
    );
  }

  if (inviteCode) {
    return (
      <main className="relative isolate flex min-h-[calc(100dvh-56px)] w-full items-center justify-center overflow-hidden bg-surface px-4 py-16" data-group-invite-page>
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(59,130,246,.14),_transparent_65%)]" />
          <span className="absolute -left-24 top-1/4 h-72 w-72 rounded-full bg-[var(--link)] opacity-[.04] blur-3xl" />
          <span className="absolute -bottom-16 -right-20 h-72 w-72 rounded-full bg-violet-500 opacity-[.05] blur-3xl" />
        </div>
        <Link href="/groups" className="absolute left-4 top-4 z-20 inline-flex items-center gap-2 rounded-full border border-divider bg-surface/80 px-3 py-2 text-[13px] font-medium text-text-2 shadow-sm backdrop-blur transition-[background-color,color,transform] hover:-translate-x-0.5 hover:bg-hover hover:text-text sm:left-7 sm:top-6">
          <span aria-hidden>←</span> Back to groups
        </Link>
        <div className="relative z-10 m-auto w-full max-w-[480px]">
          <div className="anim-in mb-5 text-center">
            <span className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-[var(--hover)] text-[var(--link)] shadow-sm">
              <LinkIcon className="h-5 w-5" />
            </span>
            <p className="text-[11px] font-bold uppercase tracking-[.16em] text-text-3">Group invitation</p>
            <h2 className="mt-1 text-[24px] font-semibold tracking-[-.03em] text-text">You've been invited</h2>
            <p className="mt-1 text-[13px] text-text-2">Join the conversation and meet the group.</p>
          </div>
          {preview === null && (
            <div className="anim-in overflow-hidden rounded-2xl border border-divider bg-surface shadow-xl" aria-live="polite">
              <div className="h-24 animate-pulse bg-[var(--hover)]" />
              <div className="space-y-3 px-5 pb-5 pt-4">
                <div className="mx-auto h-5 w-40 animate-pulse rounded bg-[var(--hover)]" />
                <div className="mx-auto h-3 w-24 animate-pulse rounded bg-[var(--hover)]" />
                <div className="h-10 animate-pulse rounded-lg bg-[var(--hover)]" />
              </div>
              <span className="sr-only">Loading invite details...</span>
            </div>
          )}
          {preview === "bad" && (
            <div className="anim-in rounded-2xl border border-divider bg-surface p-6 text-center shadow-xl" data-group-invite-invalid>
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--hover)] text-text-3">
                <LinkIcon className="h-6 w-6 rotate-[-24deg]" />
              </span>
              <h3 className="mt-4 text-[17px] font-semibold text-text">Invite unavailable</h3>
              <p className="mx-auto mt-1 max-w-[320px] text-[13px] leading-5 text-text-2">This invite link may have expired or been reset. Ask a group member to send you a new one.</p>
              <Link href="/groups" className="btn-blue mt-5 inline-flex w-full justify-center">Back to groups</Link>
            </div>
          )}
          {preview && preview !== "bad" && (
            <div className="anim-in overflow-hidden rounded-2xl border border-divider bg-surface shadow-xl transition-transform duration-200 hover:-translate-y-0.5" data-group-invite-preview>
              <div className="relative h-24 overflow-hidden bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500">
                <span aria-hidden className="absolute -right-5 -top-12 h-36 w-36 rounded-full border-[20px] border-white/10" />
                <span aria-hidden className="absolute -bottom-12 left-12 h-28 w-28 rounded-full bg-white/10 blur-xl" />
                <span className="absolute left-4 top-4 rounded-full border border-white/20 bg-black/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.12em] text-white backdrop-blur-sm">You're invited</span>
              </div>
              <div className="relative px-5 pb-5 text-center">
                <div className="-mt-10 flex justify-center">
                  <span className="grid h-[84px] w-[84px] place-items-center rounded-full border-[5px] border-surface shadow-lg" style={{ backgroundColor: preview.theme_color }}>
                    <Avatar name={preview.name} url={groupPicture(preview.avatar_path, preview.name)} size={72} />
                  </span>
                </div>
                <p className="mt-3 text-[10px] font-bold uppercase tracking-[.16em] text-text-3">You've been invited to</p>
                <h3 className="mt-1 truncate text-[21px] font-semibold tracking-[-.02em] text-text">{preview.name}</h3>
                <p className="mx-auto mt-1 min-h-[20px] max-w-[360px] text-[13px] leading-5 text-text-2">{preview.description || "Come say hi and join the conversation."}</p>
                <div className="mx-auto mt-4 inline-flex items-center gap-2 rounded-full border border-divider bg-[var(--hover)] px-3 py-1.5 text-[12px] text-text-2">
                  <span aria-hidden className="h-2 w-2 rounded-full bg-emerald-400" />
                  <span className="font-semibold text-text">{preview.members}</span> {preview.members === 1 ? "member" : "members"}
                </div>
                {note && <p role="alert" className="mt-4 text-[13px] text-[var(--error)]">{note}</p>}
                {preview.joined ? (
                  <button type="button" onClick={() => setOpenId(preview.id)} className="btn-blue mt-5 flex w-full justify-center">Open group</button>
                ) : (
                  <button
                    type="button"
                    disabled={acceptingInvite}
                    onClick={() => {
                      if (acceptingInvite) return;
                      setAcceptingInvite(true);
                      void join(supabase.rpc("group_join", { p_code: inviteCode })).finally(() => setAcceptingInvite(false));
                    }}
                    className="btn-blue mt-5 flex w-full justify-center transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[.98] disabled:cursor-wait disabled:opacity-70"
                  >
                    {acceptingInvite ? "Joining..." : "Accept invite"}
                  </button>
                )}
                <Link href="/groups" className="mt-4 inline-block text-[13px] font-medium text-[var(--link)] transition-opacity hover:opacity-75">Back to groups</Link>
              </div>
            </div>
          )}
        </div>
      </main>
    );
  }

  const side = !group && !browsing && !inviteCode;
  const typing = presence?.typing ?? [];
  const groupCard = (x: Listed, action: React.ReactNode) => (
    <div key={x.id} className="flex items-center gap-3 rounded-[12px] border border-divider p-3" data-group-listed={x.name}>
      <Avatar name={x.name} url={groupPicture(x.avatar_path, x.name)} size={44} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium text-text">{x.name}</span>
        <span className="block text-[12px] text-text-2">{x.members} {x.members === 1 ? "member" : "members"}</span>
        {x.description && <span className="mt-0.5 line-clamp-2 block text-[13px] text-text-2">{x.description}</span>}
      </span>
      {action}
    </div>
  );

  return (
    <div className="group-messages-shell mx-auto flex h-[calc(100dvh-56px)] max-w-[1100px] overflow-hidden bg-surface sm:my-4 sm:h-[calc(100dvh-88px)] sm:rounded-[12px] sm:border sm:border-divider" data-groups>
      <aside className={`${side ? "flex" : "hidden sm:flex"} w-full shrink-0 flex-col border-divider sm:w-[320px] sm:border-r`}>
        <div className="flex h-14 items-center justify-between border-b border-divider px-4">
          <h1 className="text-[18px] font-medium text-text">Group chats</h1>
          <Link href="/messages" className="rounded-full px-3 py-1.5 text-[12px] font-semibold text-[var(--link)] transition-colors hover:bg-hover">
            Direct messages
          </Link>
        </div>
        <div className="space-y-2 border-b border-divider p-3">
          <button
            type="button"
            onClick={() => {
              setNote(null);
              setCreateOpen(true);
            }}
            className="btn-blue w-full transition-transform duration-200 hover:-translate-y-0.5 active:scale-[.98]"
            data-create-group
          >
            Create
          </button>
          <button
            type="button"
            onClick={() => {
              setJoinInviteLink("");
              setJoinInviteError(null);
              setJoinInviteOpen(true);
            }}
            className="group flex w-full items-center justify-center gap-2 rounded-lg border border-divider bg-[var(--hover)] px-3 py-2.5 text-[13px] font-semibold text-text-2 transition-[background-color,border-color,transform,color] duration-200 hover:-translate-y-0.5 hover:border-[var(--link)] hover:bg-active hover:text-[var(--link)] active:translate-y-0 active:scale-[.98]"
            data-group-join-invite-open
          >
            <LinkIcon className="h-4 w-4 transition-transform duration-200 group-hover:rotate-[-12deg] group-hover:scale-110" />
            Join with invite link
          </button>
        </div>
        <Link href="/groups?browse" className={`flex items-center gap-3 border-b border-divider px-4 py-3 text-[14px] font-medium text-[var(--link)] hover:bg-hover ${browsing ? "bg-active" : ""}`} data-group-browse>
          🔎 Browse groups
        </Link>
        <div className="border-b border-divider px-3 py-3">
          <label className="relative block">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-3" />
            <input
              value={groupSearch}
              onChange={(e) => setGroupSearch(e.target.value)}
              placeholder="Search groups"
              aria-label="Search group chats"
              className="block h-10 w-full rounded-full border border-[var(--input-border)] bg-[var(--hover)] pl-9 pr-4 text-[13px] text-text outline-none transition-[border-color,box-shadow] placeholder:text-text-3 focus:border-[var(--link)] focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--link)_12%,transparent)]"
              data-group-list-search
            />
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {groups === null && <p className="px-4 py-4 text-[13px] text-text-2">Loading...</p>}
          {groups?.length === 0 && !groupSearch.trim() && <p className="px-4 py-5 text-center text-[13px] text-text-3">No group chats yet. Browse groups to find one.</p>}
          {groups && visibleGroups?.length === 0 && groupSearch.trim() && <p className="px-4 py-5 text-center text-[13px] text-text-3">No groups match that search.</p>}
          {visibleGroups?.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => onGroupItemClick(x.id)}
              data-group={x.kind}
              data-group-list-item
              className={`group origin-left flex w-full items-center gap-3 px-4 py-3 text-left transition-[background-color,transform,translate,scale,box-shadow] duration-200 ease-out hover:translate-x-1 hover:scale-[1.01] hover:bg-hover hover:shadow-[0_8px_18px_-16px_rgba(0,0,0,.65)] ${x.id === openId ? "bg-active" : ""}`}
            >
              <Avatar name={x.name} url={groupPicture(x.avatar_path, x.name)} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium text-text">{x.name}</span>
                <span className="block text-[12px] text-text-2">{x.kind === "user" ? (x.is_public ? "Group · listed" : "Group · invite only") : KIND_NOTE[x.kind]}</span>
              </span>
              <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: x.theme_color }} />
            </button>
          ))}
          <p className="px-4 py-4 text-[12px] leading-[18px] text-text-3">
            The Slop+ Lounge shows here for <Link href="/slop-plus" className="text-[var(--link)]">Slop+</Link> members.
          </p>
        </div>
      </aside>
      <section className={`${side ? "hidden sm:flex" : "flex"} min-w-0 flex-1 flex-col`}>
        {browsing ? (
          <div className="flex min-h-0 flex-1 flex-col" data-group-browser>
            <header className="flex h-14 shrink-0 items-center gap-3 border-b border-divider px-2 sm:px-4">
              <Link href="/groups" aria-label="Back to groups" className="grid h-10 w-10 place-items-center rounded-full text-[20px] text-icon hover:bg-hover sm:hidden">←</Link>
              <h2 className="text-[16px] font-medium text-text">Browse groups</h2>
            </header>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
              <input value={browseQ} onChange={(e) => setBrowseQ(e.target.value)} placeholder="Search groups" aria-label="Search groups" className={`${field} rounded-full`} />
              {listed === null && <p className="py-6 text-center text-[13px] text-text-2">Loading...</p>}
              {listed?.length === 0 && <p className="py-6 text-center text-[13px] text-text-2">No listed groups yet. Make one and tick "List it in Browse groups".</p>}
              {listed?.map((x) =>
                groupCard(
                  x,
                  x.joined ? (
                    <button type="button" onClick={() => setOpenId(x.id)} className="btn-text shrink-0">Open</button>
                  ) : (
                    <button type="button" onClick={() => void join(supabase.rpc("group_join_public", { p_group: x.id }))} className="btn-blue shrink-0">Join</button>
                  ),
                ),
              )}
              {note && <p role="alert" className="text-[13px] text-[var(--error)]">{note}</p>}
            </div>
          </div>
        ) : !group ? (
          <p className="m-auto px-6 text-center text-[14px] text-text-2">Pick a group, make a new one, or browse groups.</p>
        ) : (
          <>
            <header className="flex h-14 shrink-0 items-center gap-2 border-b-2 px-2 sm:gap-3 sm:px-4" style={{ borderColor: group.theme_color }}>
              <button type="button" onClick={() => setOpenId(null)} aria-label="Back to groups" className="grid h-10 w-10 place-items-center rounded-full text-[20px] text-icon hover:bg-hover sm:hidden">
                ←
              </button>
              <Avatar name={group.name} url={groupPicture(group.avatar_path, group.name)} size={32} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium text-text">{group.name}</span>
                <span className="block truncate text-[12px] text-text-2" data-group-status>
                  {typing.length > 0 ? (
                    <TypingIndicator label={[typing.slice(0, 2).join(", "), typing.length > 2 ? "and others" : ""].filter(Boolean).join(" ")} />
                  ) : (
                    <>
                      {group.kind === "user" ? `${members.length} members` : KIND_NOTE[group.kind]}
                      {group.kind === "user" && presence && presence.online > 0 && <span className="text-[#22c55e]"> · {presence.online} online</span>}
                    </>
                  )}
                </span>
              </span>
              {!settings && (
                <button
                  type="button"
                  onClick={() => setShowThreadSearch((value) => !value)}
                  aria-pressed={showThreadSearch}
                  aria-label="Search loaded messages"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-icon transition-[background-color,scale] duration-200 hover:scale-110 hover:bg-hover"
                  data-group-search-toggle
                >
                  <SearchIcon className="h-5 w-5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setEdit({ name: group.name, color: group.theme_color, description: group.description, is_public: group.is_public });
                  setMemberSearch("");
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
                    {group.kind === "user" && (
                      <>
                        <label className="block text-[13px] text-text-2">
                          About this group
                          <input value={edit.description} maxLength={300} onChange={(e) => setEdit({ ...edit, description: e.target.value })} className={`${field} mt-1`} />
                        </label>
                        <label className="flex items-center gap-2 text-[13px] text-text">
                          <input type="checkbox" checked={edit.is_public} onChange={(e) => setEdit({ ...edit, is_public: e.target.checked })} />
                          List this group in Browse groups (anyone can join)
                        </label>
                      </>
                    )}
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
                {group.kind === "user" && canManage && (
                  <div data-group-invite-box>
                    <h2 className="text-[15px] font-medium text-text">Invite link</h2>
                    <p className="mt-1 text-[13px] text-text-2">Anyone with this link can join. Reset it to stop the old link working.</p>
                    {invite ? (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <input readOnly value={invite} aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} className={`${field} min-w-0 flex-1`} />
                        <button type="button" className="btn-blue shrink-0" onClick={() => void navigator.clipboard?.writeText(invite).then(() => setCopied(true))}>
                          {copied ? "Copied" : "Copy"}
                        </button>
                        <button type="button" className="btn-text shrink-0" onClick={() => void loadInvite(true)}>
                          Reset
                        </button>
                      </div>
                    ) : (
                      <button type="button" className="btn-blue mt-2" onClick={() => void loadInvite()}>
                        Show invite link
                      </button>
                    )}
                  </div>
                )}
                {(group.kind === "user" || members.length > 0) && (
                  <div>
                    <h2 className="text-[15px] font-medium text-text">Members ({members.length})</h2>
                    <input aria-label="Search group members" placeholder="Search members" value={memberSearch} onChange={(e) => setMemberSearch(e.target.value)} className={`${field} mt-2`} />
                    <div className="mt-2 space-y-1">
                      {members.filter((m) => `${m.profile?.display_name ?? ""} ${m.profile?.username ?? ""} ${m.role}`.toLowerCase().includes(memberSearch.trim().replace(/^@/, "").toLowerCase())).map((m) => (
                        <p key={m.user_id} className="flex items-center gap-2 text-[14px] text-text">
                          <span className="min-w-0 flex-1 truncate">
                            {m.profile?.display_name || m.profile?.username} <span className="text-text-2">@{m.profile?.username}</span>
                            {m.role !== "member" && <span className="ml-1 text-[11px] uppercase text-text-3">{m.role}</span>}
                          </span>
                          {group.kind === "user" && (m.user_id === user?.id ? m.role !== "owner" : canManage && m.role !== "owner") && (
                            <button type="button" onClick={() => void removeMember(m)} className="btn-text !px-2">
                              {m.user_id === user?.id ? "Leave" : "Remove"}
                            </button>
                          )}
                        </p>
                      ))}
                    </div>
                    {canManage && group.kind === "user" && (
                      <form onSubmit={addMember} className="mt-3 flex gap-2">
                        <input value={addName} onChange={(e) => setAddName(e.target.value)} placeholder="@username" aria-label="Add a member" className={field} />
                        <button type="submit" className="btn-blue shrink-0">
                          Add
                        </button>
                      </form>
                    )}
                    {canManage && group.kind === "user" && (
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
                {showThreadSearch && (
                  <div className="anim-in flex shrink-0 items-center gap-2 border-b border-divider px-3 py-2 sm:px-4" data-group-search>
                    <input
                      value={threadSearch}
                      onChange={(e) => setThreadSearch(e.target.value)}
                      placeholder="Search loaded messages"
                      aria-label="Search this group chat"
                      className="h-9 min-w-0 flex-1 rounded-full border border-[var(--input-border)] bg-[var(--hover)] px-4 text-[13px] text-text outline-none transition-[border-color,box-shadow] focus:border-[var(--link)] focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--link)_12%,transparent)]"
                    />
                    <span className="shrink-0 text-[11px] text-text-3">{matchingMsgs.length} found</span>
                    <button
                      type="button"
                      onClick={() => { setThreadSearch(""); setShowThreadSearch(false); }}
                      aria-label="Close group message search"
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-text-2 transition-[background-color,scale] hover:scale-110 hover:bg-hover"
                    >
                      ×
                    </button>
                  </div>
                )}
                <div ref={thread} className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-6" data-group-thread>
                  {msgs.length === 0 && <p className="py-10 text-center text-[13px] text-text-2">No messages yet. Say hi.</p>}
                  {msgs.length > 0 && matchingMsgs.length === 0 && searchTerm && <p className="py-5 text-center text-[13px] text-text-3">No loaded messages match your search.</p>}
                  {user && matchingMsgs.map((m, index) => {
                    const previous = matchingMsgs[index - 1];
                    const showTime = !previous || parseUtc(m.created_at) - parseUtc(previous.created_at) > 10 * 60_000;
                    return (
                      <div key={m.id} className="dm-message-entry">
                        {showTime && <p className="py-2 text-center text-[11px] text-text-3">{timeAgo(m.created_at)}</p>}
                        <GroupMessage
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
                      </div>
                    );
                  })}
                </div>
                {note && <p className="px-4 pb-1 text-[13px] text-[var(--error)]" role="alert">{note}</p>}
                <ChatOutboxStatus scope={scope} />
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
                {attachment && (
                  <AttachmentPreview file={attachment} onRemove={() => setAttachment(null)} />
                )}
                {people.length > 0 && (
                  <div className="shrink-0 border-t border-divider bg-surface py-1" role="listbox" aria-label="People to ping" data-ping-list>
                    {people.map((p) => (
                      <button
                        key={p.username}
                        type="button"
                        role="option"
                        aria-selected={false}
                        onClick={() => {
                          setDraft((t) => t.replace(/@[A-Za-z0-9_]{0,30}$/, `@${p.username} `));
                          composer.current?.focus();
                        }}
                        className="flex w-full items-baseline gap-2 px-4 py-1.5 text-left text-[14px] text-text hover:bg-hover"
                      >
                        <span className="font-medium">@{p.username}</span>
                        <span className="truncate text-[12px] text-text-2">{p.display_name}</span>
                      </button>
                    ))}
                  </div>
                )}
                <form onSubmit={send} className="flex shrink-0 items-end gap-2 border-t border-divider p-2 sm:p-3" data-group-composer>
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
                      if (problem) return setNote(problem);
                      setNote(null);
                      setAttachment(f);
                    }}
                  />
                  <button type="button" onClick={() => (mediaOk ? fileInput.current?.click() : setNote(MEDIA_LOCKED))} aria-label="Attach a picture or video" title={mediaOk ? "Attach a picture or video" : MEDIA_LOCKED} className={`grid h-10 w-9 shrink-0 place-items-center rounded-full text-icon transition-[background-color,scale] hover:scale-110 hover:bg-hover ${mediaOk ? "" : "opacity-50"}`} data-group-attach>
                    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden>
                      <path d="M16.5 6v11.5a4 4 0 0 1-8 0V5a2.5 2.5 0 0 1 5 0v10.5a1 1 0 0 1-2 0V6H10v9.5a2.5 2.5 0 0 0 5 0V5a4 4 0 0 0-8 0v12.5a5.5 5.5 0 0 0 11 0V6h-1.5Z" />
                    </svg>
                  </button>
                  <EmojiPicker onPick={addToDraft} />
                  <GifButton onAdd={addToDraft} onError={setNote} disabled={!mediaOk} disabledNote={MEDIA_LOCKED} />
                  <textarea
                    ref={composer}
                    value={draft}
                    maxLength={2000}
                    rows={1}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        e.currentTarget.form?.requestSubmit();
                      }
                      if (e.key === "Escape") setReplyId(null);
                    }}
                    placeholder={replying ? "Write a reply" : "Message (@ to ping someone)"}
                    aria-label="Message"
                    className="min-h-10 max-h-32 min-w-0 flex-1 resize-none rounded-[20px] border border-[var(--input-border)] bg-transparent px-4 py-2 text-[14px] text-text outline-none transition-[border-color,box-shadow] focus:border-[var(--focus)] focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--focus)_12%,transparent)]"
                  />
                  <button type="submit" aria-label="Send message" title="Send message" disabled={!draft.trim() && !attachment} className="dm-send-button press grid h-10 w-10 shrink-0 place-items-center rounded-full text-white disabled:opacity-40" style={{ backgroundColor: group.theme_color }} data-group-send>
                    <SendIcon className="h-5 w-5" />
                  </button>
                </form>
              </>
            )}
          </>
        )}
      </section>
      {createOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !creating) setCreateOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-group-title"
            className="dm-modal-enter w-full max-w-[440px] overflow-hidden rounded-2xl border border-divider bg-surface shadow-2xl"
            data-create-group-dialog
          >
            <header className="flex items-start justify-between gap-4 border-b border-divider p-4">
              <div>
                <h2 id="create-group-title" className="text-[18px] font-semibold text-text">Create a group</h2>
                <p className="mt-1 text-[13px] text-text-2">Start a space to chat with your community.</p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                disabled={creating}
                aria-label="Close create group dialog"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-text-2 hover:bg-hover disabled:opacity-50"
              >
                ✕
              </button>
            </header>
            <form onSubmit={create} className="space-y-4 p-4">
              <label className="block text-[13px] font-medium text-text-2">
                Group name
                <input
                  autoFocus
                  value={newName}
                  maxLength={60}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Gaming squad"
                  aria-label="Group name"
                  className={`${field} mt-1`}
                />
                <span className="mt-1 block text-[11px] text-text-3">{newName.trim().length}/60 characters</span>
              </label>
              <label className="block text-[13px] font-medium text-text-2">
                About this group <span className="font-normal">(optional)</span>
                <textarea
                  value={newDescription}
                  maxLength={300}
                  rows={3}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="What is this group about?"
                  className={`${field} mt-1 resize-y`}
                />
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-divider p-3">
                <input
                  type="checkbox"
                  checked={newPublic}
                  onChange={(e) => setNewPublic(e.target.checked)}
                  className="mt-0.5"
                />
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium text-text">List in Browse groups</span>
                  <span className="mt-0.5 block text-[12px] text-text-2">Anyone can discover and join this group. Leave unchecked for an invite-only group.</span>
                </span>
              </label>
              {note && <p role="alert" className="text-[13px] text-[var(--error)]">{note}</p>}
              <div className="flex justify-end gap-2 border-t border-divider pt-3">
                <button type="button" onClick={() => setCreateOpen(false)} disabled={creating} className="btn-text">
                  Cancel
                </button>
                <button type="submit" disabled={creating || !newName.trim()} className="btn-blue min-w-[112px]"
>
                  {creating ? "Creating..." : "Create group"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {joinInviteOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeJoinInvite();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="join-group-invite-title"
            className="dm-modal-enter w-full max-w-[440px] overflow-hidden rounded-2xl border border-divider bg-surface shadow-2xl"
            data-join-group-invite-dialog
          >
            <header className="flex items-start justify-between gap-4 border-b border-divider p-4">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--hover)] text-[var(--link)]">
                  <LinkIcon className="h-[18px] w-[18px]" />
                </span>
                <div>
                  <h2 id="join-group-invite-title" className="text-[18px] font-semibold text-text">Join a group</h2>
                  <p className="mt-1 text-[13px] text-text-2">Enter an invite link and we'll take you straight there.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeJoinInvite}
                disabled={joiningInvite}
                aria-label="Close join group dialog"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-text-2 transition-colors hover:bg-hover disabled:opacity-50"
              >
                ×
              </button>
            </header>
            <form onSubmit={joinFromInviteLink} className="space-y-4 p-4">
              <label htmlFor="group-invite-link" className="block text-[13px] font-medium text-text-2">Group invite link or code</label>
              <div className="flex gap-2">
                <input
                  id="group-invite-link"
                  autoFocus
                  value={joinInviteLink}
                  onChange={(e) => {
                    setJoinInviteLink(e.target.value);
                    setJoinInviteError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") closeJoinInvite();
                  }}
                  placeholder="https://sloptube.../groups?invite=..."
                  aria-label="Group invite link or code"
                  aria-invalid={Boolean(joinInviteError)}
                  className={`${field} min-w-0 flex-1 rounded-lg`}
                  data-group-invite-link-input
                />
                <button
                  type="button"
                  onClick={() => void pasteInviteLink()}
                  disabled={joiningInvite}
                  className="btn-text shrink-0 rounded-lg border border-divider px-3 transition-colors hover:bg-hover disabled:opacity-50"
                  data-group-invite-paste
                >
                  Paste
                </button>
              </div>
              <p className="text-[12px] text-text-3">You can paste a full Sloptube invite URL or just its invite code.</p>
              {joinInviteError && <p role="alert" className="text-[13px] text-[var(--error)]">{joinInviteError}</p>}
              <div className="flex justify-end gap-2 border-t border-divider pt-3">
                <button type="button" onClick={closeJoinInvite} disabled={joiningInvite} className="btn-text disabled:opacity-50">
                  Cancel
                </button>
                <button type="submit" disabled={joiningInvite || !joinInviteLink.trim()} className="btn-blue min-w-[126px] disabled:cursor-wait disabled:opacity-60">
                  {joiningInvite ? "Joining..." : "Join group"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

/** /groups: official community chats, groups people make, invite links and the browse list. */
export function GroupsView() {
  return (
    <EmojiProvider>
      <GroupsContent />
    </EmojiProvider>
  );
}

