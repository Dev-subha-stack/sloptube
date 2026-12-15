// Name colours and effects people pick in Settings. No imports, so tests can load it directly.
// Keep in step with set_name_style() in the database.

export const NAME_EFFECTS = [
  { key: "none", label: "None" },
  { key: "glow", label: "Glow" },
  { key: "shimmer", label: "Shimmer" },
  { key: "wave", label: "Wave" },
  { key: "outline", label: "Outline" },
] as const;

export type NameEffect = (typeof NAME_EFFECTS)[number]["key"];
export type NameStyle = { color: string | null; color2: string | null; effect: NameEffect };

const HEX = /^#[0-9a-fA-F]{6}$/;
const isHex = (v: unknown): v is string => typeof v === "string" && HEX.test(v);

/** Cleans a saved style: bad colours are dropped, a second colour needs a first, unknown effects become none. */
export function cleanNameStyle(raw: { color?: unknown; color2?: unknown; effect?: unknown } | null | undefined): NameStyle | null {
  const color = isHex(raw?.color) ? raw.color.toLowerCase() : null;
  const color2 = color && isHex(raw?.color2) ? raw.color2.toLowerCase() : null;
  const effect = NAME_EFFECTS.some((e) => e.key === raw?.effect) ? (raw?.effect as NameEffect) : "none";
  if (!color && effect === "none") return null;
  return { color, color2, effect };
}

/** The classes and CSS variables that draw one styled name. */
export function nameStyleProps(s: NameStyle): { className: string; vars: Record<string, string> } {
  const classes = ["name-fx"];
  const vars: Record<string, string> = {};
  if (s.color) vars["--n1"] = s.color;
  if (s.color && s.color2) {
    vars["--n2"] = s.color2;
    classes.push("name-grad");
  } else if (s.color) {
    classes.push("name-solid");
  }
  if (s.effect !== "none") classes.push(`name-${s.effect}`);
  return { className: classes.join(" "), vars };
}
