"use client";

import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { GIF_MAX_BYTES, gifProblem } from "@/lib/messages/rules";
import { useSession } from "@/lib/store/session";

/** Uploads a GIF and hands back its link; the link shows as the moving picture wherever text is shown. */
export function GifButton({ onAdd, onError }: { onAdd: (link: string) => void; onError?: (text: string) => void }) {
  const user = useSession((s) => s.user);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  async function pick(file: File | undefined) {
    if (!file || !user) return;
    const problem = gifProblem(file);
    if (problem) return onError ? onError(problem) : window.alert(problem);
    setBusy(true);
    const path = `${user.id}/${Date.now()}.gif`;
    const { error } = await supabase.storage.from("gifs").upload(path, file, { contentType: "image/gif" });
    setBusy(false);
    if (error) {
      const text = "The GIF could not be uploaded. Try again.";
      return onError ? onError(text) : window.alert(text);
    }
    onAdd(`${window.location.origin}/api/public/images/gifs/${path}`);
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/gif"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          void pick(f);
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        title={`Add a GIF (up to ${Math.round(GIF_MAX_BYTES / 1024 / 1024)} MB)`}
        aria-label="Add a GIF"
        data-gif-button
        className="grid h-8 shrink-0 place-items-center rounded-[6px] border border-divider px-1.5 text-[11px] font-bold tracking-wide text-icon hover:bg-hover disabled:opacity-50"
      >
        {busy ? "…" : "GIF"}
      </button>
    </>
  );
}
