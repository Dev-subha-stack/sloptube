"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Avatar } from "@/components/Avatar";
import { StaffBadge } from "@/components/admin/RoleBadge";
import { LinkedText } from "@/components/LinkedText";
import { StyledName } from "@/components/StyledName";
import { supabase } from "@/integrations/supabase/client";
import { MAX_SCREEN_VIEWERS, startBroadcast, watchBroadcast, type ScreenViewState } from "@/lib/live/screenShare";
import { LIVE_PROVIDERS, liveEmbedUrl, liveSourceProblem, liveThumbUrl, parseLiveSource, type LiveProvider } from "@/lib/live/source";
import { useSession } from "@/lib/store/session";
import { timeAgo } from "@/lib/watch/format";
import { LiveChat } from "./LiveChat";
import { PremiereRow } from "./Premieres";

type Stream = {
  id: string;
  channel_id: string;
  owner_id: string;
  title: string;
  description: string;
  provider: LiveProvider;
  youtube_id: string;
  external_ref: string | null;
  status: "live" | "ended";
  started_at: string;
  ended_at: string | null;
  channel: { handle: string; name: string; avatar_url: string | null } | null;
};
export type LiveNowRow = {
  id: string;
  title: string;
  provider: string;
  youtube_id: string;
  external_ref: string | null;
  started_at: string;
  channel_handle: string;
  channel_name: string;
  channel_avatar: string | null;
};
const COLUMNS = "id, channel_id, owner_id, title, description, provider, youtube_id, external_ref, status, started_at, ended_at, channel:channels!live_streams_channel_id_fkey(handle, name, avatar_url)";
/** A stream left "live" this long is treated as over. */
const STALE_MS = 12 * 60 * 60 * 1000;
const isLive = (s: Stream) => s.status === "live" && Date.now() - Date.parse(s.started_at) < STALE_MS;
const field = "block w-full rounded-[4px] border border-[var(--input-border)] bg-transparent px-3 py-2 text-[14px] text-text outline-none focus:border-[var(--focus)]";

/** A screen picked on the Go live form, handed to the stream page that opens next. */
let pendingScreen: { id: string; media: MediaStream } | null = null;

function pickScreen(): Promise<MediaStream> {
  return navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true });
}

export function LiveBadge() {
  return <span className="rounded-[3px] bg-[var(--red)] px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">Live</span>;
}

