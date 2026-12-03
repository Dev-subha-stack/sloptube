// Notes which network and device an account was used from, so staff with the
// power can spot linked accounts. Only one-way hashes are stored, never the address.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function sha256(text: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const recordSignal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { device: string }) => ({ device: String(d?.device ?? "").toLowerCase().replace(/[^a-f0-9]/g, "").slice(0, 64) }))
  .handler(async ({ data, context }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const headers = getRequest().headers;
    const ip = (headers.get("cf-connecting-ip") ?? headers.get("x-forwarded-for")?.split(",")[0] ?? "").trim();
    const pepper = process.env["SUPABASE_PROJECT_ID"] ?? process.env["SUPABASE_URL"] ?? "sloptube";
    const ipHash = ip ? await sha256(`${pepper}:${ip}`) : "";
    if (!ipHash && !data.device) return { ok: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("record_access_signal", { p_user_id: context.userId, p_ip_hash: ipHash, p_device_hash: data.device });
    return { ok: !error };
  });
