"use client";

import { useEffect, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { parseKlipyGifs, type KlipyGif } from "@/lib/gifs/safe";
import { useSession } from "@/lib/store/session";

const KLIPY_APP_KEY = (import.meta.env["VITE_KLIPY_APP_KEY"] as string | undefined)?.trim() ?? "";
const KLIPY_API = "https://api.klipy.com/api/v1";

/** Opens the KLIPY GIF picker and returns the selected provider-hosted media URL. */
export function GifButton({ onAdd, onError, disabled, disabledNote }: { onAdd: (link: string) => void; onError?: (text: string) => void; disabled?: boolean; disabledNote?: string }) {
  const user = useSession((s) => s.user);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [gifs, setGifs] = useState<KlipyGif[] | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (!KLIPY_APP_KEY) {
      setGifs([]);
      setNote("Klipy isn't configured yet. Add VITE_KLIPY_APP_KEY to your Vercel environment.");
      return;
    }

    const term = q.trim();
    setGifs(null);
    setNote(null);
    const ctl = new AbortController();
    const timeout = setTimeout(async () => {
      try {
        const endpoint = term ? "search" : "trending";
        const url = new URL(
          KLIPY_API + "/" + encodeURIComponent(KLIPY_APP_KEY) + "/gifs/" + endpoint
        );
        url.searchParams.set("page", "1");
        url.searchParams.set("per_page", "30");
        url.searchParams.set("locale", "in");
        url.searchParams.set("content_filter", "high");
        url.searchParams.set("format_filter", "gif,webp");
        if (term) url.searchParams.set("q", term);

        const response = await fetch(url, { signal: ctl.signal });
        if (!response.ok) throw new Error("KLIPY request failed: " + response.status);
        const payload: unknown = await response.json();
        const list = parseKlipyGifs(payload);
        setGifs(list);
        setNote(list.length ? null : "No GIFs found.");
      } catch {
        if (ctl.signal.aborted) return;
        setGifs([]);
        setNote("Klipy GIFs couldn't load. Check the API key and try again.");
      }
    }, term ? 300 : 0);

    return () => {
      clearTimeout(timeout);
      ctl.abort();
    };
  }, [open, q]);

  if (!user) return null;
  const cls = "grid h-8 shrink-0 place-items-center rounded-[6px] border border-divider px-1.5 text-[11px] font-bold tracking-wide text-icon hover:bg-hover disabled:opacity-50";
  if (disabled) {
    return (
      <button type="button" className={cls} aria-label="Add a GIF" title={disabledNote} onClick={() => disabledNote && onError?.(disabledNote)} data-gif-button="locked">
        GIF
      </button>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" title="Add a GIF" aria-label="Add a GIF" data-gif-button className={cls}>
          GIF
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" align="start" collisionPadding={12} className="z-[80] flex max-h-[min(380px,var(--radix-popover-content-available-height))] w-[300px] max-w-[calc(100vw-24px)] flex-col bg-surface p-2" data-gif-menu>
        <input
          value={q}
          autoFocus
          maxLength={60}
          onChange={(event) => setQ(event.target.value)}
          placeholder="Search KLIPY"
          aria-label="Search KLIPY"
          className="mb-2 block w-full shrink-0 rounded-full border border-[var(--input-border)] bg-transparent px-3 py-1.5 text-[13px] text-text outline-none focus:border-[var(--focus)]"
        />
        <div className="min-h-0 flex-1 overflow-y-auto">
          {gifs === null && <p className="py-6 text-center text-[13px] text-text-2">Loading...</p>}
          {note && <p className="py-6 text-center text-[13px] text-text-2">{note}</p>}
          <div className="grid grid-cols-3 gap-1">
            {gifs?.map((gif) => (
              <button
                key={gif.id + gif.url}
                type="button"
                title={gif.title}
                aria-label={gif.title || "GIF"}
                onClick={() => {
                  onAdd(gif.url);
                  setOpen(false);
                  setQ("");
                }}
                className="aspect-square overflow-hidden rounded-[6px] bg-[var(--hover)] hover:opacity-80"
                data-gif-result
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={gif.preview_url} alt={gif.title} loading="lazy" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
        <p className="shrink-0 pt-1.5 text-right text-[10px] text-text-3">
          Powered by <a href="https://klipy.com" target="_blank" rel="noopener noreferrer" className="font-semibold underline">KLIPY</a>
        </p>
      </PopoverContent>
    </Popover>
  );
}
