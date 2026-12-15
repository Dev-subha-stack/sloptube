"use client";

import { useEffect, useState } from "react";
import { NameWithStyle } from "@/components/StyledName";
import { supabase } from "@/integrations/supabase/client";
import { cleanNameStyle, NAME_EFFECTS, type NameEffect } from "@/lib/names/style";
import { useNameStyles } from "@/lib/store/nameStyles";
import { useSession } from "@/lib/store/session";

type Mode = "default" | "solid" | "gradient";

/** Settings > Name style: the colour (solid or gradient) and effect your name is drawn with, everywhere. */
export function NameStyleSettings() {
  const user = useSession((s) => s.user);
  const reload = useNameStyles((s) => s.reload);
  const [mode, setMode] = useState<Mode>("default");
  const [color, setColor] = useState("#3ea6ff");
  const [color2, setColor2] = useState("#ff4e8a");
  const [effect, setEffect] = useState<NameEffect>("none");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!user) return;
    void supabase
      .from("profiles")
      .select("name_color, name_color2, name_effect")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        const s = cleanNameStyle({ color: data?.name_color, color2: data?.name_color2, effect: data?.name_effect });
        if (s?.color) setColor(s.color);
        if (s?.color2) setColor2(s.color2);
        setMode(s?.color2 ? "gradient" : s?.color ? "solid" : "default");
        setEffect(s?.effect ?? "none");
        setReady(true);
      });
  }, [user]);

  if (!user || !ready) return null;
  const chosen = cleanNameStyle({ color: mode === "default" ? null : color, color2: mode === "gradient" ? color2 : null, effect });

  async function save() {
    setBusy(true);
    setNote(null);
    const { error } = await supabase.rpc("set_name_style", {
      p_color: (chosen?.color ?? null) as string,
      p_color2: (chosen?.color2 ?? null) as string,
      p_effect: chosen?.effect ?? "none",
    });
    setBusy(false);
    setNote(error ? { ok: false, text: "Your name style couldn't be saved. Try again." } : { ok: true, text: "Saved. Your name now looks like this everywhere." });
    if (!error) reload();
  }

  const pill = (on: boolean) => `rounded-full px-3 py-1.5 text-[13px] font-medium ${on ? "bg-text text-[var(--surface)]" : "bg-[var(--hover)] text-text hover:bg-[var(--active)]"}`;
  return (
    <section className="mt-8 border-t border-divider pt-6" data-name-style-settings>
      <h2 className="text-[16px] font-medium text-text">Name style</h2>
      <p className="mt-1 text-[13px] text-text-2">Pick a colour and an effect for your name. Everyone sees it on your comments, chats, channel and videos.</p>
      <div className="mt-4 rounded-xl bg-[var(--hover)] px-4 py-5 text-center text-[20px] font-medium text-text" data-name-preview>
        <NameWithStyle text={user.displayName || user.username} style={chosen} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Name colour">
        {(["default", "solid", "gradient"] as const).map((m) => (
          <button key={m} type="button" onClick={() => setMode(m)} aria-pressed={mode === m} className={pill(mode === m)} data-name-mode={m}>
            {m === "default" ? "Default colour" : m === "solid" ? "One colour" : "Gradient"}
          </button>
        ))}
      </div>
      {mode !== "default" && (
        <div className="mt-3 flex flex-wrap items-center gap-4 text-[13px] text-text-2">
          <label className="flex items-center gap-2">
            {mode === "gradient" ? "From" : "Colour"}
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-8 w-12 cursor-pointer rounded border border-divider bg-transparent" data-name-color />
          </label>
          {mode === "gradient" && (
            <label className="flex items-center gap-2">
              To
              <input type="color" value={color2} onChange={(e) => setColor2(e.target.value)} className="h-8 w-12 cursor-pointer rounded border border-divider bg-transparent" data-name-color2 />
            </label>
          )}
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Name effect">
        {NAME_EFFECTS.map((e) => (
          <button key={e.key} type="button" onClick={() => setEffect(e.key)} aria-pressed={effect === e.key} className={pill(effect === e.key)} data-name-effect={e.key}>
            {e.label}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => void save()} disabled={busy} className="btn-blue mt-4" data-name-save>
        {busy ? "Saving..." : "Save name style"}
      </button>
      {note && (
        <p role="status" className={`mt-2 text-[13px] ${note.ok ? "text-text-2" : "text-[var(--error)]"}`}>
          {note.text}
        </p>
      )}
    </section>
  );
}
