// Daily cleanup, called by the scheduler: deletes notifications seen more than
// 24 hours ago (unseen ones stay) and removed comments past their 30 days.
import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/jobs/cleanup")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.rpc("cleanup_read_notifications");
        if (error) return Response.json({ success: false }, { status: 500 });
        return Response.json({ success: true, result: data });
      },
    },
  },
});
