"use client";

import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { recordSignal } from "@/functions/signal.functions";
import { supabase } from "@/integrations/supabase/client";
import { TIMEOUT_TIERS } from "@/lib/premium/rules";
import { useSession } from "@/lib/store/session";

async function deviceHash(): Promise<string> {
  const parts = [navigator.userAgent, navigator.language, `${screen.width}x${screen.height}x${screen.colorDepth}`, Intl.DateTimeFormat().resolvedOptions().timeZone, String(navigator.hardwareConcurrency ?? ""), navigator.platform ?? ""];
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(parts.join("|"))));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Once per browser session: note the network and device this account is used from (hashed). */
function AccessSignal() {
  const userId = useSession((s) => s.user?.id ?? null);
  const send = useServerFn(recordSignal);
  useEffect(() => {
    if (!userId) return;
    const key = `sloptube-signal-${userId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      return;
    }
    void deviceHash()
      .then((device) => send({ data: { device } }))
      .catch(() => undefined);
  }, [userId, send]);
  return null;
}

/** A line under the top bar while the signed-in person is timed out. */
function TimeoutNotice() {
  const userId = useSession((s) => s.user?.id ?? null);
  const [t, setT] = useState<{ tier: number; reason: string; expires_at: string } | null>(null);
  useEffect(() => {
    if (!userId) return setT(null);
    let live = true;
    void supabase.rpc("my_timeout").then(({ data }) => {
      if (live) setT(((data ?? [])[0] as { tier: number; reason: string; expires_at: string } | undefined) ?? null);
    });
    return () => {
      live = false;
    };
  }, [userId]);
  if (!t) return null;
  const tier = TIMEOUT_TIERS.find((x) => x.tier === t.tier);
  return (
    <div role="status" data-timeout-notice={t.tier} className="border-b border-divider bg-surface px-4 py-2.5 text-[13px] leading-5 text-text sm:px-6">
      <span className="mr-2 rounded-[2px] bg-[var(--error)] px-1.5 py-0.5 text-[11px] font-medium uppercase text-[var(--badge-text)]">Timeout · Tier {t.tier}</span>
      {tier?.cannot ?? "Some actions are blocked"} until {new Date(t.expires_at).toLocaleString()}.{t.reason ? ` Reason: ${t.reason}` : ""}
    </div>
  );
}

export function SessionExtras() {
  return (
    <>
      <AccessSignal />
      <TimeoutNotice />
    </>
  );
}
