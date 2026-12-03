"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ANNOUNCEMENT_COLUMNS, bannerPick, KIND_LABEL, type Announcement } from "@/lib/announcements/rules";
import { AnnouncementMedia } from "./AnnouncementList";
import { CampaignIcon, CloseSmallIcon } from "../icons";

const KEY = "sloptube-dismissed-announcements";

function readDismissed(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

/** The site-wide banner under the top bar: the newest announcement, until it is closed. */
export function AnnouncementBanner() {
  const [shown, setShown] = useState<Announcement | null>(null);
  const [overlay, setOverlay] = useState<Announcement | null>(null);

  useEffect(() => {
    let live = true;
    void supabase
      .from("announcements")
      .select(ANNOUNCEMENT_COLUMNS)
      .eq("active", true)
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data }) => {
        if (!live) return;
        const list = (data ?? []) as Announcement[];
        setShown(bannerPick(list, readDismissed()));
        setOverlay(bannerPick(list, readDismissed(), Date.now(), "overlay"));
      });
    return () => {
      live = false;
    };
  }, []);

  function dismiss(id: string) {
    const d = readDismissed();
    d.add(id);
    try {
      localStorage.setItem(KEY, JSON.stringify([...d].slice(-50)));
    } catch {
      // Storage full or blocked: it just shows again next visit.
    }
  }

  const overlayView = overlay && (
    <div role="dialog" aria-modal="true" aria-label="Announcement" data-announcement-overlay={overlay.id} className="fixed inset-0 z-[90] grid place-items-center bg-black/70 p-4">
      <div className="max-h-[90dvh] w-full max-w-[560px] overflow-y-auto rounded-2xl bg-surface p-5 shadow-2xl sm:p-6">
        <span className="rounded-[2px] bg-[var(--hover)] px-1.5 py-0.5 text-[11px] font-medium uppercase text-text-2">{KIND_LABEL[overlay.kind] ?? "Update"}</span>
        <h2 className="mt-2 text-[20px] font-medium leading-7 text-text">{overlay.title}</h2>
        {overlay.body && <p className="mt-2 whitespace-pre-line text-[14px] leading-6 text-text-2">{overlay.body}</p>}
        <AnnouncementMedia a={overlay} />
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          {overlay.link && (
            <a href={overlay.link} {...(overlay.link.startsWith("https://") ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="btn-text">
              Learn more
            </a>
          )}
          <button
            type="button"
            className="btn-blue"
            onClick={() => {
              dismiss(overlay.id);
              setOverlay(null);
            }}
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );

  if (!shown) return overlayView || null;

  function close() {
    if (!shown) return;
    const d = readDismissed();
    d.add(shown.id);
    try {
      localStorage.setItem(KEY, JSON.stringify([...d].slice(-50)));
    } catch {
      // Storage full or blocked: it just shows again next visit.
    }
    setShown(null);
  }

  const external = shown.link?.startsWith("https://");
  return (
    <>
    {overlayView}
    <div role="region" aria-label="Announcement" data-announcement-banner={shown.id} className="announce-banner border-b border-divider bg-surface">
      <div className="mx-auto flex max-w-[1400px] items-start gap-3 px-4 py-2.5 sm:items-center sm:px-6">
        <CampaignIcon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--link)] sm:mt-0" />
        <div className="min-w-0 flex-1 text-[13px] leading-5 text-text">
          <span className="mr-2 rounded-[2px] bg-[var(--hover)] px-1.5 py-0.5 text-[11px] font-medium uppercase text-text-2">{KIND_LABEL[shown.kind] ?? "Update"}</span>
          <span className="font-medium">{shown.title}</span>
          {shown.body && <span className="text-text-2"> · {shown.body.length > 140 ? `${shown.body.slice(0, 140)}…` : shown.body}</span>}{" "}
          {shown.link &&
            (external ? (
              <a href={shown.link} target="_blank" rel="noopener noreferrer" className="font-medium text-[var(--link)] hover:underline">
                Learn more
              </a>
            ) : (
              <Link href={shown.link} className="font-medium text-[var(--link)] hover:underline">
                Learn more
              </Link>
            ))}{" "}
          <Link href="/updates" className="whitespace-nowrap text-text-2 hover:underline">
            All updates
          </Link>
        </div>
        <button type="button" onClick={close} aria-label="Close announcement" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-icon hover:bg-hover">
          <CloseSmallIcon className="h-5 w-5" />
        </button>
      </div>
    </div>
    </>
  );
}
