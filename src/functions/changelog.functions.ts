// Sends the newest release notes from the official SlopTube account, once per version,
// and only from the published site (never from a preview). Anyone's visit may trigger it:
// the text comes from the code, not from the caller, and the database keeps one per version.
import { createServerFn } from "@tanstack/react-start";
import { LATEST_CHANGELOG } from "@/lib/changelog";
import { isPreviewHost } from "@/lib/launch/hosts";

export const announceRelease = createServerFn({ method: "POST" }).handler(async () => {
  const entry = LATEST_CHANGELOG;
  if (!entry) return { sent: false, published: false };
  const { getRequest } = await import("@tanstack/react-start/server");
  if (isPreviewHost(new URL(getRequest().url).hostname)) return { sent: false, published: false };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("system_publish_changelog", { p_version: entry.version, p_title: entry.title, p_body: entry.body });
  return { sent: !error && data === true, published: !error };
});
