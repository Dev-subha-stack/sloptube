"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { cancelPremiere, futurePremiere, getPremiere, listPremieres, localDateTime, premiereUnavailable, schedulePremiere, type Premiere } from "@/lib/premieres/client";

function dateLabel(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function countdown(value: string, now: number) {
  const minutes = Math.ceil((Date.parse(value) - now) / 60_000);
  if (minutes <= 0) return "Starting soon";
  if (minutes < 60) return `Starts in ${minutes} min`;
  if (minutes < 1440) return `Starts in ${Math.ceil(minutes / 60)} hr`;
  return `Starts in ${Math.ceil(minutes / 1440)} days`;
}

/** Schedule a ready public upload from Studio. Changes are saved independently of video details. */
export function PremiereEditor({ videoId, eligible, preview }: { videoId: string; eligible: boolean; preview?: boolean }) {
  const [current, setCurrent] = useState<Premiere | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "unavailable" | "error">("loading");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    try {
      const { premiere, error } = await getPremiere(videoId);
      setCurrent(premiere && premiere.status !== "cancelled" ? premiere : null);
      setState(error ? premiereUnavailable(error) ? "unavailable" : "error" : "ready");
      if (premiere?.status === "scheduled") setDate(localDateTime(new Date(premiere.scheduled_at)));
    } catch {
      setState("error");
    }
  }, [videoId]);
  useEffect(() => { void load(); }, [load]);

  async function save(e: FormEvent) {
    e.preventDefault();
    const when = futurePremiere(date);
    if (!when) return setMessage("Choose a time in the future.");
    setBusy(true);
    setMessage("");
    try {
      const error = await schedulePremiere(videoId, when);
      if (error) setMessage("The premiere could not be saved. Try again.");
      else { setMessage("Premiere scheduled."); await load(); }
    } catch { setMessage("The premiere could not be saved. Try again."); }
    finally { setBusy(false); }
  }

  async function cancel() {
    if (!window.confirm("Cancel this premiere?")) return;
    setBusy(true);
    setMessage("");
    try {
      const error = await cancelPremiere(videoId);
      if (error) setMessage("The premiere could not be cancelled. Try again.");
      else { setMessage("Premiere cancelled."); setDate(""); await load(); }
    } catch { setMessage("The premiere could not be cancelled. Try again."); }
    finally { setBusy(false); }
  }

  return (
    <section className="mb-6" aria-label="Premiere scheduling">
      <h2 className="text-[15px] font-medium leading-6 text-text">Premiere</h2>
      <p className="mb-3 text-[13px] text-text-2">Choose when viewers can watch your recorded video together.</p>
      {state === "loading" ? <p className="text-[13px] text-text-2">Loading premiere settings…</p> :
        state === "unavailable" ? <p className="text-[13px] text-text-2">Premiere scheduling is awaiting database setup.</p> :
        state === "error" ? <button type="button" onClick={() => void load()} className="btn-text">Retry loading premiere settings</button> :
        !eligible ? <p className="text-[13px] text-text-2">Save a ready, public video before scheduling a premiere.</p> :
        current && current.status !== "scheduled" ? <p className="text-[13px] text-text-2">Premiere {current.status}.</p> : (
          <form onSubmit={save} className="space-y-2">
            <label className="block text-[13px] text-text-2">Start time in your local time zone
              <input type="datetime-local" required value={date} onChange={(e) => setDate(e.target.value)} disabled={preview || busy}
                className="mt-1 block rounded border border-divider bg-surface px-3 py-2 text-[14px] text-text" />
            </label>
            <div className="flex gap-2">
              <button type="submit" disabled={preview || busy} className="btn-blue disabled:opacity-50">{current ? "Update premiere" : "Schedule premiere"}</button>
              {current && <button type="button" disabled={preview || busy} onClick={() => void cancel()} className="btn-text">Cancel</button>}
            </div>
          </form>
        )}
      {message && <p role="status" className="mt-2 text-[13px] text-text-2">{message}</p>}
    </section>
  );
}