function GoLive({ onStarted }: { onStarted: (id: string) => void }) {
  const user = useSession((s) => s.user);
  const [open, setOpen] = useState(false);
  const [provider, setProvider] = useState<LiveProvider>("youtube");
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
  const current = LIVE_PROVIDERS.find((p) => p.key === provider)!;

  async function start(e: FormEvent) {
    e.preventDefault();
    if (!user || busy) return;
    if (!title.trim()) return setNote("Add a title for your stream.");
    const source = parseLiveSource(provider, link);
    if (!source) return setNote(liveSourceProblem(provider));
    setBusy(true);
    let media: MediaStream | null = null;
    if (provider === "screen") {
      // Ask for the screen first, while the click still counts as the person's go-ahead.
      try {
        media = await pickScreen();
      } catch {
        setBusy(false);
        return setNote("Screen sharing was cancelled or isn't allowed in this browser. On phones, use a computer instead.");
      }
    }
    const { data: ch } = await supabase.from("channels").select("id").eq("owner_id", user.id).maybeSingle();
    if (!ch) {
      media?.getTracks().forEach((t) => t.stop());
      setBusy(false);
      return setNote("Your account doesn't have a channel yet.");
    }
    const { data, error } = await supabase
      .from("live_streams")
      .insert({ channel_id: ch.id, owner_id: user.id, title: title.trim(), description: description.trim(), ...source })
      .select("id")
      .single();
    setBusy(false);
    if (error || !data) {
      media?.getTracks().forEach((t) => t.stop());
      return setNote("The stream couldn't be started. If you're timed out or suspended you can't go live.");
    }
    if (media) pendingScreen = { id: data.id, media };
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
      <h2 className="text-[16px] font-medium text-text">Go live</h2>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Stream source">
        {LIVE_PROVIDERS.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => {
              setProvider(p.key);
              setNote(null);
            }}
            aria-pressed={provider === p.key}
            data-live-provider={p.key}
            className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${provider === p.key ? "bg-text text-[var(--surface)]" : "bg-[var(--hover)] text-text hover:bg-[var(--active)]"}`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[13px] leading-5 text-text-2">{current.hint}</p>
      {provider === "youtube" && (
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px] leading-5 text-text-2">
          <li>In OBS Studio open Settings, then Stream, pick YouTube as the service and connect your YouTube account.</li>
          <li>Press Start Streaming in OBS, then copy your stream&apos;s link from YouTube (Share).</li>
          <li>Paste the link below. Your stream plays here with sloptube&apos;s own chat.</li>
        </ol>
      )}
      {provider === "screen" && (
        <p className="mt-2 text-[13px] leading-5 text-text-2">
          Keep this tab open while you stream. Your screen goes straight from your browser to viewers, so it works best for up to {MAX_SCREEN_VIEWERS} signed-in viewers; for a bigger audience use OBS.
        </p>
      )}
      <label className="mt-4 block text-[13px] text-text-2">
        Title
        <input value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} className={`${field} mt-1`} data-live-title />
      </label>
      {provider !== "screen" && (
        <label className="mt-3 block text-[13px] text-text-2">
          {provider === "youtube" ? "YouTube live link" : provider === "twitch" ? "Twitch channel link" : provider === "kick" ? "Kick channel link" : "Playback link (.m3u8)"}
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder={provider === "youtube" ? "https://youtube.com/live/..." : provider === "twitch" ? "https://twitch.tv/yourname" : provider === "kick" ? "https://kick.com/yourname" : "https://your-server/live/stream.m3u8"}
            className={`${field} mt-1`}
            data-live-link
          />
        </label>
      )}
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
          {busy ? "Starting..." : provider === "screen" ? "Pick a screen and go live" : "Start stream"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn-text">
          Cancel
        </button>
      </div>
    </form>
  );
}

function StreamCard({ s, now }: { s: LiveNowRow; now?: number }) {
  const thumb = liveThumbUrl(s);
  return (
    <li data-live-card={s.id} className="min-w-0">
      <Link href={`/live/${s.id}`} className="relative block aspect-video overflow-hidden rounded-xl bg-skeleton">
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" data-external-ok />
        ) : (
          <span className="grid h-full w-full place-items-center bg-[linear-gradient(135deg,var(--hover),var(--active))] text-[32px]" aria-hidden>
            {s.provider === "screen" ? "🖥️" : "📡"}
          </span>
        )}
        <span className="absolute left-2 top-2">
          <LiveBadge />
        </span>
      </Link>
      <div className="mt-2 flex gap-3">
        <Avatar name={s.channel_name} url={s.channel_avatar} size={36} />
        <div className="min-w-0">
          <Link href={`/live/${s.id}`} className="line-clamp-2 text-[14px] font-medium leading-5 text-text">
            {s.title}
          </Link>
          <p className="truncate text-[13px] text-text-2">
            <StyledName name={s.channel_handle} text={s.channel_name} /> · started {timeAgo(s.started_at, now)}
          </p>
        </div>
      </div>
    </li>
  );
}

function useLiveNow(everyMs: number): LiveNowRow[] | null {
  const [streams, setStreams] = useState<LiveNowRow[] | null>(null);
  useEffect(() => {
    const load = () => void supabase.rpc("live_now").then(({ data }) => setStreams((data ?? []) as LiveNowRow[]));
    load();
    const t = setInterval(load, everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return streams;
}

/** Home: a "Live now" row, shown only while somebody is streaming. */
export function LiveNowRow() {
  const streams = useLiveNow(60_000);
  return (
    <>
    {streams && streams.length > 0 && (
    <section aria-label="Live now" className="mb-6 px-3 sm:mb-8 sm:px-0" data-live-now>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-[19px] font-bold leading-7 text-text sm:text-[20px]">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--red)] motion-reduce:animate-none" aria-hidden />
          Live
        </h2>
        <Link href="/live" className="text-[14px] font-medium text-[var(--link)]">
          See all
        </Link>
      </div>
      <ul className="grid grid-flow-col auto-cols-[78%] gap-4 overflow-x-auto pb-2 sm:auto-cols-[320px]">
        {streams.slice(0, 12).map((s) => (
          <StreamCard key={s.id} s={s} />
        ))}
      </ul>
    </section>
    )}
    <PremiereRow />
    </>
  );
}

/** /live: who is live right now, and the Go live form. */
export function LiveList() {
  const router = useRouter();
  const streams = useLiveNow(30_000);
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
            <StreamCard key={s.id} s={s} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** A creator's own stream link (.m3u8). */
function HlsPlayer({ src, title }: { src: string; title: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    let stop = () => undefined as void;
    let cancelled = false;
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = src;
    } else {
      void import("hls.js").then(({ default: Hls }) => {
        if (cancelled) return;
        if (!Hls.isSupported()) return setFailed(true);
        const hls = new Hls({ lowLatencyMode: true });
        hls.on(Hls.Events.ERROR, (_e, data) => data.fatal && setFailed(true));
        hls.loadSource(src);
        hls.attachMedia(video);
        stop = () => hls.destroy();
      });
    }
    return () => {
      cancelled = true;
      stop();
    };
  }, [src]);
  if (failed) return <p className="grid h-full place-items-center px-6 text-center text-[14px] text-white">This stream isn&apos;t sending video right now.</p>;
  return <video ref={ref} controls autoPlay playsInline muted title={title} className="h-full w-full bg-black" data-live-player="hls" />;
}

/** Screen share: the streamer sees their own picture and sends it; viewers receive it. */
function ScreenPlayer({ stream, mine, live, onEnd }: { stream: Stream; mine: boolean; live: boolean; onEnd: () => void }) {
  const user = useSession((s) => s.user);
  const ref = useRef<HTMLVideoElement>(null);
  const [media, setMedia] = useState<MediaStream | null>(() => (mine && pendingScreen?.id === stream.id ? pendingScreen.media : null));
  const [viewers, setViewers] = useState(0);
  const [state, setState] = useState<ScreenViewState>("connecting");
  const [note, setNote] = useState<string | null>(null);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;

  // Streamer: send the picked screen to viewers until sharing stops.
  useEffect(() => {
    if (!mine || !live || !media || !user) return;
    if (pendingScreen?.id === stream.id) pendingScreen = null;
    const stop = startBroadcast(stream.id, user.id, media, setViewers);
    const track = media.getVideoTracks()[0];
    const ended = () => endRef.current();
    track?.addEventListener("ended", ended);
    return () => {
      track?.removeEventListener("ended", ended);
      stop();
      media.getTracks().forEach((t) => t.stop());
    };
  }, [mine, live, media, user, stream.id]);

  // Viewer: ask the streamer for the picture.
  useEffect(() => {
    if (mine || !live || !user) return;
    return watchBroadcast(stream.id, user.id, stream.owner_id, setMedia, setState);
  }, [mine, live, user, stream.id, stream.owner_id]);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.srcObject = media;
    if (media) void video.play().catch(() => undefined);
  }, [media]);

  if (!live) return <p className="grid h-full place-items-center text-[14px] text-white">This screen share has ended.</p>;
  if (!user) {
    return (
      <div className="grid h-full place-items-center px-6 text-center text-white">
        <div>
          <p className="text-[14px]">Sign in to watch this screen share.</p>
          <Link href={`/login?next=/live/${stream.id}`} className="btn-blue mt-3 inline-flex">
            Sign in
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className="relative h-full w-full" data-live-player="screen">
      <video ref={ref} autoPlay playsInline muted={mine} controls={!mine} className="h-full w-full bg-black object-contain" />
      {mine && media && <span className="absolute left-3 top-3 rounded-full bg-black/70 px-3 py-1 text-[12px] font-medium text-white" data-screen-viewers>You&apos;re sharing your screen · {viewers} watching</span>}
      {mine && !media && (
        <div className="absolute inset-0 grid place-items-center px-6 text-center text-white">
          <div>
            <p className="text-[14px]">Your screen isn&apos;t being shared (the page was reloaded).</p>
            <button
              type="button"
              className="btn-blue mt-3"
              data-share-again
              onClick={() =>
                void pickScreen()
                  .then(setMedia)
                  .catch(() => setNote("Screen sharing was cancelled."))
              }
            >
              Share screen again
            </button>
            {note && <p className="mt-2 text-[13px]">{note}</p>}
          </div>
        </div>
      )}
      {!mine && !media && (
        <p className="absolute inset-0 grid place-items-center px-6 text-center text-[14px] text-white" data-screen-state={state}>
          {state === "waiting" ? "Waiting for the streamer. They may have paused sharing, or the stream is full." : "Connecting to the stream..."}
        </p>
      )}
    </div>
  );
}

/** /live/<id>: the stream, sloptube's own chat, and the End stream button for its owner. */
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
    // Notices when the streamer ends the stream.
    const t = setInterval(() => void load(), 30_000);
    return () => clearInterval(t);
  }, [load]);

  const end = useCallback(async () => {
    await supabase.from("live_streams").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", id);
    void load();
  }, [id, load]);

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
  const embed = host ? liveEmbedUrl(stream, host) : null;

  return (
    <div className="mx-auto max-w-[1500px] px-0 py-4 sm:px-4" data-live-watch={live ? "live" : "ended"}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <div className="aspect-video overflow-hidden bg-black sm:rounded-xl">
            {stream.provider === "screen" ? (
              <ScreenPlayer stream={stream} mine={mine} live={live} onEnd={() => void end()} />
            ) : stream.provider === "hls" && stream.external_ref ? (
              live ? <HlsPlayer src={stream.external_ref} title={stream.title} /> : <p className="grid h-full place-items-center text-[14px] text-white">This stream has ended.</p>
            ) : embed ? (
              <iframe src={embed} title={stream.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen className="h-full w-full border-0" data-live-player={stream.provider} />
            ) : null}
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
                  <StyledName name={stream.channel?.handle} text={stream.channel?.name ?? "Channel"} />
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
        <LiveChat streamId={stream.id} ownerId={stream.owner_id} live={live} />
      </div>
    </div>
  );
}
