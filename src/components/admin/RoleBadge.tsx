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

/** The staff badge keeps its original shared shield design. */
export function RoleBadge({ role }: { role: UserRole | "owner" | string | null | undefined }) {
  const badge = getRoleBadge(role);
  if (!badge) return null;
  return (
    <span
      className="ml-1 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 align-middle text-[11px] font-medium leading-none"
      style={{ backgroundColor: badge.bg, color: badge.color }}
      title={badge.label}
      aria-label={badge.label}
      data-role-badge={role ?? undefined}
    >
      <ShieldIcon className="h-3 w-3" />
      {badge.label}
    </span>
  );
}

type BadgeArtKind = "shield" | "play" | "helper" | "star" | "og" | "sparkle";

const BADGE_ART: Record<string, { kind: BadgeArtKind; seededEmoji?: string }> = {
  owner: { kind: "shield" },
  admin: { kind: "shield" },
  mod: { kind: "shield" },
  creator: { kind: "play" },
  helper: { kind: "helper", seededEmoji: "⭐" },
  "staff lead": { kind: "star" },
  og: { kind: "og", seededEmoji: "👼" },
  "slop+": { kind: "sparkle", seededEmoji: "✦" },
  "slop+ 1m": { kind: "sparkle", seededEmoji: "⭐" },
  "slop+ 3m": { kind: "sparkle", seededEmoji: "🔥" },
  "slop+ 6m": { kind: "sparkle", seededEmoji: "💎" },
  "slop+ 1y": { kind: "sparkle", seededEmoji: "👑" },
};

function badgeNameKey(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function BadgeMark({ kind }: { kind: BadgeArtKind }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5 shrink-0" {...common}>
      {kind === "shield" && (
        <>
          <path d="M12 3 5 6v5c0 4.2 2.8 7.8 7 9 4.2-1.2 7-4.8 7-9V6z" />
          <path d="m8.5 12 2.2 2.2 4.8-5" />
        </>
      )}
      {kind === "play" && (
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="m10 8.5 5.5 3.5-5.5 3.5z" />
        </>
      )}
      {kind === "helper" && (
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v8M8 12h8" />
        </>
      )}
      {kind === "star" && (
        <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.2 5.9-.9z" />
      )}
      {kind === "og" && (
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="m8.5 12 2.2 2.2 4.8-5" />
        </>
      )}
      {kind === "sparkle" && (
        <path d="m12 3 2.1 6.9L21 12l-6.9 2.1L12 21l-2.1-6.9L3 12l6.9-2.1z" />
      )}
    </svg>
  );
}

function badgeDisplayName(name: string) {
  return name
    .replace(/^slop\+/i, "Slop+")
    .replace(/\b(\d+)(m|y)\b/gi, (_, count: string, unit: string) => `${count}${unit.toUpperCase()}`);
}

const NONE: CustomBadgeInfo[] = [];

/** Custom and milestone badges use simple theme-colored marks and keep admin-selected icons. */
export function CustomRoleBadge({ name, color, emoji, image }: CustomBadgeInfo) {
  const key = badgeNameKey(name);
  const art = BADGE_ART[key];
  const useDefaultArt = !!art && !image && (!emoji || emoji === art.seededEmoji);
  const displayName = badgeDisplayName(name);

  return (
    <span
      className="ml-1 inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded-full border border-black/10 px-1.5 py-0.5 align-middle text-[11px] font-medium leading-none dark:border-white/15"
      style={{ backgroundColor: color, color: badgeTextColor(color) }}
      title={displayName}
      aria-label={displayName}
      data-custom-badge={name}
    >
      {image ? (
        <img src={`/api/public/images/badges/${image}`} alt="" loading="lazy" className="h-3.5 w-3.5 shrink-0 rounded-sm object-cover" />
      ) : useDefaultArt && art ? (
        <BadgeMark kind={art.kind} />
      ) : emoji ? (
        <span aria-hidden="true" className="grid h-3.5 w-3.5 shrink-0 place-items-center text-[11px]">{emoji}</span>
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
