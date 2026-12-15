"use client";

// Screen sharing for live streams: the streamer's browser sends its screen straight to each
// viewer's browser (WebRTC). The two sides find each other through small hand-shake rows in
// live_signals, which only the streamer and that viewer can read or write.
import { supabase } from "@/integrations/supabase/client";

const ICE: RTCIceServer[] = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
/** Direct connections only go so far: past this many viewers the streamer's upload can't keep up. */
export const MAX_SCREEN_VIEWERS = 20;

type Payload = { t: "join" | "offer" | "answer" | "bye"; sdp?: string };
type Signal = { id: number; sender_id: string; payload: Payload };

async function send(streamId: string, me: string, to: string, payload: Payload) {
  await supabase.from("live_signals").insert({ stream_id: streamId, sender_id: me, recipient_id: to, payload });
}

/** Calls back with every hand-shake sent to me for this stream from now on. Returns the stop function. */
function listen(streamId: string, me: string, onSignal: (s: Signal) => void): () => void {
  let last = 0;
  let stopped = false;
  let primed = false;
  const pull = async () => {
    if (stopped) return;
    if (!primed) {
      const { data } = await supabase.from("live_signals").select("id").eq("recipient_id", me).eq("stream_id", streamId).order("id", { ascending: false }).limit(1);
      last = Number(data?.[0]?.id ?? 0);
      primed = true;
      return;
    }
    const { data } = await supabase.from("live_signals").select("id, sender_id, payload").eq("recipient_id", me).eq("stream_id", streamId).gt("id", last).order("id").limit(100);
    for (const row of (data ?? []) as unknown as Signal[]) {
      if (stopped || row.id <= last) continue;
      last = row.id;
      onSignal(row);
    }
  };
  let running = Promise.resolve();
  const kick = () => {
    running = running.then(pull).catch(() => undefined);
  };
  kick();
  const channel = supabase
    .channel(`live-signals-${streamId}-${me}-${Math.random().toString(36).slice(2)}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "live_signals", filter: `recipient_id=eq.${me}` }, kick)
    .subscribe();
  const timer = setInterval(kick, 2500);
  return () => {
    stopped = true;
    clearInterval(timer);
    void supabase.removeChannel(channel);
  };
}

/** Resolves once the connection has gathered its network routes (or after a short wait). */
function gathered(pc: RTCPeerConnection, ms = 2500): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      pc.removeEventListener("icegatheringstatechange", check);
      resolve();
    };
    const check = () => pc.iceGatheringState === "complete" && done();
    pc.addEventListener("icegatheringstatechange", check);
    setTimeout(done, ms);
  });
}

/** The streamer's side: sends `media` to every viewer who asks. Returns the stop function. */
export function startBroadcast(streamId: string, me: string, media: MediaStream, onViewers: (n: number) => void): () => void {
  const peers = new Map<string, RTCPeerConnection>();
  const count = () => onViewers([...peers.values()].filter((p) => p.connectionState === "connected").length);
  const drop = (viewer: string) => {
    peers.get(viewer)?.close();
    peers.delete(viewer);
    count();
  };
  const stopListening = listen(streamId, me, (s) => {
    const viewer = s.sender_id;
    if (s.payload.t === "bye") return drop(viewer);
    if (s.payload.t === "answer" && s.payload.sdp) {
      const pc = peers.get(viewer);
      if (pc && pc.signalingState === "have-local-offer") void pc.setRemoteDescription({ type: "answer", sdp: s.payload.sdp }).catch(() => drop(viewer));
      return;
    }
    if (s.payload.t !== "join") return;
    drop(viewer);
    if (peers.size >= MAX_SCREEN_VIEWERS) return;
    const pc = new RTCPeerConnection({ iceServers: ICE });
    peers.set(viewer, pc);
    for (const track of media.getTracks()) pc.addTrack(track, media);
    pc.addEventListener("connectionstatechange", () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        if (peers.get(viewer) === pc) drop(viewer);
      } else count();
    });
    void (async () => {
      await pc.setLocalDescription(await pc.createOffer());
      await gathered(pc);
      if (peers.get(viewer) === pc && pc.localDescription) await send(streamId, me, viewer, { t: "offer", sdp: pc.localDescription.sdp });
    })().catch(() => drop(viewer));
  });
  const beat = () => void supabase.from("live_streams").update({ heartbeat_at: new Date().toISOString() }).eq("id", streamId).then(() => undefined);
  beat();
  const heart = setInterval(beat, 30_000);
  return () => {
    stopListening();
    clearInterval(heart);
    for (const pc of peers.values()) pc.close();
    peers.clear();
  };
}

export type ScreenViewState = "connecting" | "playing" | "waiting";

/** A viewer's side: asks the streamer for the screen and hands the picture to `onStream`. Returns the stop function. */
export function watchBroadcast(streamId: string, me: string, ownerId: string, onStream: (s: MediaStream | null) => void, onState: (s: ScreenViewState) => void): () => void {
  let pc: RTCPeerConnection | null = null;
  let stopped = false;
  let connected = false;
  let tries = 0;
  const reset = () => {
    pc?.close();
    pc = null;
    connected = false;
    onStream(null);
  };
  const join = () => {
    if (stopped || connected) return;
    tries += 1;
    onState(tries > 3 ? "waiting" : "connecting");
    void send(streamId, me, ownerId, { t: "join" });
  };
  const stopListening = listen(streamId, me, (s) => {
    if (s.sender_id !== ownerId || s.payload.t !== "offer" || !s.payload.sdp) return;
    reset();
    const next = new RTCPeerConnection({ iceServers: ICE });
    pc = next;
    next.addEventListener("track", (e) => {
      if (pc !== next) return;
      onStream(e.streams[0] ?? new MediaStream([e.track]));
    });
    next.addEventListener("connectionstatechange", () => {
      if (pc !== next) return;
      if (next.connectionState === "connected") {
        connected = true;
        tries = 0;
        onState("playing");
      } else if (next.connectionState === "failed" || next.connectionState === "disconnected" || next.connectionState === "closed") {
        reset();
        join();
      }
    });
    void (async () => {
      await next.setRemoteDescription({ type: "offer", sdp: s.payload.sdp! });
      await next.setLocalDescription(await next.createAnswer());
      await gathered(next);
      if (pc === next && next.localDescription) await send(streamId, me, ownerId, { t: "answer", sdp: next.localDescription.sdp });
    })().catch(() => reset());
  });
  // Give the listener a moment to note where the hand-shakes start, then ask; ask again while nothing arrives.
  const first = setTimeout(join, 1200);
  const retry = setInterval(join, 7000);
  return () => {
    stopped = true;
    clearTimeout(first);
    clearInterval(retry);
    stopListening();
    if (pc) void send(streamId, me, ownerId, { t: "bye" });
    reset();
  };
}
