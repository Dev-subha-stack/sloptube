"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/store/session";

type Gift = { id: string; message: string };

/** A full-screen card the moment someone gifts this account Slop+ (and on the next visit if they were away). */
export function GiftPopup() {
  const userId = useSession((s) => s.user?.id ?? null);
  const [gift, setGift] = useState<Gift | null>(null);

  const check = useCallback(async () => {
    if (!userId) return setGift(null);
    const { data } = await supabase.from("notifications").select("id, message").eq("user_id", userId).eq("type", "slop_plus_gift").eq("read", false).order("created_at", { ascending: false }).limit(1);
    setGift((data?.[0] as Gift | undefined) ?? null);
  }, [userId]);

  useEffect(() => {
    void check();
    if (!userId) return;
    const channel = supabase
      .channel(`gift-${userId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, (p) => {
        if ((p.new as { type?: string }).type === "slop_plus_gift") void check();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, check]);

  if (!gift) return null;
  const close = () => {
    const id = gift.id;
    setGift(null);
    void supabase.rpc("mark_notifications_read", { ids: [id] });
  };
  return (
    <div className="fixed inset-0 z-[200] grid place-items-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-labelledby="gift-title" data-gift-popup>
      <div className="anim-pop w-full max-w-[380px] rounded-[20px] border border-[#f97316]/50 bg-surface p-7 text-center shadow-[0_24px_80px_rgba(249,115,22,0.35)]">
        <div className="text-[64px] leading-none" aria-hidden>
          🎁
        </div>
        <h2 id="gift-title" className="mt-4 text-[22px] font-bold text-text">
          You got Slop+ Premium!
        </h2>
        <p className="mt-2 text-[15px] text-text-2">{gift.message}</p>
        <p className="mt-3 text-[13px] text-text-3">200 MB uploads, your Slop+ badge and the Slop+ Lounge are unlocked.</p>
        <div className="mt-6 flex justify-center gap-2">
          <Link href="/slop-plus" onClick={close} className="btn-text">
            See my perks
          </Link>
          <button type="button" onClick={close} className="btn-blue" autoFocus>
            Awesome
          </button>
        </div>
      </div>
    </div>
  );
}
