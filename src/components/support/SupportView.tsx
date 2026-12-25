"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/store/session";
import { timeAgo } from "@/lib/watch/format";

export type Ticket = { id: string; subject: string; status: string; created_at: string; updated_at: string; user_id: string };
type Msg = { id: string; body: string; created_at: string; author_id: string; is_staff_reply: boolean; author: { username: string; display_name: string } | null };

const box = "rounded-xl border border-divider bg-surface";
const field = "mt-1 block w-full rounded-[4px] border border-[var(--input-border)] bg-transparent px-3 py-2 text-[14px] text-text outline-none focus:border-[var(--focus)]";

/** One ticket's private chat. Staff see it from the admin panel, the owner from /support. */
export function TicketThread({ ticket, userId, staff = false, onChanged }: { ticket: Ticket; userId: string; staff?: boolean; onChanged?: () => void }) {
  const [msgs, setMsgs] = useState<Msg[] | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("support_ticket_messages")
      .select("id, body, created_at, author_id, is_staff_reply, author:profiles!support_ticket_messages_author_id_fkey(username, display_name)")
      .eq("ticket_id", ticket.id)
      .order("created_at");
    setMsgs((data ?? []) as unknown as Msg[]);
  }, [ticket.id]);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 15_000);
    return () => clearInterval(t);
  }, [load]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true);
    const { error: err } = await supabase.from("support_ticket_messages").insert({ ticket_id: ticket.id, author_id: userId, body });
    setBusy(false);
    if (err) return setError("The reply didn't send. Try again.");
    setError(null);
    setDraft("");
    void load();
    onChanged?.();
  }

  async function setStatus(status: "closed" | "open") {
    await supabase.from("support_tickets").update({ status, updated_at: new Date().toISOString() }).eq("id", ticket.id);
    onChanged?.();
  }

  return (
    <div className={`${box} p-4`} data-ticket={ticket.id}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="min-w-0 flex-1 truncate text-[16px] font-medium text-text">{ticket.subject}</h2>
        <span className="rounded-full bg-[var(--hover)] px-2 py-0.5 text-[11px] font-medium uppercase text-text-2">{ticket.status}</span>
        <button type="button" onClick={() => void setStatus(ticket.status === "closed" ? "open" : "closed")} className="btn-text !px-2">
          {ticket.status === "closed" ? "Reopen" : "Close ticket"}
        </button>
      </div>
      <div className="mt-3 space-y-2">
        {msgs === null && <p className="text-[13px] text-text-2">Loading...</p>}
        {msgs?.map((m) => (
          <div key={m.id} data-ticket-message={m.is_staff_reply ? "staff" : "user"} className={`max-w-[85%] rounded-[14px] px-3 py-2 text-[14px] ${m.author_id === userId ? "ml-auto bg-[var(--hover)] text-text ring-1 ring-[var(--link)]" : "bg-[var(--hover)] text-text"}`}>
            <p className="text-[11px] text-text-2">
              {m.is_staff_reply ? "Staff · " : ""}
              {m.author?.display_name || m.author?.username || "User"} · {timeAgo(m.created_at)}
            </p>
            <p className="whitespace-pre-wrap break-words">{m.body}</p>
          </div>
        ))}
      </div>
      {ticket.status !== "closed" && (
        <form onSubmit={send} className="mt-3 flex gap-2">
          <input value={draft} maxLength={2000} onChange={(e) => setDraft(e.target.value)} placeholder={staff ? "Reply as staff..." : "Write a reply..."} aria-label="Reply" className={`${field} !mt-0`} />
          <button type="submit" disabled={busy || !draft.trim()} className="btn-blue shrink-0">
            Send
          </button>
        </form>
      )}
      {error && <p className="mt-2 text-[13px] text-[var(--error)]">{error}</p>}
    </div>
  );
}

