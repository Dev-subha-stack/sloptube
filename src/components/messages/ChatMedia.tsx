"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

const links = new Map<string, string>();

/** A chat message's picture or video from a private bucket. Only people in the chat can get its link. */
export function ChatMedia({ bucket, path, type }: { bucket: "dm-media" | "group-media"; path: string; type: "image" | "video" }) {
  const key = `${bucket}/${path}`;
  const [url, setUrl] = useState<string | null>(() => links.get(key) ?? null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (links.has(key)) return setUrl(links.get(key) ?? null);
    let live = true;
    void supabase.storage.from(bucket).createSignedUrl(path, 3600).then(({ data }) => {
      if (!live) return;
      if (!data?.signedUrl) return setFailed(true);
      links.set(key, data.signedUrl);
      setUrl(data.signedUrl);
    });
    return () => {
      live = false;
    };
  }, [bucket, path, key]);
  if (failed) return <span className="mb-1 block text-[12px] italic opacity-80">Attachment unavailable</span>;
  if (!url) return <span className="mb-1 block h-32 w-48 rounded-[10px] bg-black/10" aria-label="Loading attachment" />;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        aria-label={type === "video" ? "Open video attachment" : "Open image attachment"}
        className="relative mb-1 block max-w-full overflow-hidden rounded-[10px] text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
        data-dm-media={type}
      >
        {type === "video" ? (
          <>
            <video src={url} muted playsInline preload="metadata" className="dm-media-enter block max-h-72 max-w-full rounded-[10px]" />
            <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center bg-black/20 text-4xl text-white drop-shadow">▶</span>
          </>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="Image attachment" loading="lazy" className="dm-media-enter block max-h-72 max-w-full rounded-[10px]" />
        )}
      </button>
      <DialogContent className="fixed left-1/2 top-1/2 z-[150] flex h-[min(92dvh,900px)] w-[min(96vw,1200px)] -translate-x-1/2 -translate-y-1/2 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-[#080b09] p-3 text-white shadow-2xl sm:p-5">
        <DialogTitle className="sr-only">{type === "video" ? "Video attachment" : "Image attachment"}</DialogTitle>
        {type === "video" ? (
          <video src={url} controls autoPlay playsInline className="max-h-full max-w-full rounded-lg" data-chat-media-viewer="video" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="Image attachment" className="max-h-full max-w-full rounded-lg object-contain" data-chat-media-viewer="image" />
        )}
      </DialogContent>
    </Dialog>
  );
}

