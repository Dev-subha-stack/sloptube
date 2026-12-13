"use client";

import { create } from "zustand";
import { supabase } from "@/integrations/supabase/client";
import { cleanNameStyle, type NameStyle } from "@/lib/names/style";

type State = {
  /** Lower-case username or channel handle to that person's name style. */
  byName: Record<string, NameStyle>;
  load: () => void;
  reload: () => void;
};

let loading = false;

/** Everyone's name colours and effects: public, loaded once per page visit. */
export const useNameStyles = create<State>((set) => ({
  byName: {},
  load: () => {
    if (loading || typeof window === "undefined") return;
    loading = true;
    void supabase.rpc("name_styles").then(({ data }) => {
      const byName: Record<string, NameStyle> = {};
      for (const row of (data ?? []) as { username: string | null; channel_handle: string | null; color: string | null; color2: string | null; effect: string }[]) {
        const style = cleanNameStyle(row);
        if (!style) continue;
        if (row.username) byName[row.username.toLowerCase()] = style;
        if (row.channel_handle) byName[row.channel_handle.toLowerCase()] = style;
      }
      set({ byName });
    });
  },
  reload: () => {
    loading = false;
    useNameStyles.getState().load();
  },
}));
