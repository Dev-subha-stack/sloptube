// POST /api/admin/videos/purge-dead — staff with the "manage videos" power delete, for good, every video that
// failed, never finished uploading (over a day old) or sits in a trash. Works in small batches: the page calls
// again until `remaining` is 0.
import { createFileRoute } from "@tanstack/react-router";

const BATCH = 20;
const noStore = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => Response.json({ error }, { status, headers: noStore });

export const Route = createFileRoute("/api/admin/videos/purge-dead")({
  server: {
    handlers: {
      POST: async () => {
        const { createClient } = await import("@/lib/supabase/server");
        const db = await createClient();
        if (!db) return fail("no_db", 503);
        const { data: allowed } = await db.rpc("has_permission", { perm: "manage_videos" });
        if (allowed !== true) return fail("not_allowed", 403);
        const { data: me } = await db.auth.getUser();

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const stale = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const dead = `status.eq.failed,deleted_at.not.is.null,and(status.in.(uploading,uploaded),created_at.lt.${stale})`;
        const { data: rows, error } = await supabaseAdmin.from("videos").select("id, owner_id, hls_key").or(dead).limit(BATCH);
        if (error) return fail("read_failed", 500);
        const videos = rows ?? [];

        const store = supabaseAdmin.storage.from("videos");
        await Promise.all(
          videos.map(async (v) => {
            const folder = `uploads/${v.owner_id}/${v.id}`;
            const { data: files } = await store.list(folder, { limit: 1000 });
            const paths = (files ?? []).map((f) => `${folder}/${f.name}`);
            if (paths.length) await store.remove(paths);
          }),
        );
        // Files kept elsewhere (R2) go to the cleanup queue the encoder worker empties.
        const outside = videos.filter((v) => v.hls_key && !v.hls_key.startsWith("uploads/"));
        if (outside.length) await supabaseAdmin.from("storage_cleanup").insert(outside.map((v) => ({ video_id: v.id, prefix: `hls/${v.id}/` })));

        let deleted = 0;
        if (videos.length) {
          const { error: delError, count } = await supabaseAdmin.from("videos").delete({ count: "exact" }).in("id", videos.map((v) => v.id));
          if (delError) return fail("delete_failed", 500);
          deleted = count ?? videos.length;
          await supabaseAdmin.from("mod_log").insert({
            actor_id: me.user?.id ?? null,
            action: "delete_video",
            target_kind: "video",
            target_id: null,
            target_label: `${deleted} failed and trashed videos`,
            reason: "Cleanup: failed and trashed videos deleted for good",
          });
        }
        const { count: remaining } = await supabaseAdmin.from("videos").select("id", { count: "exact", head: true }).or(dead);
        return Response.json({ deleted, remaining: remaining ?? 0 }, { headers: noStore });
      },
    },
  },
});
