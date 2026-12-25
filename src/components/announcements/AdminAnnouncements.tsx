"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { announcementMedia } from "@/lib/premium/rules";
import { ANNOUNCEMENT_COLUMNS, ANNOUNCEMENT_KINDS, BODY_MAX, KIND_LABEL, TITLE_MAX, announcementProblem, type Announcement, type AnnouncementKind } from "@/lib/announcements/rules";
import { useSession } from "@/lib/store/session";
import { AnnouncementCard } from "./AnnouncementList";

const field = "mt-1 block w-full rounded-[4px] border border-[var(--input-border)] bg-transparent px-3 py-2 text-[14px] text-text outline-none focus:border-[var(--focus)]";

function localDate(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** Admin > Announcements: post a site-wide message, hide or delete old ones. */
export function AdminAnnouncements() {
  const user = useSession((s) => s.user);
  const [rows, setRows] = useState<Announcement[] | null>(null);
  const [kind, setKind] = useState<AnnouncementKind>("updates");
  const [mode, setMode] = useState<"banner" | "overlay">("banner");
  const [file, setFile] = useState<File | null>(null);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [active, setActive] = useState(true);
  const [removeAttachment, setRemoveAttachment] = useState(false);
  const [startsAt, setStartsAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    const { data } = await supabase
      .from("announcements")
      .select(ANNOUNCEMENT_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(100);
    setRows((data ?? []) as Announcement[]);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  function resetForm() {
    setEditing(null);
    setKind("updates");
    setMode("banner");
    setFile(null);
    setActive(true);
    setRemoveAttachment(false);
    setStartsAt("");
    setExpiresAt("");
    setTitle("");
    setBody("");
    setLink("");
    if (fileInput.current) fileInput.current.value = "";
  }

  function edit(a: Announcement) {
    setEditing(a);
    setKind(a.kind);
    setMode(a.display_mode ?? "banner");
    setFile(null);
    setActive(a.active);
    setRemoveAttachment(false);
    setStartsAt(localDate(a.starts_at));
    setExpiresAt(localDate(a.expires_at));
    setTitle(a.title);
    setBody(a.body);
    setLink(a.link ?? "");
    setMessage(null);
    if (fileInput.current) fileInput.current.value = "";
    document.querySelector("[data-announcement-form]")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!user || busy) return;
    const problem = announcementProblem(title, body, link);
    if (problem) return setMessage({ ok: false, text: problem });
    const starts = startsAt ? new Date(startsAt) : null;
    const expires = expiresAt ? new Date(expiresAt) : null;
    if (starts && expires && expires <= starts) return setMessage({ ok: false, text: "The end time must be after the start time." });
    let media: { media_path: string; media_type: "image" | "video" } | null = null;
    setBusy(true);
    setMessage(null);
    if (file) {
      const check = announcementMedia(file);
      if (!check.ok) {
        setBusy(false);
        return setMessage({ ok: false, text: check.error });
      }
      const path = `${user.id}/${Date.now()}.${check.ext}`;
      const up = await supabase.storage.from("announcements").upload(path, file, { contentType: file.type });
      if (up.error) {
        setBusy(false);
        return setMessage({ ok: false, text: "The attachment could not be uploaded." });
      }
      media = { media_path: path, media_type: check.kind };
    }
    const values = {
      kind,
      title: title.trim(),
      body: body.trim(),
      link: link.trim() || null,
      active,
      display_mode: mode,
      starts_at: starts?.toISOString() ?? null,
      expires_at: expires?.toISOString() ?? null,
      ...(media ?? (editing && removeAttachment ? { media_path: null, media_type: null } : {})),
    };
    const { error } = editing
      ? await supabase.from("announcements").update(values).eq("id", editing.id)
      : await supabase.from("announcements").insert({ ...values, created_by: user.id });
    setBusy(false);
    if (error) {
      if (media) void supabase.storage.from("announcements").remove([media.media_path]);
      return setMessage({ ok: false, text: editing ? "The announcement could not be saved. Check your staff permission." : "Only staff with announcement permission can post announcements." });
    }
    const oldPath = editing?.media_path;
    if (oldPath && (media || removeAttachment)) void supabase.storage.from("announcements").remove([oldPath]);
    const wasEditing = Boolean(editing);
    resetForm();
    setMessage({ ok: true, text: wasEditing ? "Announcement updated." : starts && starts.getTime() > Date.now() ? "Scheduled. It shows from the start time." : mode === "overlay" ? "Posted. Everyone sees it as a pop-up until they close it." : "Posted. Everyone sees it at the top of the site." });
    void refresh();
  }

  async function toggle(a: Announcement) {
    const { error } = await supabase.from("announcements").update({ active: !a.active }).eq("id", a.id);
    if (error) setMessage({ ok: false, text: "The announcement status could not be changed." });
    void refresh();
  }

  async function remove(a: Announcement) {
    if (!window.confirm(`Delete "${a.title}"? This can't be undone.`)) return;
    const { error } = await supabase.from("announcements").delete().eq("id", a.id);
    if (error) return setMessage({ ok: false, text: "The announcement could not be deleted." });
    if (editing?.id === a.id) resetForm();
    if (a.media_path) void supabase.storage.from("announcements").remove([a.media_path]);
    setMessage({ ok: true, text: "Announcement deleted." });
    void refresh();
  }

  return (
    <div data-admin-announcements>
      <form onSubmit={save} className="rounded-[4px] bg-surface p-4 shadow-[0_0_0_1px_var(--divider)] sm:p-5" data-announcement-form>
        <h2 className="text-[16px] font-medium text-text">{editing ? "Edit announcement" : "New announcement"}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-[180px_1fr]">
          <label className="block text-[13px] text-text-2">
            Type
            <select value={kind} onChange={(e) => setKind(e.target.value as AnnouncementKind)} className={field} aria-label="Announcement type">
              {ANNOUNCEMENT_KINDS.map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-[13px] text-text-2">
            Title
            <input value={title} maxLength={TITLE_MAX} onChange={(e) => setTitle(e.target.value)} placeholder="Comments now support channel emojis" className={field} aria-label="Announcement title" />
          </label>
        </div>
        <label className="mt-3 block text-[13px] text-text-2">
          Message (optional)
          <textarea value={body} maxLength={BODY_MAX} rows={3} onChange={(e) => setBody(e.target.value)} className={`${field} resize-y`} aria-label="Announcement message" />
        </label>
        <label className="mt-3 block text-[13px] text-text-2">
          Link (optional)
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="/updates or https://..." className={field} aria-label="Announcement link" />
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-[13px] text-text-2">
            Shown as
            <select value={mode} onChange={(e) => setMode(e.target.value as "banner" | "overlay")} className={field} aria-label="Announcement display">
              <option value="banner">Banner at the top (default)</option>
              <option value="overlay">Pop-up screen people close</option>
            </select>
          </label>
          <label className="block text-[13px] text-text-2">
            Picture or video (PNG, JPG, or MP4 under 100 MB)
            <input ref={fileInput} type="file" accept="image/png,image/jpeg,video/mp4" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setRemoveAttachment(false); }} className="mt-2 block w-full text-[13px] text-text" aria-label="Announcement attachment" />
            {editing?.media_path && !removeAttachment && !file && <span className="mt-1 block text-[12px]">Current attachment will be kept. Choose a file to replace it.</span>}
            {editing?.media_path && <label className="mt-2 flex items-center gap-2 text-[12px] text-text">
              <input type="checkbox" checked={removeAttachment} onChange={(e) => { setRemoveAttachment(e.target.checked); if (e.target.checked) { setFile(null); if (fileInput.current) fileInput.current.value = ""; } }} />
              Remove current attachment
            </label>}
          </label>
          <label className="block text-[13px] text-text-2">
            Starts (optional, leave empty for now)
            <input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className={field} aria-label="Announcement start time" />
          </label>
          <label className="block text-[13px] text-text-2">
            Ends (optional)
            <input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className={field} aria-label="Announcement end time" />
          </label>
        </div>
        {editing && (
          <label className="mt-3 flex items-center gap-2 text-[13px] text-text">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
            Announcement is visible
          </label>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="btn-blue">
            {busy ? (editing ? "Saving..." : "Posting...") : editing ? "Save changes" : "Post announcement"}
          </button>
          {editing && <button type="button" disabled={busy} onClick={() => { resetForm(); setMessage(null); }} className="btn-text">Cancel</button>}
          {message && (
            <p role="status" className={`text-[13px] ${message.ok ? "text-text-2" : "text-[var(--error)]"}`}>
              {message.text}
            </p>
          )}
        </div>
      </form>

      <h2 className="mb-3 mt-8 text-[16px] font-medium text-text">Posted</h2>
      {rows === null ? (
        <p className="text-[14px] text-text-2">Loading...</p>
      ) : rows.length === 0 ? (
        <p className="text-[14px] text-text-2">Nothing posted yet.</p>
      ) : (
        <div className="space-y-3">
          {rows.map((a) => (
            <AnnouncementCard key={a.id} a={a}>
              <p className="mt-2 text-[12px] text-text-3">
                {a.display_mode === "overlay" ? "Pop-up" : "Banner"}
                {a.starts_at ? ` · starts ${new Date(a.starts_at).toLocaleString()}` : ""}
                {a.expires_at ? ` · ends ${new Date(a.expires_at).toLocaleString()}` : ""}
              </p>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => edit(a)} className="btn-text !px-2" data-edit-announcement>
                  Edit
                </button>
                <button type="button" onClick={() => void toggle(a)} className="btn-text !px-2" data-toggle-announcement>
                  {a.active ? "Hide" : "Show again"}
                </button>
                <button type="button" onClick={() => void remove(a)} className="btn-text !px-2 !text-[var(--error)]">
                  Delete
                </button>
              </div>
            </AnnouncementCard>
          ))}
        </div>
      )}
    </div>
  );
}

