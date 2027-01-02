import { supabase } from "@/integrations/supabase/client";

export type CheckoutPlan = { tier: string; label: string; amount_minor: number; currency: string };
type Result = { data: unknown; error: { code?: string; message: string } | null };
const checkoutDb = supabase as unknown as { rpc: (name: string, args?: Record<string, unknown>) => PromiseLike<Result> };

export async function checkoutPlans(): Promise<{ plans: CheckoutPlan[]; available: boolean }> {
  const { data, error } = await checkoutDb.rpc("list_slop_plus_checkout_plans");
  if (error) return { plans: [], available: false };
  const plans = (Array.isArray(data) ? data : []).filter((p): p is CheckoutPlan =>
    !!p && typeof p.tier === "string" && typeof p.label === "string" && Number.isInteger(p.amount_minor) &&
    p.amount_minor > 0 && typeof p.currency === "string" && /^[A-Z]{3}$/.test(p.currency));
  return { plans, available: plans.length > 0 };
}

export async function startRazorpayCheckout(tier: string): Promise<string | null> {
  const { data, error } = await checkoutDb.rpc("create_slop_plus_checkout", { p_tier: tier });
  if (error || !data || typeof data !== "object") return null;
  const url = (data as { checkout_url?: unknown }).checkout_url;
  if (typeof url !== "string") return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !(parsed.hostname === "rzp.io" || parsed.hostname === "razorpay.com" || parsed.hostname.endsWith(".razorpay.com"))) return null;
    return parsed.href;
  } catch { return null; }
}

export function checkoutPrice(plan: CheckoutPlan): string {
  try {
    const formatter = new Intl.NumberFormat(undefined, { style: "currency", currency: plan.currency });
    const decimals = formatter.resolvedOptions().maximumFractionDigits ?? 2;
    return formatter.format(plan.amount_minor / 10 ** decimals);
  } catch { return `${plan.amount_minor} ${plan.currency} minor units`; }
}