/** Home shelf. The database supplies only premieres visible to the current viewer. */
export function PremiereRow() {
  const [items, setItems] = useState<Premiere[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const { premieres, error } = await listPremieres();
        if (mounted && !error) setItems(premieres);
      } catch { /* The shelf is optional until the database is ready. */ }
    };
    void load();
    const timer = setInterval(() => { setNow(Date.now()); void load(); }, 60_000);
    return () => { mounted = false; clearInterval(timer); };
  }, []);
  if (!items.length) return null;
  return (
    <section aria-label="Upcoming premieres" className="mb-6 px-3 sm:mb-8 sm:px-0">
      <h2 className="mb-3 text-[20px] font-bold text-text">Premieres</h2>
      <ul className="grid grid-flow-col auto-cols-[78%] gap-4 overflow-x-auto pb-2 sm:auto-cols-[320px]">
        {items.map((p) => (
          <li key={p.video_id} className="min-w-0">
            <button type="button" onClick={() => setOpen(open === p.video_id ? null : p.video_id)} aria-expanded={open === p.video_id}
              className="relative block aspect-video w-full overflow-hidden rounded-xl bg-skeleton text-left">
              {p.thumbnail && <img src={p.thumbnail} alt="" loading="lazy" className="h-full w-full object-cover" />}
              <span className="absolute bottom-2 left-2 rounded bg-black/80 px-2 py-1 text-[12px] font-medium text-white">{p.status === "live" ? "Live" : countdown(p.scheduled_at, now)}</span>
            </button>
            <p className="mt-2 font-medium text-text">{p.title}</p>
            <p className="text-[13px] text-text-2">{p.channel_name} · {dateLabel(p.scheduled_at)}</p>
            {open === p.video_id && <div className="mt-2 rounded border border-divider bg-surface p-3 text-[13px] text-text-2">
              <p>{countdown(p.scheduled_at, now)} · {dateLabel(p.scheduled_at)}</p>
              <Link href={`/watch?v=${encodeURIComponent(p.video_id)}&premiere=1`} className="mt-1 inline-block text-[var(--link)]">{p.status === "live" ? "Watch premiere" : "Open waiting room"}</Link>
            </div>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A waiting room and initial playback position for a scheduled recording. */
export function PremierePlayback({ videoId, reloadOnLive = false, children }: {
  videoId: string; reloadOnLive?: boolean; children?: (startAt: number) => ReactNode;
}) {
  const [premiere, setPremiere] = useState<Premiere | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [startAt, setStartAt] = useState<number | null>(null);
  useEffect(() => {
    if (startAt !== null) return;
    let active = true;
    let sawScheduled = false;
    const load = async () => {
      try {
        const { premiere: p, error } = await getPremiere(videoId);
        if (!active) return;
        setLoaded(true);
        setPremiere(error ? null : p);
        if (p?.status === "scheduled") sawScheduled = true;
        if (p?.status === "live") {
          if (reloadOnLive) {
            if (sawScheduled) window.location.reload();
            return;
          }
          setStartAt((previous) => previous ?? Math.max(0.001, (Date.now() - Date.parse(p.scheduled_at)) / 1000));
        }
      } catch { if (active) setLoaded(true); }
    };
    void load();
    const poll = setInterval(() => void load(), 15_000);
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => { active = false; clearInterval(poll); clearInterval(clock); };
  }, [videoId, reloadOnLive, startAt]);
  if (startAt !== null && children) return <>{children(startAt)}</>;
  return (
    <div className="grid h-full min-h-[240px] place-items-center bg-black p-6 text-center text-white">
      <div>
        <p className="text-[18px] font-medium">{!loaded ? "Loading premiere…" : premiere?.status === "scheduled" ? "Premiere waiting room" : "Premiere unavailable"}</p>
        {premiere?.status === "scheduled" && <>
          <p className="mt-2 text-[14px] text-white/75">{countdown(premiere.scheduled_at, now)}</p>
          <p className="mt-1 text-[13px] text-white/75">{dateLabel(premiere.scheduled_at)}</p>
        </>}
        {premiere?.status === "ended" && <Link href={`/watch?v=${encodeURIComponent(videoId)}`} className="mt-2 inline-block text-[var(--link)]">Watch recording</Link>}
        {premiere?.status === "live" && reloadOnLive && <button type="button" onClick={() => window.location.reload()} className="mt-2 text-[var(--link)]">Retry playback</button>}
      </div>
    </div>
  );
}
