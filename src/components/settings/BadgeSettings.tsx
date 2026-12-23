"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/store/session";
import { useStaff } from "@/lib/store/staff";
import { CustomRoleBadge } from "@/components/admin/RoleBadge";

type MyBadge = { badge_key: string; badge_name: string; badge_color: string; icon_emoji: string | null; hidden: boolean };

/** Settings > Appearance > Your badges: untick a badge to stop showing it next to your name, for everyone. */
export function BadgeSettings() {
  const user = useSession((s) => s.user);
  const reloadBadges = useStaff((s) => s.reload);
  const [badges, setBadges] = useState<MyBadge[] | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.rpc("my_badges");
    setBadges((data ?? []) as MyBadge[]);
  }, []);
  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  if (!user || !badges || badges.length === 0) return null;

  async function toggle(b: MyBadge, show: boolean) {
    if (!user) return;
    setBadges((list) => (list ?? []).map((x) => (x.badge_key === b.badge_key ? { ...x, hidden: !show } : x)));
    const { error } = show
      ? await supabase.from("profile_hidden_badges").delete().eq("user_id", user.id).eq("badge_key", b.badge_key)
      : await supabase.from("profile_hidden_badges").upsert({ user_id: user.id, badge_key: b.badge_key });
    setNote(error ? "That badge couldn't be changed. Try again." : null);
    if (error) void load();
    else reloadBadges();
  }

  return (
    <div data-badge-settings>
      <p className="text-[13px] text-text-2">Your badges</p>
      <p className="mt-1 text-[12px] text-text-3">Untick a badge to hide it next to your name. This changes what everyone sees.</p>
      <div className="mt-2 space-y-2">
        {badges.map((b) => (
          <label key={b.badge_key} className="flex items-center gap-3 text-[14px] text-text">
            <input type="checkbox" checked={!b.hidden} onChange={(e) => void toggle(b, e.target.checked)} className="h-4 w-4 accent-[var(--link)]" aria-label={`Show ${b.badge_name} badge`} />
            <CustomRoleBadge name={b.badge_name} color={b.badge_color} emoji={b.icon_emoji} />
            <span className="text-[12px] text-text-2">{b.hidden ? "Hidden" : "Shown"}</span>
          </label>
        ))}
      </div>
      {note && <p className="mt-2 text-[13px] text-[var(--error)]">{note}</p>}
    </div>
  );
}
