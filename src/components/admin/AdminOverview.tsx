"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePerms } from "@/lib/store/perms";
import { timeAgo } from "@/lib/watch/format";
import { card } from "./AdminShell";

type Stats = {
  users: number;
  new_users_7d: number;
  videos: number;
  new_videos_7d: number;
  live_now: number;
  open_reports: number;
  open_bugs: number;
  open_tickets: number;
  pending_applications: number;
  slop_plus: number;
  dead_videos: number;
  featured_video: string | null;
};
const field = "mt-1 block w-full rounded-lg border border-[var(--input-border)] bg-transparent px-3 py-2 text-[14px] text-text outline-none focus:border-[var(--focus)]";
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

function Stat({ label, value, sub, href, alert, icon, index }: { label: string; value: number; sub?: string; href?: string; alert?: boolean; icon: string; index: number }) {
  const body = (
    <div className={`${card} admin-stat h-full px-4 py-4`} data-admin-stat={label} data-alert={alert && value > 0 ? "true" : undefined} style={{ animationDelay: `${index * 45}ms` }}>
      <div className="admin-stat-top">
        <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-text-3">{label}</p>
        <span className="admin-stat-icon" aria-hidden>{icon}</span>
      </div>
      <p className={`admin-stat-value mt-1 text-[28px] font-semibold leading-9 ${alert && value > 0 ? "text-[var(--error)]" : "text-text"}`}>{value.toLocaleString("en-US")}</p>
      {sub && <p className="admin-stat-sub text-[12px] text-text-2">{sub}</p>}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

/** Admin > Overview: site numbers at a glance, the featured video, and the one-click video cleanup. */
export function AdminOverview() {
  const isAdmin = usePerms((s) => s.isAdmin);
  const perms = usePerms((s) => s.perms);
  const canVideos = isAdmin || perms?.has("manage_videos") === true;
  const [stats, setStats] = useState<Stats | null>(null);
  const [featuredTitle, setFeaturedTitle] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [cleaning, setCleaning] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.rpc("admin_stats");
    const s = (data ?? null) as Stats | null;
    setStats(s);
    if (s?.featured_video) {
      const { data: v } = await supabase.from("videos").select("title").eq("id", s.featured_video).maybeSingle();
      setFeaturedTitle(v?.title ?? "A video that is no longer public");
    } else setFeaturedTitle(null);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function feature(e: FormEvent) {
    e.preventDefault();
    const id = UUID.exec(link)?.[0]?.toLowerCase();
    if (!id) return setNote({ ok: false, text: "Paste the video's link (or its id)." });
    const { error } = await supabase.rpc("admin_set_featured", { p_video: id });
    if (error) return setNote({ ok: false, text: error.message.includes("featured_not_public") ? "Only a public, ready video (not a Snip) can be featured." : "Your role doesn't allow this." });
    setLink("");
    setNote({ ok: true, text: "That video is now featured on Home." });
    void load();
  }
  async function unfeature() {
    const { error } = await supabase.rpc("admin_set_featured", { p_video: null as unknown as string });
    setNote(error ? { ok: false, text: "Your role doesn't allow this." } : { ok: true, text: "Home picks its featured video automatically again." });
    void load();
  }
  async function cleanup() {
    setConfirm(false);
    setNote(null);
    let total = 0;
    setCleaning("Deleting...");
    for (let round = 0; round < 60; round++) {
      const res = await fetch("/api/admin/videos/purge-dead", { method: "POST" });
      if (!res.ok) {
        setCleaning(null);
        void load();
        return setNote({ ok: false, text: res.status === 403 ? "Your role doesn't allow this." : `Stopped after ${total} videos: something went wrong. Try again.` });
      }
      const r = (await res.json()) as { deleted: number; remaining: number };
      total += r.deleted;
      setCleaning(`Deleted ${total}, ${r.remaining} to go...`);
      if (r.remaining === 0 || r.deleted === 0) break;
    }
    setCleaning(null);
    setNote({ ok: true, text: `Deleted ${total} failed and trashed videos for good.` });
    void load();
  }

  if (!stats) return <p className="text-[14px] text-text-2">Loading...</p>;
  return (
    <div className="space-y-6" data-admin-overview>
      <section className="admin-overview-hero">
        <div className="admin-overview-hero-copy">
          <p className="admin-overview-kicker"><span className="admin-live-dot" aria-hidden /> Community pulse</p>
          <h2>All eyes on the good stuff.</h2>
          <p>Growth, content and the moderation queue, together in one place.</p>
        </div>
        <div className="admin-overview-art" aria-hidden>
          <span className="admin-orbit admin-orbit-one" />
          <span className="admin-orbit admin-orbit-two" />
          <span className="admin-orbit-core">✦</span>
          <span className="admin-orbit-spark admin-orbit-spark-one">✧</span>
          <span className="admin-orbit-spark admin-orbit-spark-two">✦</span>
        </div>
        <div className="admin-overview-live"><span className="admin-live-dot" aria-hidden /> {stats.live_now.toLocaleString("en-US")} live now</div>
      </section>

      <div className="admin-section-label"><div><p className="admin-eyebrow">Platform snapshot</p><h2>At a glance</h2></div><span>Live metrics</span></div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        <Stat index={0} icon="👥" label="Users" value={stats.users} sub={`+${stats.new_users_7d} this week`} href="/admin/users" />
        <Stat index={1} icon="🎬" label="Videos" value={stats.videos} sub={`+${stats.new_videos_7d} this week`} href="/admin/videos" />
        <Stat index={2} icon="🔴" label="Live now" value={stats.live_now} href="/live" />
        <Stat index={3} icon="✦" label="Slop+ members" value={stats.slop_plus} href="/admin/tools/slopplus" />
        <Stat index={4} icon="🚩" label="Open reports" value={stats.open_reports} href="/admin" alert />
        <Stat index={5} icon="🐞" label="Open bugs" value={stats.open_bugs} href="/admin/bugs" alert />
        <Stat index={6} icon="🎫" label="Open tickets" value={stats.open_tickets} href="/admin/tools/tickets" alert />
        <Stat index={7} icon="📝" label="Applications" value={stats.pending_applications} sub="waiting for review" href="/admin/tools/applications" alert />
        <Stat index={8} icon="🧹" label="Failed & trash" value={stats.dead_videos} sub="videos" />
      </div>

      {note && (
        <p role="status" className={`text-[13px] ${note.ok ? "text-text-2" : "text-[var(--error)]"}`} data-admin-note>
          {note.text}
        </p>
      )}

      {canVideos && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className={`${card} p-5`} data-admin-featured>
            <h2 className="text-[16px] font-semibold text-text">Featured video</h2>
            <p className="mt-1 text-[13px] text-text-2">
              {stats.featured_video ? (
                <>
                  Pinned:{" "}
                  <Link href={`/watch?v=${stats.featured_video}`} className="text-[var(--link)]">
                    {featuredTitle ?? "..."}
                  </Link>
                </>
              ) : (
                "Home picks the most watched of the newest videos by itself. Pin one to override it."
              )}
            </p>
            <form onSubmit={feature} className="mt-3 flex flex-wrap items-end gap-2">
              <label className="min-w-0 flex-1 text-[13px] text-text-2">
                Video link
                <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://sloptube.lovable.app/watch?v=..." className={field} data-featured-link />
              </label>
              <button type="submit" className="btn-blue">
                Pin as featured
              </button>
              {stats.featured_video && (
                <button type="button" onClick={() => void unfeature()} className="btn-text" data-featured-clear>
                  Back to automatic
                </button>
              )}
            </form>
          </section>

          <section className={`${card} p-5`} data-admin-cleanup>
            <h2 className="text-[16px] font-semibold text-text">Clean up videos</h2>
            <p className="mt-1 text-[13px] text-text-2">
              {stats.dead_videos > 0
                ? `${stats.dead_videos} videos failed, never finished uploading (over a day old), or sit in someone's trash.`
                : "Nothing to clean up: no failed or trashed videos."}
            </p>
            <button type="button" disabled={stats.dead_videos === 0 || cleaning !== null} onClick={() => setConfirm(true)} className="btn-blue mt-3 !bg-[var(--red)] disabled:opacity-50" data-cleanup-button>
              {cleaning ?? "Delete all failed & trash videos"}
            </button>
          </section>
        </div>
      )}

      {confirm && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="cleanup-title" data-cleanup-confirm>
          <div className={`${card} w-full max-w-[420px] p-6`}>
            <h2 id="cleanup-title" className="text-[18px] font-semibold text-text">
              Delete {stats.dead_videos} videos for good?
            </h2>
            <p className="mt-2 text-[14px] leading-5 text-text-2">
              Every failed upload and every video in a trash is removed along with its files, comments and stats. People can no longer restore videos from their trash. This can't be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirm(false)} className="btn-text">
                Cancel
              </button>
              <button type="button" onClick={() => void cleanup()} className="btn-blue !bg-[var(--red)]" data-cleanup-yes>
                Delete them all
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type Broadcast = { id: string; version: string | null; title: string; body: string; created_at: string };

/** Admin > Official messages: send a read-only message from the SlopTube account to everyone. */
export function AdminBroadcast() {
  const [list, setList] = useState<Broadcast[] | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const load = useCallback(async () => {
    const { data } = await supabase.from("system_messages").select("id, version, title, body, created_at").order("created_at", { ascending: false }).limit(50);
    setList((data ?? []) as Broadcast[]);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return setNote({ ok: false, text: "Write a title and a message." });
    setBusy(true);
    const { error } = await supabase.rpc("admin_broadcast", { p_title: title, p_body: body });
    setBusy(false);
    if (error) return setNote({ ok: false, text: "The message couldn't be sent. Titles are up to 120 characters, messages up to 4,000." });
    setTitle("");
    setBody("");
    setNote({ ok: true, text: "Sent to everyone's Official messages." });
    void load();
  }
  async function remove(id: string) {
    if (!window.confirm("Remove this message from everyone's Messages?")) return;
    await supabase.rpc("admin_delete_broadcast", { p_id: id });
    void load();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2" data-admin-broadcast>
      <form onSubmit={send} className={`${card} p-5`}>
        <h2 className="text-[16px] font-semibold text-text">New official message</h2>
        <p className="mt-1 text-[13px] text-text-2">Shows in the Official messages section of What's new and from the megaphone shortcut in the top bar. Nobody can reply. Release notes are sent by themselves after each publish.</p>
        <label className="mt-3 block text-[13px] text-text-2">
          Title
          <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} className={field} data-broadcast-title />
        </label>
        <label className="mt-3 block text-[13px] text-text-2">
          Message
          <textarea value={body} maxLength={4000} rows={6} onChange={(e) => setBody(e.target.value)} className={`${field} resize-y`} data-broadcast-body />
        </label>
        <button type="submit" disabled={busy} className="btn-blue mt-4">
          {busy ? "Sending..." : "Send to everyone"}
        </button>
        {note && (
          <p role="status" className={`mt-3 text-[13px] ${note.ok ? "text-text-2" : "text-[var(--error)]"}`}>
            {note.text}
          </p>
        )}
      </form>
      <div className={`${card} divide-y divide-[var(--divider)]`}>
        <h2 className="px-5 py-4 text-[16px] font-semibold text-text">Sent</h2>
        {list === null && <p className="px-5 py-4 text-[14px] text-text-2">Loading...</p>}
        {list?.length === 0 && <p className="px-5 py-4 text-[14px] text-text-2">Nothing sent yet.</p>}
        {list?.map((m) => (
          <div key={m.id} className="px-5 py-4" data-broadcast={m.id}>
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 text-[14px] font-medium text-text">
                {m.title}
                {m.version && <span className="ml-2 rounded-full bg-hover px-2 py-0.5 text-[11px] font-normal text-text-2">release notes</span>}
              </p>
              <button type="button" onClick={() => void remove(m.id)} className="btn-text shrink-0 !text-[var(--error)]">
                Remove
              </button>
            </div>
            <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-[13px] text-text-2">{m.body}</p>
            <p className="mt-1 text-[12px] text-text-3">{timeAgo(m.created_at)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
