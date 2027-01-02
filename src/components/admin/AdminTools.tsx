"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePerms } from "@/lib/store/perms";
import { useSession } from "@/lib/store/session";
import { useStaff } from "@/lib/store/staff";
import { formatPrice, googleFormProblem, GRANT_DURATIONS, parsePrice, TIMEOUT_TIERS, timeoutMinutes, type TimeoutUnit } from "@/lib/premium/rules";
import { formatDate, timeAgo } from "@/lib/watch/format";
import { TicketThread, type Ticket } from "@/components/support/SupportView";
import { card } from "./AdminShell";
import { deleteStaffApplication } from "@/functions/admin.functions";
import { matchesStaffSearch, STAFF_OPENINGS } from "@/lib/staff/hiring";

const field = "mt-1 block w-full rounded-[4px] border border-[var(--input-border)] bg-transparent px-3 py-2 text-[14px] text-text outline-none focus:border-[var(--focus)]";
const label = "block text-[13px] text-text-2";
type Note = { ok: boolean; text: string } | null;

function NoteLine({ note }: { note: Note }) {
  if (!note) return null;
  return (
    <p role="status" className={`mt-3 text-[13px] ${note.ok ? "text-text-2" : "text-[var(--error)]"}`}>
      {note.text}
    </p>
  );
}

function problem(message: string): string {
  if (message.includes("forbidden") || message.includes("not_admin")) return "Your role doesn't allow this.";
  if (message.includes("username_taken")) return "That username is taken.";
  if (message.includes("username_invalid")) return "Usernames are 3 to 24 letters, numbers or underscores.";
  if (message.includes("display_name_invalid")) return "Display names are 1 to 50 characters.";
  if (message.includes("cannot_timeout_admin") || message.includes("not_allowed")) return "Admins and the owner can't be timed out or banned.";
  if (message.includes("title_invalid")) return "Titles are 1 to 100 characters.";
  if (message.includes("invalid_duration")) return "Pick a length between one minute and one year.";
  if (message.includes("no_text")) return "This comment's text wasn't kept, so it can't be restored.";
  if (message.includes("invalid_price")) return "Enter a price between $0 and $10,000.";
  return "Something went wrong. Try again.";
}

type Person = { id: string; username: string; display_name: string };

