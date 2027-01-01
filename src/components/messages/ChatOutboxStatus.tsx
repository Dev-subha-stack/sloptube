"use client";

import { useChatOutbox } from "@/lib/messages/chatOutbox";

export function ChatOutboxStatus({ scope }: { scope: string | null }) {
  const jobs = useChatOutbox((state) => state.jobs);
  const retry = useChatOutbox((state) => state.retry);
  const dismiss = useChatOutbox((state) => state.dismiss);
  const current = Object.values(jobs).filter((job) => job.scope === scope);
  if (!current.length) return null;
  return (
    <div className="space-y-1 px-4 pb-2 text-[13px]" aria-live="polite">
      {current.map((job) => (
        <div
          key={job.id}
          className="flex flex-wrap items-center gap-2 rounded-lg bg-[var(--hover)] px-3 py-2"
        >
          <span className={job.error ? "text-[var(--error)]" : "text-text-2"}>
            {job.error ?? job.status}
            {job.label ? ` · ${job.label}` : ""}
          </span>
          {job.error && (
            <>
              <button
                type="button"
                onClick={() => retry(job.id)}
                className="font-medium text-[var(--link)]"
              >
                Retry
              </button>
              <button type="button" onClick={() => dismiss(job.id)} className="text-text-2">
                Dismiss
              </button>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
