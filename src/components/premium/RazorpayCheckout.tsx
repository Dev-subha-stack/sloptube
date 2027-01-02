"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { checkoutPlans, checkoutPrice, startRazorpayCheckout, type CheckoutPlan } from "@/lib/premium/checkout";

export function RazorpayCheckout({ signedIn, onAvailable }: { signedIn: boolean; onAvailable: (available: boolean) => void }) {
  const [plans, setPlans] = useState<CheckoutPlan[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [tier, setTier] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void checkoutPlans().then(({ plans }) => {
      if (active) { setPlans(plans); setTier(plans[0]?.tier ?? ""); onAvailable(plans.length > 0); }
    }).catch(() => { if (active) onAvailable(false); }).finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [onAvailable]);

  async function checkout() {
    setBusy(true);
    setError("");
    try {
      const url = await startRazorpayCheckout(tier);
      if (url) { window.location.assign(url); return; }
      setError("Checkout could not be started. Please try again.");
    } catch { setError("Checkout could not be started. Please try again."); }
    finally { setBusy(false); }
  }

  return (
    <section className="mt-6 rounded-xl border border-divider bg-surface p-5" aria-label="Razorpay checkout">
      <h2 className="text-[16px] font-medium text-text">Razorpay checkout</h2>
      {!loaded ? <p className="mt-2 text-[13px] text-text-2">Loading checkout options…</p> : !plans.length ? (
        <p className="mt-2 text-[13px] text-text-2">Razorpay checkout is awaiting backend setup.</p>
      ) : <>
        <label className="mt-3 block text-[14px] text-text-2">Choose a plan
          <select value={tier} onChange={(e) => setTier(e.target.value)} className="mt-1 block w-full rounded border border-divider bg-surface px-3 py-2 text-text">
            {plans.map((p) => <option key={p.tier} value={p.tier}>{p.label} · {checkoutPrice(p)}</option>)}
          </select>
        </label>
        {signedIn ? <button type="button" disabled={busy || !tier} onClick={() => void checkout()} className="btn-blue mt-3 disabled:opacity-50">{busy ? "Opening checkout…" : "Continue to Razorpay"}</button> :
          <Link href="/login?next=%2Fslop-plus" className="btn-blue mt-3 inline-flex">Sign in to continue</Link>}
      </>}
      {error && <p role="alert" className="mt-2 text-[13px] text-[var(--error)]">{error}</p>}
    </section>
  );
}
