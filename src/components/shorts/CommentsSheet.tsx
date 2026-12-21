"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CommentsSection } from "@/components/comments/CommentsSection";
import type { CommentsInitial } from "@/lib/comments/types";
import type { Short } from "@/lib/shorts/types";

type Loaded = { id: string; comments: CommentsInitial | null } | { id: string; error: true };

/**
 * The comments of one short in a sheet: on the right of the player on
 * desktop, from the bottom on phones. Inside is the watch page's comments
 * section from feature 10, started from /api/shorts/comments.
 */
export function CommentsSheet({ short, onClose }: { short: Short; onClose: () => void }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [portalReady, setPortalReady] = useState(false);
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setPortalReady(true);
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, []);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    closeTimer.current = setTimeout(onClose, 220);
  }, [onClose]);

  useEffect(() => {
    closingRef.current = false;
    setClosing(false);
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, [short.id]);

  useEffect(() => {
    let stop = false;
    fetch(`/api/shorts/comments?v=${short.id}`)
      .then(async (r) => {
        const body = (await r.json().catch(() => ({}))) as { comments?: CommentsInitial | null };
        if (!stop) setLoaded(r.ok ? { id: short.id, comments: body.comments ?? null } : { id: short.id, error: true });
      })
      .catch(() => !stop && setLoaded({ id: short.id, error: true }));
    return () => {
      stop = true;
    };
  }, [short.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") requestClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [requestClose]);

  const current = loaded && loaded.id === short.id ? loaded : null;

  const panel = (
    <>
      <div aria-hidden onClick={requestClose} className="fixed inset-0 z-[69] bg-black/60 tab:hidden" data-comments-sheet-backdrop={closing ? "closing" : "open"} />
      <aside
        role="dialog"
        aria-label="Comments"
        aria-modal="true"
        data-comments-sheet={current ? ("error" in current ? "error" : current.comments ? "ready" : "off") : "loading"}
        data-comments-sheet-state={closing ? "closing" : "open"}
        data-comments-closing={closing ? "true" : undefined}
        className="fixed inset-x-0 bottom-0 z-[70] flex h-[82dvh] max-h-[calc(100dvh-env(safe-area-inset-top)-12px)] flex-col overflow-hidden rounded-t-[22px] bg-surface text-text shadow-[var(--menu-shadow)] tab:inset-x-auto tab:bottom-4 tab:right-4 tab:top-[72px] tab:h-auto tab:w-[420px] tab:rounded-lg"
      >
        <div className="min-h-0 flex-1 overflow-hidden [&_[data-comments]]:pt-0 [&_.sticky]:top-2">
          {!current && (
            <div className="mt-6 space-y-4" aria-hidden>
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex gap-4">
                  <span className="h-10 w-10 shrink-0 rounded-full bg-skeleton" />
                  <div className="flex-1 pt-1">
                    <div className="h-3 w-40 rounded-sm bg-skeleton" />
                    <div className="mt-2 h-3 w-4/5 rounded-sm bg-skeleton" />
                  </div>
                </div>
              ))}
            </div>
          )}
          {current && "error" in current && <p className="mt-6 text-[14px] text-text-2">Comments could not be loaded. Close this and try again.</p>}
          {current && !("error" in current) && !current.comments && (
            <p className="mt-6 text-[14px] text-text-2" data-comments-sheet-off>
              Comments aren&apos;t on yet.
            </p>
          )}
          {current && !("error" in current) && current.comments && (
            <CommentsSection
              videoId={short.id}
              initial={current.comments}
              channel={{ name: short.channel.name, avatarUrl: short.channel.avatarUrl }}
              embedded
              onClose={requestClose}
            />
          )}
        </div>
      </aside>
    </>
  );

  return portalReady ? createPortal(panel, document.body) : null;
}
