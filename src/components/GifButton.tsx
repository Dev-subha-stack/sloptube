"use client";

import { useEffect, useState } from "react";
import { Heart, TrendingUp, Smile, Laugh, Flame, PawPrint, Bookmark } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { isKlipyGifUrl, parseKlipyFavorites, parseKlipyGifs, type KlipyGif } from "@/lib/gifs/safe";
import { useSession } from "@/lib/store/session";

const KLIPY_APP_KEY = (import.meta.env["VITE_KLIPY_APP_KEY"] as string | undefined)?.trim() ?? "";
const KLIPY_API = "https://api.klipy.com/api/v1";
const FAVOURITES_LIMIT = 100;

const GIF_SECTIONS = [
  { id: "trending", label: "Trending", query: "", icon: TrendingUp },
  { id: "reactions", label: "Reactions", query: "reaction", icon: Smile },
  { id: "funny", label: "Funny", query: "funny", icon: Laugh },
  { id: "love", label: "Love", query: "love", icon: Heart },
  { id: "memes", label: "Memes", query: "meme", icon: Flame },
  { id: "animals", label: "Animals", query: "cute animals", icon: PawPrint },
  { id: "favorites", label: "Favourites", query: "", icon: Bookmark },
] as const;

function favouritesKey(userId: string): string {
  return "sloptube:gif-favourites:" + userId;
}

