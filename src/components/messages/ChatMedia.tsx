"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const links = new Map<string, string>();

/** A chat message's picture or video from a private bucket. Only people in the chat can get its link. */
export function ChatMedia({ bucket, path, type }: { bucket: "dm-media" | "group-media"; path: string; type: "image" | "video" }) {
  const key = `${bucket}/${path}`;
  const [url, setUrl] = useState<string | null>(() => links.get(key) ?? null);
  const [failed, setFailed] = useState(false);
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
  return type === "video" ? (
    <video src={url} controls preload="metadata" className="mb-1 block h-auto w-auto max-h-72 max-w-full rounded-[10px] object-contain" style={{ maxWidth: "min(320px, 100%)" }} onClick={(e) => e.stopPropagation()} data-dm-media="video" />
  ) : (
    <a href={url} target="_blank" rel="noopener noreferrer" data-external-ok onClick={(e) => e.stopPropagation()} className="mb-1 inline-block max-w-full overflow-hidden rounded-[10px] align-bottom">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="Attachment" loading="lazy" className="block h-auto w-auto max-h-72 max-w-full rounded-[10px] object-contain" style={{ maxWidth: "min(320px, 100%)" }} data-dm-media="image" />
    </a>
  );
}
