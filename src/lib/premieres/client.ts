import { supabase } from "@/integrations/supabase/client";

/** Database contract for the premiere feature. See ops/premieres-and-snips.md. */
export type Premiere = {
  video_id: string;
  title: string;
  thumbnail: string | null;
  channel_name: string;
  scheduled_at: string;
  status: "scheduled" | "live" | "ended" | "cancelled";
};

type RpcResult = { data: unknown; error: { code?: string; message: string } | null };
// These RPCs are added by the database migration when premieres are enabled.
const premiereDb = supabase as unknown as { rpc: (name: string, args?: Record<string, unknown>) => PromiseLike<RpcResult> };

export function premiereUnavailable(error: RpcResult["error"]): boolean {
  return !!error && (error.code === "PGRST202" || error.code === "42883");
}

function readPremiere(value: unknown): Premiere | null {
  if (!value || typeof value !== "object") return null;
  const r = value as Record<string, unknown>;
  if (typeof r.video_id !== "string" || typeof r.scheduled_at !== "string" || !Number.isFinite(Date.parse(r.scheduled_at)) ||
      !["scheduled", "live", "ended", "cancelled"].includes(String(r.status))) return null;
  return {
    video_id: r.video_id, scheduled_at: r.scheduled_at, status: r.status as Premiere["status"],
    title: String(r.title ?? "Untitled video"), channel_name: String(r.channel_name ?? ""),
    thumbnail: typeof r.thumbnail === "string" ? r.thumbnail : null,
  };
}

export async function getPremiere(videoId: string) {
  const { data, error } = await premiereDb.rpc("get_video_premiere", { p_video_id: videoId });
  const row = Array.isArray(data) ? data[0] : data;
  return { premiere: readPremiere(row), error };
}

export async function listPremieres() {
  const { data, error } = await premiereDb.rpc("list_upcoming_premieres");
  return { premieres: Array.isArray(data) ? data.map(readPremiere).filter((r): r is Premiere => !!r && (r.status === "scheduled" || r.status === "live")) : [], error };
}

export async function schedulePremiere(videoId: string, scheduledAt: string) {
  return (await premiereDb.rpc("schedule_video_premiere", { p_video_id: videoId, p_scheduled_at: scheduledAt })).error;
}

export async function cancelPremiere(videoId: string) {
  return (await premiereDb.rpc("cancel_video_premiere", { p_video_id: videoId })).error;
}

/** Value for a local datetime input, without shifting the creator's time zone. */
export function localDateTime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function futurePremiere(value: string, now = Date.now()): string | null {
  const time = new Date(value).getTime();
  return Number.isFinite(time) && time > now ? new Date(time).toISOString() : null;
}
