"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isTrustedLink } from "@/lib/text/linkify";

/** Any link that leaves sloptube (except YouTube) first shows a "you're leaving" screen with Continue. */
export function ExternalLinkGuard() {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || (e.type === "auxclick" && e.button !== 1)) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.hasAttribute("download") || a.hasAttribute("data-external-ok")) return;
      const href = a.getAttribute("href") ?? "";
      if (!href || href.startsWith("#") || isTrustedLink(href, window.location.host)) return;
      e.preventDefault();
      e.stopPropagation();
      setUrl(a.href);
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("auxclick", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("auxclick", onClick, true);
    };
  }, []);

  let host = "";
  try {
    host = url ? new URL(url).hostname : "";
  } catch {
    host = "";
  }

  return (
    <Dialog open={url !== null} onOpenChange={(o) => !o && setUrl(null)}>
      <DialogContent className="max-w-[440px] border-divider bg-surface text-text" data-external-link>
        <DialogHeader>
          <DialogTitle className="text-[18px]">You&apos;re leaving sloptube</DialogTitle>
          <DialogDescription className="text-[14px] text-text-2">
            This is an external link to <span className="font-medium text-text">{host}</span>. sloptube isn&apos;t responsible for what&apos;s on other sites, so only continue if you trust it.
          </DialogDescription>
        </DialogHeader>
        <p className="max-h-24 overflow-y-auto break-all rounded-[8px] bg-[var(--hover)] px-3 py-2 text-[13px] text-text-2">{url}</p>
        <DialogFooter className="gap-2">
          <button type="button" onClick={() => setUrl(null)} className="btn-text">
            Go back
          </button>
          <button
            type="button"
            className="btn-blue"
            onClick={() => {
              if (url) window.open(url, "_blank", "noopener,noreferrer");
              setUrl(null);
            }}
          >
            Continue
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
