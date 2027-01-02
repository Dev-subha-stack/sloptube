"use client";

import { useEffect, type CSSProperties } from "react";
import { nameStyleProps, type NameStyle } from "@/lib/names/style";
import { useNameStyles } from "@/lib/store/nameStyles";
import { useStaff } from "@/lib/store/staff";

/** A name drawn with a given style (also used for the preview in Settings). */
export function NameWithStyle({ text, style }: { text: string; style: NameStyle | null | undefined }) {
  if (!style) return <>{text}</>;
  const { className, vars } = nameStyleProps(style);
  return (
    <span className={className} style={vars as CSSProperties} data-name-style={style.effect}>
      {style.effect === "wave"
        ? [...text.slice(0, 60)].map((ch, i) => (
            <span key={i} className="name-wave-ch" style={{ animationDelay: `${i * 70}ms` }}>
              {ch === " " ? "\u00a0" : ch}
            </span>
          ))
        : text}
    </span>
  );
}

/** A person's or channel's name in the colour and effect its owner picked. `name` is their username or channel handle. */
export function StyledName({ name, text }: { name: string | null | undefined; text: string }) {
  const load = useNameStyles((s) => s.load);
  const loadBadges = useStaff((s) => s.load);
  const key = name?.toLowerCase();
  const style = useNameStyles((s) => (key ? s.byName[key] : undefined));
  const slopPlus = useStaff((s) => !!key && (s.customByName[key] ?? [])
    .some((badge) => /^slop\+(?:\s|$)/i.test(badge.name.trim())));
  useEffect(() => load(), [load]);
  useEffect(() => loadBadges(), [loadBadges]);
  const rendered = <NameWithStyle text={text} style={style} />;
  return slopPlus ? <span className="slop-plus-name">{rendered}</span> : rendered;
}
