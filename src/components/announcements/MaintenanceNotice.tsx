"use client";

import { useEffect, useRef, useState } from "react";
import { Wrench } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MAINTENANCE_NOTICE_END, MAINTENANCE_NOTICE_START, maintenanceNoticeLive } from "@/lib/announcements/maintenanceNotice";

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
      <section aria-label="Maintenance notice" className="border-b border-amber-300 bg-amber-100 text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
        <div className="mx-auto flex max-w-[1400px] items-start gap-3 px-4 py-3 sm:items-center sm:px-6">
          <Wrench aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 sm:mt-0" />
          <p className="text-[13px] leading-5 sm:text-[14px]">
            <strong>{TITLE}.</strong> {MESSAGE}
          </p>
        </div>
      </section>
      <Dialog open={popupOpen} onOpenChange={changePopup}>
        <DialogContent className="z-[100] max-w-[440px]" onCloseAutoFocus={(event) => event.preventDefault()}>
          <DialogHeader>
            <Wrench aria-hidden="true" className="mb-2 h-6 w-6 text-amber-600 dark:text-amber-400" />
            <DialogTitle>{TITLE}</DialogTitle>
            <DialogDescription>{MESSAGE}</DialogDescription>
          </DialogHeader>
          <button type="button" className="btn-blue justify-self-end" onClick={() => changePopup(false)}>
            Got it
          </button>
        </DialogContent>
      </Dialog>
    </>
  );
}
