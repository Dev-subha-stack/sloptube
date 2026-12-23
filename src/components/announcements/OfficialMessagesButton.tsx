"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CampaignIcon } from "@/components/icons";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/store/session";

/** Top-bar shortcut and unread count for official SlopTube messages. */
export function OfficialMessagesButton() {
  const userId = useSession((s) => s.user?.id ?? null);
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(async () => {
    if (!userId) {
      setUnread(0);
      return;
    }
    const { data, error } = await supabase.rpc("system_unread_count");
    if (!error) setUnread(Number(data) || 0);
  }, [userId]);

  useEffect(() => {
    void refresh();
    const onRead = () => void refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 60_000);
    window.addEventListener("sloptube:official-messages-read", onRead);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("sloptube:official-messages-read", onRead);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const label = unread > 0 ? "Official messages, " + unread + " unread" : "Official messages";
  return (
    <Link
      href="/updates#official-messages"
      aria-label={label}
      title="Official messages"
      className="press relative grid h-8 w-8 place-items-center rounded-full text-icon hover:bg-hover sm:h-10 sm:w-10"
      data-official-messages-button
    >
      <CampaignIcon className="h-6 w-6" />
      {unread > 0 && (
        <span className="anim-pop absolute right-0.5 top-0.5 min-w-4 rounded-full bg-red px-1 text-center text-[11px] font-medium leading-4 text-white" data-official-messages-badge={unread}>
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
