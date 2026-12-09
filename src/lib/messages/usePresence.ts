"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type DmPresence = { online: boolean; last_seen: string | null; typing: boolean };
export type GroupPresence = { typing: string[]; online: number };

/**
 * Keeps this account marked online while a chat is open, says whether it is
 * typing there, and returns what the database says about the other side.
 * `chat` is "dm:<their id>" or "group:<group id>"; `draft` is the composer text.
 */
export function usePresence<T extends DmPresence | GroupPresence>(chat: string | null, draft: string): T | null {
  const [state, setState] = useState<T | null>(null);
  const lastKey = useRef(0);
  const prev = useRef(draft);
  if (prev.current !== draft) {
    prev.current = draft;
    if (draft) lastKey.current = Date.now();
    else lastKey.current = 0;
  }
  useEffect(() => {
    setState(null);
    if (!chat) return;
    let live = true;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      const { data } = await supabase.rpc("presence_sync", { p_chat: chat, p_typing: Date.now() - lastKey.current < 5000 });
      if (live && data && typeof data === "object") setState(data as T);
    };
    void tick();
    const t = setInterval(() => void tick(), 4000);
    return () => {
      live = false;
      clearInterval(t);
      void supabase.rpc("presence_sync", { p_chat: chat, p_typing: false });
    };
  }, [chat]);
  return state;
}