function readFavourites(userId: string): KlipyGif[] {
  try {
    const raw = window.localStorage.getItem(favouritesKey(userId));
    return raw ? parseKlipyFavorites(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

/** Opens the KLIPY GIF picker, with searchable sections and per-account local favourites. */
export function GifButton({ onAdd, onError, disabled, disabledNote }: { onAdd: (link: string) => void; onError?: (text: string) => void; disabled?: boolean; disabledNote?: string }) {
  const user = useSession((s) => s.user);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [activeSection, setActiveSection] = useState<string>("trending");
  const [gifs, setGifs] = useState<KlipyGif[] | null>(null);
  const [favourites, setFavourites] = useState<KlipyGif[]>([]);
  const [note, setNote] = useState<string | null>(null);

  const isFavourites = activeSection === "favorites";
  const visibleGifs = isFavourites
    ? favourites.filter((gif) => !q.trim() || gif.title.toLowerCase().includes(q.trim().toLowerCase()))
    : gifs ?? [];

  useEffect(() => {
    setFavourites(user?.id ? readFavourites(user.id) : []);
  }, [user?.id]);

  useEffect(() => {
    if (!open) return;

    if (isFavourites) {
      setGifs([]);
      setNote(null);
      return;
    }

    if (!KLIPY_APP_KEY) {
      setGifs([]);
      setNote("KLIPY isn't configured. Add VITE_KLIPY_APP_KEY to the app environment.");
      return;
    }

    const section = GIF_SECTIONS.find((item) => item.id === activeSection);
    const term = q.trim() || section?.query || "";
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
        setNote(list.length ? null : "No GIFs found. Try another section or search.");
      } catch {
        if (ctl.signal.aborted) return;
        setGifs([]);
        setNote("KLIPY GIFs couldn't load. Check the API key and try again.");
      }
    }, q.trim() ? 300 : 0);

    return () => {
      clearTimeout(timeout);
      ctl.abort();
    };
  }, [open, q, activeSection, isFavourites]);

  if (!user) return null;
  const accountId = user.id;

  const cls = "grid h-8 shrink-0 place-items-center rounded-[6px] border border-divider px-1.5 text-[11px] font-bold tracking-wide text-icon hover:bg-hover disabled:opacity-50";

  function toggleFavourite(gif: KlipyGif) {
    const exists = favourites.some((item) => item.id === gif.id);
    const next = exists
      ? favourites.filter((item) => item.id !== gif.id)
      : [gif, ...favourites].slice(0, FAVOURITES_LIMIT);

    setFavourites(next);
    try {
      window.localStorage.setItem(favouritesKey(accountId), JSON.stringify(next));
    } catch {
      onError?.("Couldn't save this favourite on this device.");
    }
  }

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
      <PopoverContent side="top" align="start" collisionPadding={12} className="z-[80] flex h-[min(540px,calc(100dvh-96px))] max-h-[min(540px,var(--radix-popover-content-available-height))] w-[min(390px,calc(100vw-24px))] flex-col bg-surface p-3 shadow-xl" data-gif-menu>
        <div className="mb-2 flex shrink-0 items-center justify-between px-1">
          <div>
            <p className="text-[14px] font-bold text-text">GIFs</p>
            <p className="text-[11px] text-text-3">Find the perfect reaction</p>
          </div>
          <span className="rounded-full border border-divider px-2 py-1 text-[10px] font-bold tracking-wide text-text-3">KLIPY</span>
        </div>

        <div className="relative mb-2 shrink-0">
          <input
            value={q}
            autoFocus
            maxLength={60}
            onChange={(event) => setQ(event.target.value)}
            placeholder={isFavourites ? "Search your favourites" : "Search GIFs"}
            aria-label="Search GIFs"
            className="block w-full rounded-xl border border-[var(--input-border)] bg-transparent px-3 py-2 text-[13px] text-text outline-none placeholder:text-text-3 focus:border-[var(--focus)]"
          />
        </div>

        <div className="mb-2 flex shrink-0 gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]" role="tablist" aria-label="GIF sections">
          {GIF_SECTIONS.map((section) => {
            const selected = activeSection === section.id;
            const Icon = section.icon;
            return (
              <button
                key={section.id}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-pressed={selected}
                data-gif-section={section.id}
                onClick={() => {
                  setActiveSection(section.id);
                  setQ("");
                  setNote(null);
                }}
                className={"inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors " + (selected ? "border-[var(--link)] bg-[var(--link)]/10 text-[var(--link)]" : "border-divider text-text-2 hover:bg-hover")}
              >
                <Icon size={13} strokeWidth={2.2} />
                {section.label}
                {section.id === "favorites" && favourites.length > 0 && <span className="text-[10px] opacity-75">{favourites.length}</span>}
              </button>
            );
          })}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-0.5">
          {!isFavourites && gifs === null && <p className="py-8 text-center text-[13px] text-text-2">Loading GIFs…</p>}
          {!isFavourites && note && <p className="py-8 text-center text-[13px] text-text-2">{note}</p>}
          {isFavourites && visibleGifs.length === 0 && (
            <div className="px-4 py-10 text-center">
              <Heart size={25} className="mx-auto mb-2 text-text-3" />
              <p className="text-[13px] font-semibold text-text">{q.trim() ? "No matching favourites" : "No favourites yet"}</p>
              <p className="mt-1 text-[11px] text-text-3">{q.trim() ? "Try a different search." : "Tap the heart on any GIF to save it here."}</p>
            </div>
          )}
          <div className="grid grid-cols-3 gap-1.5">
            {visibleGifs.map((gif) => {
              const saved = favourites.some((item) => item.id === gif.id);
              return (
                <div key={gif.id + gif.url} className="group relative aspect-square overflow-hidden rounded-lg bg-[var(--hover)]" data-gif-card>
                  <button
                    type="button"
                    title={gif.title || "Select GIF"}
                    aria-label={"Use GIF: " + (gif.title || "GIF")}
                    onClick={() => {
                      onAdd(gif.url);
                      setOpen(false);
                      setQ("");
                    }}
                    className="absolute inset-0 h-full w-full"
                    data-gif-result
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={gif.preview_url} alt={gif.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105" />
                  </button>
                  <button
                    type="button"
                    title={saved ? "Remove from favourites" : "Save to favourites"}
                    aria-label={saved ? "Remove from favourites" : "Save to favourites"}
                    aria-pressed={saved}
                    onClick={() => toggleFavourite(gif)}
                    className={"absolute right-1 top-1 z-10 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white shadow-sm backdrop-blur-sm transition-transform hover:scale-110 " + (saved ? "text-rose-400" : "text-white")}
                    data-gif-favourite
                  >
                    <Heart size={15} fill={saved ? "currentColor" : "none"} strokeWidth={2.2} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between border-t border-divider pt-2 text-[10px] text-text-3">
          <span>Favourites save on this device</span>
          <span>Powered by <a href="https://klipy.com" target="_blank" rel="noopener noreferrer" className="font-semibold underline">KLIPY</a></span>
        </div>
      </PopoverContent>
    </Popover>
  );
}
