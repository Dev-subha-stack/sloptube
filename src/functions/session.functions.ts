// What every page needs about the visitor: backend settings, the signed in
// person, evaluated flags, the admin flag panel and maintenance/ban state.
// Called by the root route's loader. During server rendering there is no
// session (it lives in the browser), so it answers for a signed out visitor;
// the browser calls it again with the session once it has loaded.
import { createServerFn } from "@tanstack/react-start";

async function safeSessionLookup<T>(label: string, lookup: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await lookup();
  } catch (error) {
    // Session/bootstrap requests are shared by every route. A temporary
    // backend failure should not take down the entire app.
    console.warn(`[session bootstrap] ${label} failed; using restricted defaults.`, error);
    return fallback;
  }
}

export const getSessionState = createServerFn({ method: "GET" }).handler(async () => {
  const { getCurrentUser, toSessionUser } = await import("@/lib/auth");
  const { evaluateAllFlags, getFlags } = await import("@/lib/flags");
  const { readPublicSupabaseConfig } = await import("@/lib/supabase/env");
  const { createClient } = await import("@/lib/supabase/server");
  const { evaluateFlag } = await import("@/lib/flags-core");
  const { flagPanelOn, panelFlagStates } = await import("@/lib/flag-panel-server");

  const config = readPublicSupabaseConfig();
  // Authentication is verified by getCurrentUser. If the auth service is
  // temporarily unreachable, treat this request as signed out and let the
  // browser retry once it has restored its session connection.
  const user = config ? await safeSessionLookup("authentication", () => getCurrentUser(), null) : null;
  const flags = config
    ? await safeSessionLookup("feature flags", () => evaluateAllFlags(user?.id ?? null), {})
    : {};

  // Keep permissions fail-closed. Failure to verify admin status must never
  // grant admin access; a missing profile result must not crash the root route.
  let admin = false;
  let banned = false;
  if (user) {
    const supabase = await safeSessionLookup("permission client", () => createClient(), null);
    if (supabase) {
      const [adminResult, profileResult] = await Promise.allSettled([
        supabase.rpc("is_admin"),
        supabase.from("profiles").select("banned_at").eq("id", user.id).maybeSingle(),
      ]);
      if (adminResult.status === "fulfilled") {
        admin = adminResult.value.data === true && !adminResult.value.error;
      } else {
        console.warn("[session bootstrap] admin verification failed; admin access remains disabled.", adminResult.reason);
      }
      if (profileResult.status === "fulfilled") {
        banned = Boolean((profileResult.value.data as { banned_at?: string | null } | null)?.banned_at);
      } else {
        console.warn("[session bootstrap] profile status lookup failed; continuing without profile status.", profileResult.reason);
      }
    }
  }

  let maintenance = false;
  if (config) {
    const snapshot = await safeSessionLookup(
      "maintenance flag",
      () => getFlags(),
      { source: "fallback" as const, flags: [] },
    );
    const row = snapshot.flags.find((flag) => flag.key === "maintenance");
    maintenance = evaluateFlag(row, user?.id ?? null) && !admin;
  }

  let flagPanel = null as Awaited<ReturnType<typeof panelFlagStates>> | null;
  if (user && admin) {
    const gate = await safeSessionLookup("admin panel permission", () => flagPanelOn(), { error: "unavailable" as const });
    if (!("error" in gate)) {
      flagPanel = await safeSessionLookup("admin panel flags", () => panelFlagStates(gate.userId), null);
    }
  }

  return {
    config,
    user: user ? toSessionUser(user) : null,
    email: user?.email ?? null,
    flags,
    admin,
    banned,
    maintenance,
    flagPanel,
  };
});

export type SessionState = Awaited<ReturnType<typeof getSessionState>>;
