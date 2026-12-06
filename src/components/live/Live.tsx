"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Avatar } from "@/components/Avatar";
import { StaffBadge } from "@/components/admin/RoleBadge";
import { LinkedText } from "@/components/LinkedText";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/store/session";
import { youtubeId } from "@/lib/text/linkify";
import { timeAgo } from "@/lib/watch/format";

type Stream = {
  id: string;
  channel_id: string;
  owner_id: string;
  title: string;
  description: string;
  youtube_id: string;
  status: "live" | "ended";
  started_at: string;
  ended_at: string | null;
  channel: { handle: string; name: string; avatar_url: string | null } | null;
};
const COLUMNS = "id, channel_id, owner_id, title, description, youtube_id, status, started_at, ended_at, channel:channels!live_streams_channel_id_fkey(handle, name, avatar_url)";
/** A stream left "live" this long is treated as over. */
const STALE_MS = 12 * 60 * 60 * 1000;
const isLive = (s: Stream) => s.status === "live" && Date.now() - Date.parse(s.started_at) < STALE_MS;
const field = "block w-full rounded-[4px] border border-[var(--input-border)] bg-transparent px-3 py-2 text-[14px] text-text outline-none focus:border-[var(--focus)]";

function LiveBadge() {
  return <span className="rounded-[3px] bg-[var(--red)] px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">Live</span>;
}

