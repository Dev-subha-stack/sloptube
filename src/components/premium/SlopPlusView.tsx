"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PATREON_URL } from "@/components/Guide";
import { formatPrice, PLAN_TIERS } from "@/lib/premium/rules";
import { useSession } from "@/lib/store/session";
import { formatDate } from "@/lib/watch/format";
import { RazorpayCheckout } from "./RazorpayCheckout";

type Plan = { tier: string; label: string; price_cents: number };
type Status = { active: boolean; expires_at: string | null; tenure_badge: string | null };

const PERKS = [
  ["Uploads up to 200 MB", "Twice the normal 100 MB limit."],
  ["Slop+ badge", "Shown next to your name everywhere on the site."],
  ["Slop+ Lounge", "A members-only group chat."],
  ["Tenure badges", "Your badge changes at 1 month, 3 months, 6 months and 1 year of unbroken membership."],
] as const;

/** /slop-plus: what Slop+ gives, what it costs, and your membership. */
export function SlopPlusView() {
  const user = useSession((s) => s.user);
  const [plans, setPlans] = useState<Plan[]>(PLAN_TIERS.map((p) => ({ tier: p.tier, label: p.label, price_cents: p.defaultCents })));
  const [status, setStatus] = useState<Status | null>(null);
  const [razorpayAvailable, setRazorpayAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    void supabase.from("slop_plus_plans").select("tier, label, price_cents").order("days").then(({ data }) => {
      if (data?.length) setPlans(data as Plan[]);
    });
  }, []);
  useEffect(() => {
    if (!user) return setStatus(null);
    void supabase.rpc("slop_plus_status").then(({ data }) => setStatus(((data ?? [])[0] as Status | undefined) ?? null));
  }, [user]);

  return (
    <div className="mx-auto max-w-[900px] px-4 py-8" data-slop-plus>
      <div className="support-card rounded-2xl px-6 py-8">
        <p className="text-[13px] font-semibold uppercase tracking-wide opacity-90">Premium</p>
        <h1 className="mt-1 text-[32px] font-bold leading-10">Slop+</h1>
        <p className="mt-2 max-w-[520px] text-[15px] leading-6 opacity-95">Bigger uploads, a badge that grows with you, and a members-only chat. It also keeps sloptube running.</p>
        {status?.active && (
          <p className="mt-4 inline-block rounded-full bg-[var(--support-ink)] px-4 py-1.5 text-[13px] font-semibold text-[var(--support-from)]" data-slop-plus-active>
            You have {status.tenure_badge ?? "Slop+"} until {status.expires_at ? formatDate(status.expires_at) : "later"}
          </p>
        )}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {PERKS.map(([title, text]) => (
          <div key={title} className="rounded-xl border border-divider bg-surface p-4">
            <h2 className="text-[15px] font-medium text-text">{title}</h2>
            <p className="mt-1 text-[13px] leading-5 text-text-2">{text}</p>
          </div>
        ))}
      </div>

      <RazorpayCheckout signedIn={!!user} onAvailable={setRazorpayAvailable} />
      {razorpayAvailable === false && <>
      <h2 className="mb-3 mt-8 text-[18px] font-medium text-text">Existing plans</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {plans.map((p) => (
          <div key={p.tier} className="rounded-xl border border-divider bg-surface p-4 text-center" data-plan={p.tier}>
            <p className="text-[13px] text-text-2">{p.label}</p>
            <p className="mt-1 text-[28px] font-bold text-text">{formatPrice(p.price_cents)}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-xl border border-divider bg-surface p-5">
        <h2 className="text-[16px] font-medium text-text">Existing Patreon and gift process</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-[14px] leading-6 text-text-2">
          <li>Pay for the plan you want on our Patreon.</li>
          <li>
            Open a <Link href="/support" className="text-[var(--link)]">support ticket</Link> with your Patreon name. For a gift, add the username of the person it is for.
          </li>
          <li>Staff switch Slop+ on, usually within a day. The person gets a notification.</li>
        </ol>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href={PATREON_URL} target="_blank" rel="noopener noreferrer" className="btn-blue inline-flex">
            Get Slop+ on Patreon
          </a>
          <Link href="/support" className="btn-text">
            Open a ticket
          </Link>
        </div>
        <p className="mt-3 text-[12px] text-text-3">Paying by card directly on sloptube isn't available yet.</p>
      </div>
      </>}
    </div>
  );
}
