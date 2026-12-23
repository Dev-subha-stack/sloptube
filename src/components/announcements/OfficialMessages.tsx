"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CampaignIcon } from "@/components/icons";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/store/session";
import { formatDate } from "@/lib/watch/format";

type OfficialMessage = {
  id: string;
  version: string | null;
  title: string;
  body: string;
  created_at: string;
};

/** Read-only messages from the SlopTube account, backed by system_messages. */
export function OfficialMessages() {
  const userId = useSession((s) => s.user?.id);
  const loaded = useSession((s) => s.loaded);
  const [rows, setRows] = useState<OfficialMessage[] | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    if (!userId) {
      setRows([]);
      setError(false);
      return;
    }
    setRows(null);
    setError(false);
    const { data, error: readError } = await supabase
      .from("system_messages")
      .select("id, version, title, body, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (readError) {
      setError(true);
      setRows([]);
      return;
    }
    const { error: markError } = await supabase.rpc("system_mark_read");
    setRows((data ?? []) as OfficialMessage[]);
    if (!markError) window.dispatchEvent(new Event("sloptube:official-messages-read"));
  }, [userId]);

  useEffect(() => {
    if (!loaded) return;
    void load();
  }, [loaded, load]);

  return (
    <section id="official-messages" aria-labelledby="official-messages-title" className="scroll-mt-20">
      <div className="mb-3 flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--active)] text-[var(--link)]">
          <CampaignIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="official-messages-title" className="text-[18px] font-semibold text-text">Official messages</h2>
          <p className="text-[13px] text-text-2">Read-only updates from the SlopTube team.</p>
        </div>
      </div>

      {!loaded && <p className="rounded-xl border border-divider bg-surface px-4 py-5 text-[14px] text-text-2">Loading official messages…</p>}
      {loaded && !userId && (
        <div className="rounded-xl border border-divider bg-surface p-5">
          <p className="text-[14px] text-text-2">Sign in to read official messages from the SlopTube team.</p>
          <Link href="/login?next=%2Fupdates" className="btn-blue mt-3 inline-flex">Sign in</Link>
        </div>
      )}
      {loaded && userId && rows === null && (
        <div aria-hidden className="space-y-3">
          {[0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-skeleton" />)}
        </div>
      )}
      {loaded && userId && error && (
        <div className="rounded-xl border border-divider bg-surface p-5" role="alert">
          <p className="text-[14px] text-text-2">Official messages couldn’t load.</p>
          <button type="button" onClick={() => void load()} className="mt-3 text-[13px] font-semibold text-[var(--link)] hover:underline">Try again</button>
        </div>
      )}
      {loaded && userId && rows?.length === 0 && !error && (
        <div className="rounded-xl border border-divider bg-surface px-4 py-5 text-[14px] text-text-2">No official messages yet.</div>
      )}
      {loaded && userId && rows && rows.length > 0 && (
        <div className="space-y-3" data-official-messages>
          {rows.map((message) => (
            <article key={message.id} className="rounded-xl border border-divider bg-surface p-4 sm:p-5" data-official-message={message.id}>
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-text-3">
                <span>{formatDate(message.created_at)}</span>
                {message.version && <span className="rounded-full bg-[var(--active)] px-2 py-0.5 font-medium text-[var(--link)]">Release notes</span>}
              </div>
              <h3 className="mt-2 text-[16px] font-semibold leading-6 text-text">{message.title}</h3>
              <p className="mt-1 whitespace-pre-wrap text-[14px] leading-6 text-text-2">{message.body}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
