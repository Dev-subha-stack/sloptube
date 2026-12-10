"use client";

import { useEffect, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { gifTextBlocked, safeGifs, type SnapGif } from "@/lib/gifs/safe";
import { useSession } from "@/lib/store/session";

const API = "https://gifsnap.com/api/v1/gifs";

/** Opens a GIF search (Gifsnap, safe results only) and hands back the picked GIF's link; the link shows as the moving picture wherever text is shown. */
export function GifButton({ onAdd, onError, disabled, disabledNote }: { onAdd: (link: string) => void; onError?: (text: string) => void; disabled?: boolean; disabledNote?: string }) {
  const user = useSession((s) => s.user);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [gifs, setGifs] = useState<SnapGif[] | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const term = q.trim();
    if (term && gifTextBlocked(term)) {
      setGifs([]);
      setNote("That search isn't allowed here.");
      return;
    }
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const url = new URL(term ? `${API}/search` : `${API}/trending`);
        if (term) url.searchParams.set("q", term);
        url.searchParams.set("limit", "30");
        const res = await fetch(url, { signal: ctl.signal });
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as { data?: SnapGif[] };
        const list = safeGifs(body.data ?? []);
        setGifs(list);
        setNote(list.length ? null : "No GIFs found.");
      } catch {
        if (ctl.signal.aborted) return;
        setGifs([]);
        setNote("GIFs couldn't load. Try again.");
      }
    }, term ? 300 : 0);
    return () => {
      clearTimeout(t);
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
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search GIFs"
          aria-label="Search GIFs"
          className="mb-2 block w-full shrink-0 rounded-full border border-[var(--input-border)] bg-transparent px-3 py-1.5 text-[13px] text-text outline-none focus:border-[var(--focus)]"
        />
        <div className="min-h-0 flex-1 overflow-y-auto">
          {gifs === null && <p className="py-6 text-center text-[13px] text-text-2">Loading...</p>}
          {note && <p className="py-6 text-center text-[13px] text-text-2">{note}</p>}
          <div className="grid grid-cols-3 gap-1">
            {gifs?.map((g) => (
              <button
                key={g.url}
                type="button"
                title={g.title}
                aria-label={g.title || "GIF"}
                onClick={() => {
                  onAdd(g.url);
                  setOpen(false);
                  setQ("");
                }}
                className="aspect-square overflow-hidden rounded-[6px] bg-[var(--hover)] hover:opacity-80"
                data-gif-result
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g.url} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
        <p className="shrink-0 pt-1.5 text-right text-[10px] text-text-3">GIFs by GifSnap</p>
      </PopoverContent>
    </Popover>
  );
}