/** Admin > User tools: time out, rename, and (admins) give Slop+ to one account. */
export function UserTools() {
  const isAdmin = usePerms((s) => s.isAdmin);
  const perms = usePerms((s) => s.perms);
  const reloadBadges = useStaff((s) => s.reload);
  const [query, setQuery] = useState("");
  const [person, setPerson] = useState<Person | null>(null);
  const [active, setActive] = useState<{ tier: number; reason: string; expires_at: string } | null>(null);
  const [note, setNote] = useState<Note>(null);
  const [tier, setTier] = useState(1);
  const [amount, setAmount] = useState("1");
  const [unit, setUnit] = useState<TimeoutUnit>("hours");
  const [reason, setReason] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [gift, setGift] = useState<string>("1m");
  const [silent, setSilent] = useState(false);
  const canTimeout = isAdmin || perms?.has("timeout_users") === true || perms?.has("ban_users") === true;
  const canRename = isAdmin || perms?.has("edit_usernames") === true;

  const find = useCallback(async (raw: string) => {
    const name = raw.trim().replace(/^@/, "").toLowerCase();
    if (!name) return;
    setNote(null);
    const { data } = await supabase.from("profiles").select("id, username, display_name").eq("username", name).maybeSingle();
    if (!data) {
      setPerson(null);
      return setNote({ ok: false, text: `Nobody is called @${name}.` });
    }
    const p = data as Person;
    setPerson(p);
    setUsername(p.username);
    setDisplayName(p.display_name);
    const { data: t } = await supabase
      .from("user_timeouts")
      .select("tier, reason, expires_at")
      .eq("user_id", p.id)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("tier", { ascending: false })
      .limit(1);
    setActive(((t ?? [])[0] as typeof active) ?? null);
  }, []);

  useEffect(() => {
    const u = new URLSearchParams(window.location.search).get("u");
    if (u) {
      setQuery(u);
      void find(u);
    }
  }, [find]);

  async function timeOut(e: FormEvent) {
    e.preventDefault();
    if (!person) return;
    const minutes = timeoutMinutes(Number(amount), unit);
    if (!minutes) return setNote({ ok: false, text: "Pick a length between one minute and one year." });
    const { error } = await supabase.rpc("admin_set_timeout", { p_user_id: person.id, p_tier: tier, p_minutes: minutes, p_reason: reason });
    if (error) return setNote({ ok: false, text: problem(error.message) });
    setNote({ ok: true, text: `@${person.username} has a Tier ${tier} timeout.` });
    void find(person.username);
  }

  async function clearTimeout_() {
    if (!person) return;
    const { error } = await supabase.rpc("admin_clear_timeout", { p_user_id: person.id });
    if (error) return setNote({ ok: false, text: problem(error.message) });
    setNote({ ok: true, text: "Timeout ended." });
    void find(person.username);
  }

  async function rename(e: FormEvent) {
    e.preventDefault();
    if (!person) return;
    const { error } = await supabase.rpc("admin_reset_user_identity", { p_user_id: person.id, p_username: username, p_display_name: displayName, p_reason: "" });
    if (error) return setNote({ ok: false, text: problem(error.message) });
    setNote({ ok: true, text: "Username and display name saved." });
    setQuery(username.trim().toLowerCase());
    void find(username);
    reloadBadges();
  }

  async function giveSlopPlus(e: FormEvent) {
    e.preventDefault();
    if (!person) return;
    const { error } = await supabase.rpc("slop_plus_grant", { p_recipient_id: person.id, p_duration_key: gift, p_silent: silent });
    if (error) return setNote({ ok: false, text: problem(error.message) });
    setNote({ ok: true, text: silent ? `@${person.username} now has Slop+ (no notice sent).` : `@${person.username} now has Slop+ and was told about the gift.` });
    reloadBadges();
  }

  return (
    <div data-admin-usertools>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void find(query);
        }}
        className="flex max-w-[420px] gap-2"
      >
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="@username" aria-label="Find a user" className={`${field} !mt-0`} />
        <button type="submit" className="btn-blue shrink-0">
          Find
        </button>
      </form>
      <NoteLine note={note} />
      {person && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2" data-usertools-person={person.username}>
          {canTimeout && (
            <form onSubmit={timeOut} className={`${card} p-4`}>
              <h2 className="text-[16px] font-medium text-text">Timeout for @{person.username}</h2>
              {active ? (
                <p className="mt-1 text-[13px] text-[var(--error)]" data-active-timeout>
                  Tier {active.tier} until {formatDate(active.expires_at)} ({timeAgo(active.expires_at)}){active.reason ? `: ${active.reason}` : ""}{" "}
                  <button type="button" onClick={() => void clearTimeout_()} className="font-medium text-[var(--link)]">
                    End now
                  </button>
                </p>
              ) : (
                <p className="mt-1 text-[13px] text-text-2">No timeout right now.</p>
              )}
              <div className="mt-3 space-y-1">
                {TIMEOUT_TIERS.map((t) => (
                  <label key={t.tier} className="flex items-start gap-2 rounded-[2px] px-1 py-1 text-[14px] text-text hover:bg-hover">
                    <input type="radio" name="tier" checked={tier === t.tier} onChange={() => setTier(t.tier)} className="mt-1 accent-[var(--link)]" />
                    <span>
                      <span className="font-medium">{t.label}</span>
                      <span className="block text-[12px] text-text-2">
                        {t.can}. {t.cannot}.
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <label className={label}>
                  Length
                  <input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${field} w-[100px]`} aria-label="Timeout length" />
                </label>
                <label className={label}>
                  Unit
                  <select value={unit} onChange={(e) => setUnit(e.target.value as TimeoutUnit)} className={field} aria-label="Timeout unit">
                    <option value="minutes">Minutes</option>
                    <option value="hours">Hours</option>
                    <option value="days">Days</option>
                  </select>
                </label>
              </div>
              <label className={`${label} mt-3`}>
                Reason (shown in the mod log)
                <input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} className={field} />
              </label>
              <button type="submit" className="btn-blue mt-4">
                Start timeout
              </button>
            </form>
          )}
          <div className="space-y-4">
            {canRename && (
              <form onSubmit={rename} className={`${card} p-4`}>
                <h2 className="text-[16px] font-medium text-text">Reset username and display name</h2>
                <label className={`${label} mt-3`}>
                  Username
                  <input value={username} maxLength={24} onChange={(e) => setUsername(e.target.value)} className={field} />
                </label>
                <label className={`${label} mt-3`}>
                  Display name
                  <input value={displayName} maxLength={50} onChange={(e) => setDisplayName(e.target.value)} className={field} />
                </label>
                <button type="submit" className="btn-blue mt-4">
                  Save names
                </button>
              </form>
            )}
            {isAdmin && (
              <form onSubmit={giveSlopPlus} className={`${card} p-4`} data-grant-slop-plus>
                <h2 className="text-[16px] font-medium text-text">Give Slop+ for free</h2>
                <label className={`${label} mt-3`}>
                  How long
                  <select value={gift} onChange={(e) => setGift(e.target.value)} className={field} aria-label="Slop+ length">
                    {GRANT_DURATIONS.map((d) => (
                      <option key={d.key} value={d.key}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="mt-3 flex items-center gap-2 text-[14px] text-text">
                  <input type="checkbox" checked={silent} onChange={(e) => setSilent(e.target.checked)} className="h-4 w-4 accent-[var(--link)]" />
                  Give silently (no gift notification)
                </label>
                <button type="submit" className="btn-blue mt-4">
                  Give Slop+
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

type Plan = { tier: string; label: string; days: number; price_cents: number };

/** Admin > Slop+: prices, members and gifts. Admins only. */
export function SlopPlusAdmin() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [members, setMembers] = useState<{ user_id: string; expires_at: string; consecutive_since: string; is_free_grant: boolean; profile: { username: string } | null }[]>([]);
  const [note, setNote] = useState<Note>(null);

  const refresh = useCallback(async () => {
    const [p, m] = await Promise.all([
      supabase.from("slop_plus_plans").select("tier, label, days, price_cents").order("days"),
      supabase
        .from("slop_plus_subscriptions")
        .select("user_id, expires_at, consecutive_since, is_free_grant, profile:profiles!slop_plus_subscriptions_user_id_fkey(username)")
        .gt("expires_at", new Date().toISOString())
        .order("expires_at"),
    ]);
    const list = (p.data ?? []) as Plan[];
    setPlans(list);
    setPrices(Object.fromEntries(list.map((x) => [x.tier, (x.price_cents / 100).toString()])));
    setMembers((m.data ?? []) as unknown as typeof members);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function save(plan: Plan) {
    const cents = parsePrice(prices[plan.tier] ?? "");
    if (cents === null) return setNote({ ok: false, text: "Enter a price like 5 or 7.50." });
    const { error } = await supabase.rpc("slop_plus_update_price", { p_tier: plan.tier, p_price_cents: cents });
    if (error) return setNote({ ok: false, text: problem(error.message) });
    setNote({ ok: true, text: `${plan.label} is now ${formatPrice(cents)}.` });
    void refresh();
  }

  return (
    <div data-admin-slopplus>
      <div className={`${card} p-4`}>
        <h2 className="text-[16px] font-medium text-text">Prices</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {plans.map((p) => (
            <form
              key={p.tier}
              onSubmit={(e) => {
                e.preventDefault();
                void save(p);
              }}
            >
              <label className={label}>
                {p.label} (USD)
                <input value={prices[p.tier] ?? ""} onChange={(e) => setPrices((x) => ({ ...x, [p.tier]: e.target.value }))} className={field} data-plan-price={p.tier} />
              </label>
              <button type="submit" className="btn-text mt-1 !px-2">
                Save
              </button>
            </form>
          ))}
        </div>
        <NoteLine note={note} />
      </div>
      <p className="mt-4 text-[14px] text-text-2">
        To give someone Slop+ for free, open{" "}
        <Link href="/admin/tools/usertools" className="text-[var(--link)]">
          User tools
        </Link>{" "}
        and find their username.
      </p>
      <h2 className="mb-2 mt-6 text-[16px] font-medium text-text">Members ({members.length})</h2>
      <div className={`${card} divide-y divide-[var(--divider)]`}>
        {members.map((m) => (
          <p key={m.user_id} className="px-4 py-3 text-[14px] text-text">
            @{m.profile?.username ?? "unknown"}
            <span className="ml-2 text-[12px] text-text-2">
              until {formatDate(m.expires_at)} · member since {formatDate(m.consecutive_since)}
              {m.is_free_grant ? " · gifted by staff" : ""}
            </span>
          </p>
        ))}
        {members.length === 0 && <p className="px-4 py-6 text-[14px] text-text-2">Nobody has Slop+ yet.</p>}
      </div>
    </div>
  );
}

/** Admin > Private videos: every private video, for staff with that power. */
export function PrivateVideos() {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<{ id: string; title: string; status: string; owner_username: string; channel_handle: string; created_at: string }[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      void supabase.rpc("admin_private_videos", { p_query: q }).then(({ data, error: err }) => {
        setError(err ? problem(err.message) : null);
        setRows((data ?? []) as NonNullable<typeof rows>);
      });
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div data-admin-private>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by title, username or channel" aria-label="Search private videos" className={`${field} mb-4 max-w-[420px]`} />
      {error && <p className="mb-3 text-[13px] text-[var(--error)]">{error}</p>}
      <div className={`${card} divide-y divide-[var(--divider)]`}>
        {rows?.map((v) => (
          <div key={v.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <Link href={`/watch?v=${v.id}`} className="block truncate text-[14px] font-medium text-text hover:underline">
                {v.title}
              </Link>
              <p className="text-[12px] text-text-2">
                @{v.owner_username} · {v.status} · {formatDate(v.created_at)}
              </p>
            </div>
            <Link href={`/watch?v=${v.id}`} className="btn-text">
              Watch
            </Link>
          </div>
        ))}
        {rows === null && <p className="px-4 py-6 text-[14px] text-text-2">Loading...</p>}
        {rows?.length === 0 && !error && <p className="px-4 py-6 text-[14px] text-text-2">No private videos match.</p>}
      </div>
    </div>
  );
}

/** Admin > Removed comments: kept 30 days, with undo. */
export function RemovedComments() {
  const [rows, setRows] = useState<{ id: string; video_id: string; video_title: string; author_username: string; body: string; removed_at: string | null; deleted_at: string | null; quarantined_until: string | null }[] | null>(null);
  const [note, setNote] = useState<Note>(null);
  const refresh = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_removed_comments");
    if (error) setNote({ ok: false, text: problem(error.message) });
    setRows((data ?? []) as NonNullable<typeof rows>);
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  async function restore(id: string) {
    const { error } = await supabase.rpc("admin_restore_comment", { p_comment_id: id });
    if (error) return setNote({ ok: false, text: problem(error.message) });
    setNote({ ok: true, text: "Comment restored." });
    void refresh();
  }
  return (
    <div data-admin-removed>
      <p className="mb-3 text-[13px] text-text-2">Deleted and removed comments stay here for 30 days, then they are erased for good.</p>
      <NoteLine note={note} />
      <div className={`${card} mt-3 divide-y divide-[var(--divider)]`}>
        {rows?.map((c) => (
          <div key={c.id} className="flex flex-wrap items-start gap-3 px-4 py-3" data-removed-comment={c.id}>
            <div className="min-w-0 flex-1">
              <p className="whitespace-pre-wrap break-words text-[14px] text-text">{c.body || "(no text kept)"}</p>
              <p className="mt-1 text-[12px] text-text-2">
                @{c.author_username} on{" "}
                <Link href={`/watch?v=${c.video_id}`} className="text-[var(--link)]">
                  {c.video_title}
                </Link>{" "}
                · {c.removed_at ? "removed by staff" : "deleted by the author"} {timeAgo(c.removed_at ?? c.deleted_at ?? "")}
                {c.quarantined_until ? ` · erased ${formatDate(c.quarantined_until)}` : ""}
              </p>
            </div>
            <button type="button" onClick={() => void restore(c.id)} className="btn-text">
              Restore
            </button>
          </div>
        ))}
        {rows === null && <p className="px-4 py-6 text-[14px] text-text-2">Loading...</p>}
        {rows?.length === 0 && <p className="px-4 py-6 text-[14px] text-text-2">No removed comments in the last 30 days.</p>}
      </div>
    </div>
  );
}

type AltGroup = { signal_type: string; signal_hash: string; account_count: number; accounts: { id: string; username: string; display_name: string; banned_at: string | null }[]; last_seen_at: string };

/** Admin > Linked accounts: accounts seen on the same network or device. */
export function LinkedAccounts() {
  const [rows, setRows] = useState<AltGroup[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void supabase.rpc("admin_alt_accounts").then(({ data, error: err }) => {
      setError(err ? problem(err.message) : null);
      setRows((data ?? []) as unknown as AltGroup[]);
    });
  }, []);
  return (
    <div data-admin-alts>
      <p className="mb-3 text-[13px] text-text-2">
        Accounts that signed in from the same network or the same device. A shared network (family, school, mobile carrier) is common, so treat this as a hint, not proof.
      </p>
      {error && <p className="mb-3 text-[13px] text-[var(--error)]">{error}</p>}
      <div className="space-y-3">
        {rows?.map((g) => (
          <div key={g.signal_type + g.signal_hash} className={`${card} p-4`}>
            <p className="text-[13px] text-text-2">
              <span className="mr-2 rounded-[2px] bg-[var(--hover)] px-1.5 py-0.5 text-[11px] font-medium uppercase">{g.signal_type === "device" ? "Same device" : "Same network"}</span>
              {g.account_count} accounts · last seen {timeAgo(g.last_seen_at)}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {g.accounts.map((a) => (
                <Link key={a.id} href={`/admin/tools/usertools?u=${a.username}`} className="rounded-full bg-[var(--hover)] px-3 py-1 text-[13px] text-text hover:bg-[var(--active)]">
                  @{a.username}
                  {a.banned_at ? " (banned)" : ""}
                </Link>
              ))}
            </div>
          </div>
        ))}
        {rows === null && <p className="text-[14px] text-text-2">Loading...</p>}
        {rows?.length === 0 && !error && <p className="text-[14px] text-text-2">No linked accounts found yet. Signals are collected as people use the site.</p>}
      </div>
    </div>
  );
}

type DmReport = {
  id: string;
  reason: string;
  status: string;
  created_at: string;
  reported_user_id: string;
  context_messages: { id: string; sender_username: string; sender_name: string; body: string; created_at: string; reported: boolean }[];
  reported: { username: string } | null;
  reporter: { username: string } | null;
};

/** Admin > DM reports: the reported message with the last 10 messages around it. */
export function DmReports() {
  const [rows, setRows] = useState<DmReport[] | null>(null);
  const [note, setNote] = useState<Note>(null);
  const refresh = useCallback(async () => {
    const { data } = await supabase
      .from("dm_reports")
      .select("id, reason, status, created_at, reported_user_id, context_messages, reported:profiles!dm_reports_reported_user_id_fkey(username), reporter:profiles!dm_reports_reporter_id_fkey(username)")
      .order("created_at", { ascending: false })
      .limit(100);
    setRows((data ?? []) as unknown as DmReport[]);
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function resolve(r: DmReport, status: "dismissed" | "actioned", resolution: string) {
    const { error } = await supabase.rpc("admin_resolve_dm_report", { p_report_id: r.id, p_status: status, p_resolution: resolution });
    if (error) return setNote({ ok: false, text: problem(error.message) });
    void refresh();
  }
  async function ban(r: DmReport) {
    const reason = window.prompt(`Why are you banning @${r.reported?.username}?`)?.trim();
    if (!reason) return;
    const { error } = await supabase.rpc("admin_set_ban", { target: r.reported_user_id, banned: true, reason });
    if (error) return setNote({ ok: false, text: problem(error.message) });
    await resolve(r, "actioned", "Banned");
  }

  return (
    <div data-admin-dmreports>
      <NoteLine note={note} />
      <div className="space-y-3">
        {rows?.map((r) => (
          <div key={r.id} className={`${card} p-4`} data-dm-report={r.status}>
            <p className="text-[13px] text-text-2">
              @{r.reporter?.username ?? "someone"} reported @{r.reported?.username ?? "unknown"} · {timeAgo(r.created_at)} ·{" "}
              <span className={r.status === "open" ? "font-medium text-[var(--error)]" : ""}>{r.status}</span>
            </p>
            <p className="mt-1 text-[14px] text-text">Reason: {r.reason}</p>
            <div className="mt-3 space-y-1 rounded-[4px] bg-[var(--hover)] p-3">
              {r.context_messages.map((m) => (
                <p key={m.id} className={`text-[13px] ${m.reported ? "rounded-[2px] bg-[var(--error)]/15 px-1 font-medium text-text" : "text-text"}`}>
                  <span className="text-text-2">@{m.sender_username}:</span> {m.body}
                </p>
              ))}
            </div>
            {r.status === "open" && (
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/admin/tools/usertools?u=${r.reported?.username ?? ""}`} className="btn-text">
                  Timeout
                </Link>
                <button type="button" onClick={() => void ban(r)} className="btn-text !text-[var(--error)]">
                  Ban
                </button>
                <button type="button" onClick={() => void resolve(r, "dismissed", "")} className="btn-text">
                  Dismiss
                </button>
              </div>
            )}
          </div>
        ))}
        {rows === null && <p className="text-[14px] text-text-2">Loading...</p>}
        {rows?.length === 0 && <p className="text-[14px] text-text-2">No reported messages.</p>}
      </div>
    </div>
  );
}

