"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MAINTENANCE_NOTICE_END, MAINTENANCE_NOTICE_START, maintenanceNoticeLive } from "@/lib/announcements/maintenanceNotice";
import { CampaignIcon } from "../icons";

const DISMISSED_KEY = "sloptube-maintenance-2027-01-dismissed";
const TITLE = "Our server is undergoing maintenance";
const MESSAGE = "We’ll be back on January 1, 2027 at 12:00 PM IST. Sorry for the inconvenience, and thank you for your patience.";

/** A site-wide banner with a pop-up shown once per browser session. */
export function MaintenanceNotice() {
  const [live, setLive] = useState(false);
  const [popupOpen, setPopupOpen] = useState(false);
  const dismissed = useRef(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      dismissed.current = sessionStorage.getItem(DISMISSED_KEY) === "1";
    } catch {
      // The pop-up can still be closed when storage is unavailable.
    }

    function update() {
      if (timer) clearTimeout(timer);
      const now = Date.now();
      const active = maintenanceNoticeLive(now);
      setLive(active);
      setPopupOpen(active && !dismissed.current);
      const next = now < MAINTENANCE_NOTICE_START ? MAINTENANCE_NOTICE_START : MAINTENANCE_NOTICE_END;
      if (now < next) timer = setTimeout(update, Math.min(next - now, 2_147_483_647));
    }

    update();
    document.addEventListener("visibilitychange", update);
    window.addEventListener("pageshow", update);
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("pageshow", update);
    };
  }, []);

  function changePopup(open: boolean) {
    setPopupOpen(open);
    if (!open) {
      dismissed.current = true;
      try {
        sessionStorage.setItem(DISMISSED_KEY, "1");
      } catch {
        // The banner remains visible even when storage is unavailable.
      }
    }
  }

  if (!live) return null;
  return (
    <>
      <section aria-label="Maintenance notice" className="announce-banner border-b border-divider bg-surface">
        <div className="mx-auto flex max-w-[1400px] items-start gap-3 px-4 py-2.5 sm:items-center sm:px-6">
          <CampaignIcon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--link)] sm:mt-0" />
          <p className="min-w-0 flex-1 text-[13px] leading-5 text-text">
            <span className="mr-2 rounded-[2px] bg-[var(--hover)] px-1.5 py-0.5 text-[11px] font-medium uppercase text-text-2">Maintenance</span>
            <span className="font-medium">{TITLE}</span><span className="text-text-2"> · {MESSAGE}</span>
          </p>
        </div>
      </section>
      <Dialog open={popupOpen} onOpenChange={changePopup}>
        <DialogContent className="z-[100] max-w-[560px] gap-0 rounded-2xl border-0 bg-surface p-5 shadow-2xl sm:rounded-2xl sm:p-6" onCloseAutoFocus={(event) => event.preventDefault()}>
          <DialogHeader className="space-y-0 text-left">
            <span className="w-fit rounded-[2px] bg-[var(--hover)] px-1.5 py-0.5 text-[11px] font-medium uppercase text-text-2">Maintenance</span>
            <DialogTitle className="mt-2 text-[20px] font-medium leading-7 tracking-normal text-text">{TITLE}</DialogTitle>
            <DialogDescription className="mt-2 text-[14px] leading-6 text-text-2">{MESSAGE}</DialogDescription>
          </DialogHeader>
          <button type="button" className="btn-blue mt-5 justify-self-end" onClick={() => changePopup(false)}>
            Got it
          </button>
        </DialogContent>
      </Dialog>
    </>
  );
}