function GoLive({ onStarted }: { onStarted: (id: string) => void }) {
  const user = useSession((s) => s.user);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [link, setLink] = useState("");
  const [description, setDescription] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!user) {
    return (
      <Link href="/login?next=/live" className="btn-blue shrink-0">
        Sign in to go live
      </Link>
    );
  }

  async function start(e: FormEvent) {
    e.preventDefault();
    if (!user || busy) return;
    const yt = youtubeId(link);
    if (!title.trim()) return setNote("Add a title for your stream.");
    if (!yt) return setNote("Paste the link to your YouTube live stream (like https://youtube.com/live/...).");
    setBusy(true);
    const { data: ch } = await supabase.from("channels").select("id").eq("owner_id", user.id).maybeSingle();
    if (!ch) {
      setBusy(false);
      return setNote("Your account doesn't have a channel yet.");
    }
    const { data, error } = await supabase
      .from("live_streams")
      .insert({ channel_id: (ch as { id: string }).id, owner_id: user.id, title: title.trim(), description: description.trim(), youtube_id: yt })
      .select("id")
      .single();
    setBusy(false);
    if (error || !data) return setNote("The stream couldn't be started. If you're timed out or suspended you can't go live.");
    onStarted(data.id);
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-blue shrink-0" data-go-live>
        Go live
      </button>
    );
  }
  return (
    <form onSubmit={start} className="mt-4 w-full rounded-xl border border-divider bg-surface p-4" data-go-live-form>
      <h2 className="text-[16px] font-medium text-text">Go live with OBS</h2>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px] leading-5 text-text-2">
        <li>In OBS Studio open Settings, then Stream, pick YouTube as the service and connect your YouTube account. Streaming there is free.</li>
        <li>Press Start Streaming in OBS, then copy your stream&apos;s link from YouTube (Share).</li>
        <li>Paste the link below. Your stream plays here on sloptube, on your channel&apos;s live page.</li>
      </ol>
      <label className="mt-4 block text-[13px] text-text-2">
        Title
        <input value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} className={`${field} mt-1`} data-live-title />
      </label>
      <label className="mt-3 block text-[13px] text-text-2">
        YouTube live link
        <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://youtube.com/live/..." className={`${field} mt-1`} data-live-link />
      </label>
      <label className="mt-3 block text-[13px] text-text-2">
        Description (optional)
        <textarea value={description} maxLength={2000} rows={2} onChange={(e) => setDescription(e.target.value)} className={`${field} mt-1 resize-y`} />
      </label>
      {note && (
        <p className="mt-2 text-[13px] text-[var(--error)]" role="alert">
          {note}
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <button type="submit" disabled={busy} className="btn-blue">
          {busy ? "Starting..." : "Start stream"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn-text">
          Cancel
        </button>
      </div>
    </form>
  );
}

/** /live: who is live right now, and the Go live form. */
export function LiveList() {
  const router = useRouter();
  const [streams, setStreams] = useState<Stream[] | null>(null);
  const load = useCallback(async () => {
    const since = new Date(Date.now() - STALE_MS).toISOString();
    const { data } = await supabase.from("live_streams").select(COLUMNS).eq("status", "live").gt("started_at", since).order("started_at", { ascending: false }).limit(60);
    setStreams((data ?? []) as unknown as Stream[]);
  }, []);
  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 30_000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6" data-live-list>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[20px] font-medium text-text">Live</h1>
          <p className="mt-1 text-[14px] text-text-2">Channels streaming right now.</p>
        </div>
        <GoLive onStarted={(id) => router.push(`/live/${id}`)} />
      </div>
      {streams === null ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
          <div className="aspect-video rounded-xl bg-skeleton" />
          <div className="aspect-video rounded-xl bg-skeleton" />
        </div>
      ) : streams.length === 0 ? (
        <p className="mt-6 rounded-xl border border-divider bg-surface p-8 text-center text-[14px] text-text-2">Nobody is live right now. Be the first: press Go live.</p>
      ) : (
        <ul className="mt-6 grid gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {streams.map((s) => (
            <li key={s.id} data-live-card={s.id}>
              <Link href={`/live/${s.id}`} className="relative block aspect-video overflow-hidden rounded-xl bg-skeleton">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`https://i.ytimg.com/vi/${s.youtube_id}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                <span className="absolute left-2 top-2">
                  <LiveBadge />
                </span>
              </Link>
              <div className="mt-2 flex gap-3">
                <Avatar name={s.channel?.name ?? "Channel"} url={s.channel?.avatar_url ?? null} size={36} />
                <div className="min-w-0">
                  <Link href={`/live/${s.id}`} className="line-clamp-2 text-[14px] font-medium leading-5 text-text">
                    {s.title}
                  </Link>
                  <p className="truncate text-[13px] text-text-2">
                    {s.channel?.name} · started {timeAgo(s.started_at)}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** /live/<id>: the stream, its chat, and the End stream button for its owner. */
export function LiveWatch({ id }: { id: string }) {
  const user = useSession((s) => s.user);
  const [stream, setStream] = useState<Stream | null | undefined>(undefined);
  const [host, setHost] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from("live_streams").select(COLUMNS).eq("id", id).maybeSingle();
    setStream((data as unknown as Stream | null) ?? null);
  }, [id]);
  useEffect(() => {
    setHost(window.location.hostname);
    void load();
  }, [load]);

  if (stream === undefined) return <div className="mx-auto mt-6 aspect-video max-w-[1100px] rounded-xl bg-skeleton" aria-label="Loading stream" />;
  if (stream === null) {
    return (
      <div className="px-6 py-16 text-center">
        <h1 className="text-[20px] text-text">This stream isn&apos;t available.</h1>
        <Link href="/live" className="btn-blue mt-4 inline-flex">
          See who&apos;s live
        </Link>
      </div>
    );
  }
  const live = isLive(stream);
  const mine = user?.id === stream.owner_id;

  async function end() {
    await supabase.from("live_streams").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", id);
    void load();
  }

  return (
    <div className="mx-auto max-w-[1500px] px-0 py-4 sm:px-4" data-live-watch={live ? "live" : "ended"}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <div className="aspect-video overflow-hidden bg-black sm:rounded-xl">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${stream.youtube_id}?autoplay=1&rel=0`}
              title={stream.title}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              className="h-full w-full border-0"
              data-live-player
            />
          </div>
          <div className="px-3 sm:px-0">
            <h1 className="mt-3 flex flex-wrap items-center gap-2 text-[18px] font-medium leading-6 text-text">
              {live ? <LiveBadge /> : <span className="rounded-[3px] bg-[var(--hover)] px-1.5 py-0.5 text-[11px] font-bold uppercase text-text-2">Ended</span>}
              <span className="min-w-0 break-words">{stream.title}</span>
            </h1>
            <div className="mt-3 flex items-center gap-3 border-b border-divider pb-4">
              <Link href={`/@${stream.channel?.handle ?? ""}`} className="shrink-0">
                <Avatar name={stream.channel?.name ?? "Channel"} url={stream.channel?.avatar_url ?? null} size={40} />
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/@${stream.channel?.handle ?? ""}`} className="block truncate text-[14px] font-medium text-text">
                  {stream.channel?.name}
                  <StaffBadge name={stream.channel?.handle} />
                </Link>
                <p className="text-[13px] text-text-2">Started {timeAgo(stream.started_at)}</p>
              </div>
              {mine && live && (
                <button type="button" onClick={() => void end()} className="btn-blue shrink-0 !bg-[var(--red)]" data-end-stream>
                  End stream
                </button>
              )}
            </div>
            {stream.description && (
              <p className="mt-3 whitespace-pre-wrap break-words text-[14px] leading-5 text-text">
                <LinkedText text={stream.description} />
              </p>
            )}
          </div>
        </div>
        {live && host && (
          <aside className="h-[480px] overflow-hidden border border-divider bg-surface sm:rounded-xl lg:h-auto lg:min-h-[520px]">
            <iframe src={`https://www.youtube.com/live_chat?v=${stream.youtube_id}&embed_domain=${host}`} title="Live chat" className="h-full w-full border-0" data-live-chat />
          </aside>
        )}
      </div>
    </div>
  );
}
