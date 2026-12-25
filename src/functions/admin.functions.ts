import { createServerFn } from "@tanstack/react-start";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Delete one staff application after the caller's database permission has been checked. */
export const deleteStaffApplication = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    if (typeof data.id !== "string" || !UUID.test(data.id)) return { ok: false as const, error: "bad_request" };
    const db = await import("@/lib/supabase/server").then((m) => m.createClient());
    if (!db) return { ok: false as const, error: "unavailable" };
    const { data: allowed, error: permissionError } = await db.rpc("has_permission", { perm: "manage_applications" });
    if (permissionError || allowed !== true) return { ok: false as const, error: "not_allowed" };

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: removed, error } = await supabaseAdmin
        .from("staff_applications")
        .delete()
        .eq("id", data.id.toLowerCase())
        .select("id")
        .maybeSingle();
      if (error) return { ok: false as const, error: "delete_failed" };
      if (!removed) return { ok: false as const, error: "not_found" };
      return { ok: true as const };
    } catch {
      return { ok: false as const, error: "unavailable" };
    }
  });

