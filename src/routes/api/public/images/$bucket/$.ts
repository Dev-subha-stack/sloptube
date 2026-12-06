// Public image address for profile pictures and channel banners. The files sit in
// private storage; this serves only those folders' images (and channel emojis), read only.
import { createFileRoute } from "@tanstack/react-router";

const BUCKETS = new Set(["avatars", "banners", "emojis", "posts", "badges", "group-avatars", "announcements", "gifs"]);
const PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/\d{1,16}\.(png|webp|jpg|jpeg|gif|mp4)$/;
const TYPES: Record<string, string> = {
  png: "image/png",
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
};

export const Route = createFileRoute("/api/public/images/$bucket/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const bucket = params.bucket;
        const path = String((params as { _splat?: string })._splat ?? "");
        const m = PATH.exec(path);
        const ext = m?.[1];
        if (!BUCKETS.has(bucket) || !ext) return new Response("Not found", { status: 404 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        if (ext === "mp4") {
          // Announcement videos are too big to pass through: hand the player a short-lived link.
          if (bucket !== "announcements") return new Response("Not found", { status: 404 });
          const signed = await supabaseAdmin.storage.from(bucket).createSignedUrl(path, 3600);
          if (signed.error || !signed.data?.signedUrl) return new Response("Not found", { status: 404 });
          const base = (process.env["VITE_SUPABASE_URL"] ?? process.env["SUPABASE_URL"] ?? "").replace(/\/$/, "");
          const url = signed.data.signedUrl.startsWith("http") ? signed.data.signedUrl : `${base}/storage/v1${signed.data.signedUrl}`;
          return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "private, max-age=1800" } });
        }
        const { data, error } = await supabaseAdmin.storage.from(bucket).download(path);
        if (error || !data) return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
        return new Response(data, {
          headers: {
            "Content-Type": TYPES[ext] ?? "application/octet-stream",
            // File names change on every upload, so a stored copy never goes stale.
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