/** Admin > Tickets: every support ticket, for staff with that power. */
export function AdminTickets() {
  const user = useSession((s) => s.user);
  const [rows, setRows] = useState<(Ticket & { owner: { username: string } | null })[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const refresh = useCallback(async () => {
    const { data } = await supabase
      .from("support_tickets")
      .select("id, subject, status, created_at, updated_at, user_id, owner:profiles!support_tickets_user_id_fkey(username)")
      .order("updated_at", { ascending: false })
      .limit(200);
    setRows((data ?? []) as unknown as NonNullable<typeof rows>);
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const current = rows?.find((t) => t.id === open);
  const filtered = rows?.filter((t) => (status === "all" || t.status === status) &&
    matchesStaffSearch(search, t.subject, t.owner?.username, t.id));
  if (current && user) {
    return (
      <div>
        <button type="button" onClick={() => setOpen(null)} className="btn-text mb-3 !px-2">
          ← All tickets
        </button>
        <TicketThread ticket={current} userId={user.id} staff onChanged={() => void refresh()} />
      </div>
    );
  }
  return (
    <div data-admin-tickets>
      <div className="mb-3 flex flex-wrap gap-2">
        <input aria-label="Search support tickets" placeholder="Search ticket or username" value={search} onChange={(e) => setSearch(e.target.value)} className={`${field} !mt-0 min-w-0 flex-1`} />
        <select aria-label="Ticket status" value={status} onChange={(e) => setStatus(e.target.value)} className={`${field} !mt-0 !w-auto`}>
          <option value="all">All statuses</option>
          {[...new Set((rows ?? []).map((t) => t.status))].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <div className={`${card} divide-y divide-[var(--divider)]`}>
      {filtered?.map((t) => (
        <button key={t.id} type="button" onClick={() => setOpen(t.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-hover">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-medium text-text">{t.subject}</span>
            <span className="text-[12px] text-text-2">
              @{t.owner?.username ?? "unknown"} · updated {timeAgo(t.updated_at)}
            </span>
          </span>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium uppercase ${t.status === "open" ? "bg-[var(--error)] text-[var(--badge-text)]" : "bg-[var(--hover)] text-text-2"}`}>{t.status}</span>
        </button>
      ))}
      {rows === null && <p className="px-4 py-6 text-[14px] text-text-2">Loading...</p>}
      {rows?.length === 0 && <p className="px-4 py-6 text-[14px] text-text-2">No tickets yet.</p>}
      {rows && rows.length > 0 && filtered?.length === 0 && <p className="px-4 py-6 text-[14px] text-text-2">No matching tickets.</p>}
      </div>
    </div>
  );
}

type AppConfig = { enabled: boolean; mode: "native" | "google_form"; google_form_url: string | null; title: string; description: string; questions: string[] };
type Application = { id: string; status: string; created_at: string; answers: { question: string; answer: string }[]; reviewer_notes: string | null; applicant: { username: string } | null };

/** Admin > Applications: switch them on, set the questions or a Google Form, and review what people sent. */
export function AdminApplications() {
  const user = useSession((s) => s.user);
  const [cfg, setCfg] = useState<AppConfig | null>(null);
  const [questions, setQuestions] = useState("");
  const [rows, setRows] = useState<Application[]>([]);
  const [note, setNote] = useState<Note>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [reverting, setReverting] = useState<string | null>(null);
  const [template, setTemplate] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const shown = rows.filter((a) => (statusFilter === "all" || a.status === statusFilter) &&
    matchesStaffSearch(search, a.applicant?.username, a.status, a.reviewer_notes));

  function useOpeningTemplate() {
    const opening = STAFF_OPENINGS.find((item) => item.title === template);
    if (!opening || !cfg) return;
    setCfg({ ...cfg, mode: "native", title: `${opening.title} applications`, description: opening.description });
    setQuestions(opening.questions.join("\n"));
    setNote({ ok: true, text: "Template loaded. Edit the details and save when ready." });
  }

  const refresh = useCallback(async () => {
    const [c, a] = await Promise.all([
      supabase.from("staff_application_config").select("enabled, mode, google_form_url, title, description, questions").eq("id", 1).maybeSingle(),
      supabase
        .from("staff_applications")
        .select("id, status, created_at, answers, reviewer_notes, applicant:profiles!staff_applications_applicant_id_fkey(username)")
        .order("created_at", { ascending: false })
        .limit(200),
    ]);
    if (c.data) {
      const d = c.data as unknown as AppConfig;
      setCfg(d);
      setQuestions((Array.isArray(d.questions) ? d.questions : []).join("\n"));
    }
    setRows((a.data ?? []) as unknown as Application[]);
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!cfg) return;
    const list = questions.split("\n").map((q) => q.trim()).filter(Boolean).slice(0, 20);
    if (cfg.mode === "google_form") {
      const p = googleFormProblem(cfg.google_form_url ?? "");
      if (p) return setNote({ ok: false, text: p });
    } else if (list.length === 0) return setNote({ ok: false, text: "Add at least one question." });
    const { error } = await supabase
      .from("staff_application_config")
      .update({ enabled: cfg.enabled, mode: cfg.mode, google_form_url: cfg.google_form_url?.trim() || null, title: cfg.title.trim() || "Staff application", description: cfg.description, questions: list, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) return setNote({ ok: false, text: problem(error.message) });
    setNote({ ok: true, text: cfg.enabled ? "Saved. Applications are open and show in the menu." : "Saved. Applications are closed and hidden from the menu." });
  }

  async function review(a: Application, status: "approved" | "rejected") {
    if (!user) return;
    const notes = window.prompt(status === "approved" ? "Note for the applicant (optional)" : "Why was it rejected? (optional)") ?? "";
    const { error } = await supabase.from("staff_applications").update({ status, reviewer_id: user.id, reviewer_notes: notes.slice(0, 500), reviewed_at: new Date().toISOString() }).eq("id", a.id);
    if (error) return setNote({ ok: false, text: problem(error.message) });
    void refresh();
  }

  async function revertApproval(a: Application) {
    if (a.status !== "approved") return;
    const applicant = a.applicant?.username ?? "unknown";
    if (!window.confirm(`Revert the approval for @${applicant}? This will return the application to Pending and clear its review note.`)) return;
    setReverting(a.id);
    setNote(null);
    const { error } = await supabase
      .from("staff_applications")
      .update({ status: "pending", reviewer_id: null, reviewer_notes: null, reviewed_at: null })
      .eq("id", a.id)
      .eq("status", "approved");
    setReverting(null);
    if (error) return setNote({ ok: false, text: problem(error.message) });
    setNote({ ok: true, text: `Approval for @${applicant} reverted. The application is pending again.` });
    void refresh();
  }

  async function removeApplication(a: Application) {
    if (!window.confirm(`Delete the submitted application from @${a.applicant?.username ?? "unknown"}? This cannot be undone.`)) return;
    setDeleting(a.id);
    setNote(null);
    let result: Awaited<ReturnType<typeof deleteStaffApplication>>;
    try {
      result = await deleteStaffApplication({ data: { id: a.id } });
    } catch {
      setDeleting(null);
      return setNote({ ok: false, text: "The application could not be deleted. Try again." });
    }
    setDeleting(null);
    if (!result.ok) {
      return setNote({ ok: false, text: result.error === "not_allowed" ? "Your role doesn't allow deleting applications." : "The application could not be deleted. Try again." });
    }
    setRows((current) => current.filter((row) => row.id !== a.id));
    setNote({ ok: true, text: `Application from @${a.applicant?.username ?? "unknown"} deleted.` });
  }

  if (!cfg) return <p className="text-[14px] text-text-2">Loading...</p>;
  return (
    <div data-admin-applications>
      <form onSubmit={save} className={`${card} p-4`}>
        <div className="mb-4 rounded-lg border border-divider p-3">
          <h2 className="text-[15px] font-medium text-text">Hiring templates</h2>
          <p className="mt-1 text-[13px] text-text-2">Choose the position you are hiring for, then customize its description and questions. One opening is published at a time.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <select aria-label="Position template" value={template} onChange={(e) => setTemplate(e.target.value)} className={`${field} !mt-0 flex-1`}>
              <option value="">Choose a position</option>
              {STAFF_OPENINGS.map((item) => <option key={item.title} value={item.title}>{item.title}</option>)}
            </select>
            <button type="button" disabled={!template} onClick={useOpeningTemplate} className="btn-text disabled:opacity-50">Load template</button>
          </div>
        </div>
        <label className="flex items-center gap-2 text-[15px] font-medium text-text">
          <input type="checkbox" checked={cfg.enabled} onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })} className="h-4 w-4 accent-[var(--link)]" data-applications-toggle />
          Applications are open
        </label>
        <div className="mt-3 flex flex-wrap gap-4 text-[14px] text-text">
          <label className="flex items-center gap-2">
            <input type="radio" checked={cfg.mode === "native"} onChange={() => setCfg({ ...cfg, mode: "native" })} className="accent-[var(--link)]" />
            Questions on sloptube
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={cfg.mode === "google_form"} onChange={() => setCfg({ ...cfg, mode: "google_form" })} className="accent-[var(--link)]" />
            Google Form
          </label>
        </div>
        <label className={`${label} mt-3`}>
          Title
          <input value={cfg.title} maxLength={120} onChange={(e) => setCfg({ ...cfg, title: e.target.value })} className={field} />
        </label>
        <label className={`${label} mt-3`}>
          Description
          <textarea value={cfg.description} rows={2} maxLength={1000} onChange={(e) => setCfg({ ...cfg, description: e.target.value })} className={`${field} resize-y`} />
        </label>
        {cfg.mode === "native" ? (
          <label className={`${label} mt-3`}>
            Questions (one per line)
            <textarea value={questions} rows={5} onChange={(e) => setQuestions(e.target.value)} className={`${field} resize-y`} aria-label="Application questions" />
          </label>
        ) : (
          <label className={`${label} mt-3`}>
            Google Form link
            <input value={cfg.google_form_url ?? ""} onChange={(e) => setCfg({ ...cfg, google_form_url: e.target.value })} placeholder="https://forms.gle/..." className={field} />
          </label>
        )}
        <button type="submit" className="btn-blue mt-4">
          Save
        </button>
        <NoteLine note={note} />
      </form>
      <h2 className="mb-2 mt-6 text-[16px] font-medium text-text">Submitted ({rows.length})</h2>
      <div className="mb-3 flex flex-wrap gap-2">
        <input aria-label="Search applications" placeholder="Search applicant or review notes" value={search}
          onChange={(e) => setSearch(e.target.value)} className={`${field} !mt-0 flex-1`} />
        <select aria-label="Application status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${field} !mt-0 !w-auto`}>
          <option value="all">All statuses</option><option value="pending">Pending</option>
          <option value="approved">Approved</option><option value="rejected">Rejected</option>
        </select>
      </div>
      <div className="space-y-3">
        {shown.map((a) => (
          <div key={a.id} className={`${card} p-4`} data-application={a.status}>
            <p className="text-[13px] text-text-2">
              @{a.applicant?.username ?? "unknown"} · {formatDate(a.created_at)} · <span className="font-medium uppercase">{a.status}</span>
            </p>
            <dl className="mt-2 space-y-2">
              {(Array.isArray(a.answers) ? a.answers : []).map((x, i) => (
                <div key={i}>
                  <dt className="text-[12px] text-text-2">{x.question}</dt>
                  <dd className="whitespace-pre-wrap break-words text-[14px] text-text">{x.answer}</dd>
                </div>
              ))}
            </dl>
            {a.reviewer_notes && <p className="mt-2 text-[12px] text-text-2">Note: {a.reviewer_notes}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {a.status === "pending" && <>
                <button type="button" onClick={() => void review(a, "approved")} className="btn-blue">
                  Approve
                </button>
                <button type="button" onClick={() => void review(a, "rejected")} className="btn-text !text-[var(--error)]">
                  Reject
                </button>
              </>}
              {a.status === "approved" && (
                <button
                  type="button"
                  disabled={reverting === a.id}
                  onClick={() => void revertApproval(a)}
                  className="btn-text"
                  data-revert-application-approval
                >
                  {reverting === a.id ? "Reverting..." : "Revert approval"}
                </button>
              )}
              <button type="button" disabled={deleting === a.id || reverting === a.id} onClick={() => void removeApplication(a)} className="btn-text !text-[var(--error)]" data-delete-application>
                {deleting === a.id ? "Deleting..." : "Delete application"}
              </button>
            </div>
          </div>
        ))}
        {shown.length === 0 && <p className="text-[14px] text-text-2">No matching applications.</p>}
      </div>
    </div>
  );
}