/** /support: open a private help chat with staff and follow your tickets. */
export function SupportView() {
  const user = useSession((s) => s.user);
  const loaded = useSession((s) => s.loaded);
  const [rows, setRows] = useState<Ticket[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase.from("support_tickets").select("id, subject, status, created_at, updated_at, user_id").eq("user_id", user.id).order("updated_at", { ascending: false });
    setRows((data ?? []) as Ticket[]);
  }, [user]);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function create(e: FormEvent) {
    e.preventDefault();
    if (!user || busy) return;
    if (!subject.trim() || !body.trim()) return setError("Add a subject and describe the problem.");
    setBusy(true);
    const { data, error: err } = await supabase.from("support_tickets").insert({ user_id: user.id, subject: subject.trim() }).select("id").single();
    if (err || !data) {
      setBusy(false);
      return setError("The ticket could not be opened. Try again.");
    }
    await supabase.from("support_ticket_messages").insert({ ticket_id: data.id, author_id: user.id, body: body.trim() });
    setBusy(false);
    setError(null);
    setSubject("");
    setBody("");
    await refresh();
    setOpen(data.id);
  }

  if (loaded && !user) {
    return (
      <div className="mx-auto max-w-[740px] px-4 py-10 text-center">
        <h1 className="text-[20px] font-medium text-text">Support tickets</h1>
        <p className="mt-2 text-[14px] text-text-2">Sign in to open a private help chat with the sloptube team.</p>
        <Link href="/login?next=/support" className="btn-blue mt-4 inline-flex">
          Sign in
        </Link>
      </div>
    );
  }
  const current = rows?.find((t) => t.id === open);
  return (
    <div className="mx-auto max-w-[740px] space-y-4 px-4 py-6" data-support>
      <h1 className="text-[20px] font-medium text-text">Support tickets</h1>
      <p className="text-[14px] text-text-2">A private chat with the sloptube team. Only you and staff can read it.</p>
      {current && user ? (
        <>
          <button type="button" onClick={() => setOpen(null)} className="btn-text !px-2">
            ← Your tickets
          </button>
          <TicketThread ticket={current} userId={user.id} onChanged={() => void refresh()} />
        </>
      ) : (
        <>
          <form onSubmit={create} className={`${box} p-4`}>
            <h2 className="text-[16px] font-medium text-text">New ticket</h2>
            <label className="mt-3 block text-[13px] text-text-2">
              Subject
              <input value={subject} maxLength={120} onChange={(e) => setSubject(e.target.value)} className={field} aria-label="Ticket subject" />
            </label>
            <label className="mt-3 block text-[13px] text-text-2">
              What do you need help with?
              <textarea value={body} maxLength={2000} rows={4} onChange={(e) => setBody(e.target.value)} className={`${field} resize-y`} aria-label="Ticket message" />
            </label>
            <button type="submit" disabled={busy} className="btn-blue mt-4">
              Open ticket
            </button>
            {error && <p className="mt-2 text-[13px] text-[var(--error)]">{error}</p>}
          </form>
          <div className={`${box} divide-y divide-[var(--divider)]`}>
            {rows?.map((t) => (
              <button key={t.id} type="button" onClick={() => setOpen(t.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-hover" data-ticket-row>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium text-text">{t.subject}</span>
                  <span className="text-[12px] text-text-2">Updated {timeAgo(t.updated_at)}</span>
                </span>
                <span className="rounded-full bg-[var(--hover)] px-2 py-0.5 text-[11px] font-medium uppercase text-text-2">{t.status}</span>
              </button>
            ))}
            {rows?.length === 0 && <p className="px-4 py-6 text-[14px] text-text-2">You haven't opened a ticket yet.</p>}
          </div>
        </>
      )}
    </div>
  );
}

type AppConfig = { enabled: boolean; mode: string; google_form_url: string | null; title: string; description: string; questions: string[] };

/** /apply: the staff application, when the admins have it switched on. */
export function ApplyView() {
  const user = useSession((s) => s.user);
  const [cfg, setCfg] = useState<AppConfig | null | undefined>(undefined);
  const [answers, setAnswers] = useState<string[]>([]);
  const [mine, setMine] = useState<{ status: string; reviewer_notes: string | null } | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const { data } = await supabase.from("staff_application_config").select("enabled, mode, google_form_url, title, description, questions").eq("id", 1).maybeSingle();
    setCfg((data as unknown as AppConfig) ?? null);
    if (user) {
      const { data: a } = await supabase.from("staff_applications").select("status, reviewer_notes").eq("applicant_id", user.id).order("created_at", { ascending: false }).limit(1);
      setMine(((a ?? [])[0] as { status: string; reviewer_notes: string | null } | undefined) ?? null);
    }
  }, [user]);
  useEffect(() => {
    void refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!user || !cfg) return;
    const qs = Array.isArray(cfg.questions) ? cfg.questions : [];
    if (qs.some((_, i) => !(answers[i] ?? "").trim())) return setNote("Answer every question.");
    const { error } = await supabase.from("staff_applications").insert({ applicant_id: user.id, answers: qs.map((question, i) => ({ question, answer: (answers[i] ?? "").trim().slice(0, 2000) })) });
    if (error) return setNote(error.code === "42501" ? "You already have an application waiting for review." : "Your application could not be sent. Try again.");
    setNote(null);
    void refresh();
  }

  if (cfg === undefined) return <p className="px-4 py-10 text-center text-[14px] text-text-2">Loading...</p>;
  if (!cfg || !cfg.enabled) {
    return (
      <div className="mx-auto max-w-[640px] px-4 py-10 text-center" data-apply="closed">
        <h1 className="text-[20px] font-medium text-text">Staff applications are closed</h1>
        <p className="mt-2 text-[14px] text-text-2">Check back later. We announce it when applications open.</p>
        {mine && (
          <p className={`${box} mt-4 p-4 text-[14px] text-text`} data-application-status={mine.status}>
            Your application status: {mine.status === "pending" ? "Pending (under review)" : mine.status}.
            {mine.reviewer_notes ? ` Note: ${mine.reviewer_notes}` : ""}
          </p>
        )}
      </div>
    );
  }
  const qs = Array.isArray(cfg.questions) ? cfg.questions : [];
  return (
    <div className="mx-auto max-w-[640px] px-4 py-6" data-apply="open">
      <h1 className="text-[20px] font-medium text-text">{cfg.title}</h1>
      <p className="mt-1 whitespace-pre-line text-[14px] text-text-2">{cfg.description}</p>
      {cfg.mode === "google_form" && cfg.google_form_url ? (
        <div className="mt-4">
          <a href={cfg.google_form_url} target="_blank" rel="noopener noreferrer" className="btn-blue inline-flex">
            Open the application form
          </a>
          <iframe src={cfg.google_form_url} title="Application form" className="mt-4 h-[70dvh] w-full rounded-xl border border-divider bg-surface" loading="lazy" />
        </div>
      ) : !user ? (
        <Link href="/login?next=/apply" className="btn-blue mt-4 inline-flex">
          Sign in to apply
        </Link>
      ) : mine && mine.status === "pending" ? (
        <p className={`${box} mt-4 p-4 text-[14px] text-text`} data-application-status="pending">
          Application status: Pending (under review). Your application is waiting for staff review. You'll get a notification when staff decide.
        </p>
      ) : (
        <>
          {mine && (
            <p className={`${box} mt-4 p-4 text-[14px] text-text`} data-application-status={mine.status}>
              Your last application was {mine.status}.{mine.reviewer_notes ? ` Note: ${mine.reviewer_notes}` : ""}
            </p>
          )}
          <form onSubmit={submit} className={`${box} mt-4 p-4`}>
            {qs.map((q, i) => (
              <label key={i} className="mb-3 block text-[13px] text-text-2">
                {q}
                <textarea value={answers[i] ?? ""} rows={3} maxLength={2000} onChange={(e) => setAnswers((a) => Object.assign([...a], { [i]: e.target.value }))} className={`${field} resize-y`} />
              </label>
            ))}
            <button type="submit" className="btn-blue">
              Send application
            </button>
            {note && <p className="mt-2 text-[13px] text-[var(--error)]">{note}</p>}
          </form>
        </>
      )}
    </div>
  );
}
