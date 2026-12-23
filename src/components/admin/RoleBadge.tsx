"use client";

import { useEffect } from "react";
import { getRoleBadge, type UserRole } from "@/lib/admin/roles";
import { badgeTextColor } from "@/lib/admin/permissions";
import { useStaff, type CustomBadgeInfo } from "@/lib/store/staff";

function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z" />
    </svg>
  );
}

/** Owner and Admin keep the original shield; other staff roles use the badge art. */
export function RoleBadge({ role }: { role: UserRole | "owner" | string | null | undefined }) {
  const badge = getRoleBadge(role);
  if (!badge) return null;
  const normalizedRole = String(role ?? "").toLowerCase();
  const keepOriginalShield = normalizedRole === "owner" || normalizedRole === "admin";
  const artIndex = normalizedRole === "moderator" || normalizedRole === "mod" ? 2 : 2;

  return (
    <span
      className="ml-1 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 align-middle text-[11px] font-medium leading-none"
      style={{ backgroundColor: badge.bg, color: badge.color }}
      title={badge.label}
      aria-label={badge.label}
      data-role-badge={role ?? undefined}
    >
      {keepOriginalShield ? <ShieldIcon className="h-3 w-3" /> : <BadgeSpriteMark index={artIndex} />}
      {badge.label}
    </span>
  );
}

const BADGE_ART: Record<string, { index: number; seededEmoji?: string }> = {
  owner: { index: 0 },
  admin: { index: 1 },
  mod: { index: 2 },
  creator: { index: 3 },
  helper: { index: 4, seededEmoji: "⭐" },
  "staff lead": { index: 5 },
  og: { index: 6, seededEmoji: "👼" },
  "slop+": { index: 7, seededEmoji: "✦" },
  "slop+ 1m": { index: 8, seededEmoji: "⭐" },
  "slop+ 3m": { index: 9, seededEmoji: "🔥" },
  "slop+ 6m": { index: 10, seededEmoji: "💎" },
  "slop+ 1y": { index: 11, seededEmoji: "👑" },
};

function badgeNameKey(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function BadgeSpriteMark({ index }: { index: number }) {
  const column = index % 4;
  const row = Math.floor(index / 4);
  return (
    <span
      aria-hidden="true"
      className="block h-4 w-4 shrink-0 bg-no-repeat"
      style={{
        backgroundImage: "url('/badges/sloptube-badge-sprite.png')",
        backgroundSize: "400% 300%",
        backgroundPosition: `${(column / 3) * 100}% ${(row / 2) * 100}%`,
      }}
    />
  );
}

function badgeDisplayName(name: string) {
  return name
    .replace(/^slop\+/i, "Slop+")
    .replace(/\b(\d+)(m|y)\b/gi, (_, count: string, unit: string) => `${count}${unit.toUpperCase()}`);
}

const NONE: CustomBadgeInfo[] = [];

/** Custom and milestone badges retain their labels and selected colors with generated artwork. */
export function CustomRoleBadge({ name, color, emoji, image }: CustomBadgeInfo) {
  const key = badgeNameKey(name);
  const art = BADGE_ART[key];
  const useGeneratedArt = !!art && !image && (!emoji || emoji === art.seededEmoji);
  const displayName = badgeDisplayName(name);

  return (
    <span
      className="ml-1 inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded-full border border-white/40 px-1.5 py-[3px] align-middle text-[11px] font-semibold leading-none shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_1px_3px_rgba(15,23,42,0.2)] transition duration-150 hover:-translate-y-px hover:shadow-md"
      style={{ backgroundColor: color, color: badgeTextColor(color) }}
      title={displayName}
      aria-label={displayName}
      data-custom-badge={name}
    >
      {image ? (
        <img src={`/api/public/images/badges/${image}`} alt="" loading="lazy" className="h-4 w-4 shrink-0 rounded-[5px] border border-white/50 object-cover shadow-sm" />
      ) : useGeneratedArt && art ? (
        <BadgeSpriteMark index={art.index} />
      ) : emoji ? (
        <span aria-hidden="true" className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-white/20 text-[11px] shadow-inner">{emoji}</span>
      ) : null}
      <span>{displayName}</span>
    </span>
  );
}

/** The badges for a channel handle or username: the staff badge, then any custom role badges. */
export function StaffBadge({ name }: { name: string | null | undefined }) {
  const load = useStaff((s) => s.load);
  const key = name?.toLowerCase();
  const badge = useStaff((s) => (key ? s.byName[key] : undefined));
  const custom = useStaff((s) => (key ? s.customByName[key] : undefined)) ?? NONE;
  useEffect(() => load(), [load]);
  if (!badge && custom.length === 0) return null;
  return (
    <>
      {badge && <RoleBadge role={badge} />}
      {custom.map((b) => (
        <CustomRoleBadge key={b.name} {...b} />
      ))}
    </>
  );
}

/** Only the custom role badges for a name (the admin list shows the staff badge itself). */
export function CustomBadgesFor({ name }: { name: string | null | undefined }) {
  const load = useStaff((s) => s.load);
  const key = name?.toLowerCase();
  const custom = useStaff((s) => (key ? s.customByName[key] : undefined)) ?? NONE;
  useEffect(() => load(), [load]);
  return (
    <>
      {custom.map((b) => (
        <CustomRoleBadge key={b.name} {...b} />
      ))}
    </>
  );
}
