"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { canOpenTab } from "@/lib/admin/permissions";
import { usePerms } from "@/lib/store/perms";
import { useSession } from "@/lib/store/session";

const SECTIONS = [
  {
    label: "Dashboard",
    tabs: [{ key: "overview", label: "Overview", href: "/admin/tools/overview", icon: "📊" }],
  },
  {
    label: "People",
    tabs: [
      { key: "users", label: "Users", href: "/admin/users", icon: "👥" },
      { key: "roles", label: "Roles & badges", href: "/admin/roles", icon: "🏷️" },
      { key: "usertools", label: "User tools", href: "/admin/tools/usertools", icon: "🛠️" },
      { key: "alts", label: "Linked accounts", href: "/admin/tools/alts", icon: "🔗" },
      { key: "applications", label: "Applications", href: "/admin/tools/applications", icon: "📝" },
      { key: "slopplus", label: "Slop+", href: "/admin/tools/slopplus", icon: "✦" },
    ],
  },
  {
    label: "Content",
    tabs: [
      { key: "videos", label: "Videos", href: "/admin/videos", icon: "🎬" },
      { key: "private", label: "Private videos", href: "/admin/tools/private", icon: "🔒" },
      { key: "comments", label: "Comments", href: "/admin/comments", icon: "💬" },
      { key: "removed", label: "Removed comments", href: "/admin/tools/removed", icon: "🗑️" },
      { key: "words", label: "Word list", href: "/admin/words", icon: "🚫" },
    ],
  },
  {
    label: "Inbox",
    tabs: [
      { key: "queue", label: "Reports", href: "/admin", icon: "🚩" },
      { key: "dmreports", label: "DM reports", href: "/admin/tools/dmreports", icon: "✉️" },
      { key: "tickets", label: "Tickets", href: "/admin/tools/tickets", icon: "🎫" },
      { key: "bugs", label: "Bugs", href: "/admin/bugs", icon: "🐞" },
      { key: "suggestions", label: "Suggestions", href: "/admin/suggestions", icon: "💡" },
      { key: "messages", label: "Contact messages", href: "/admin/messages", icon: "📥" },
    ],
  },
  {
    label: "Site",
    tabs: [
      { key: "announcements", label: "Announcements", href: "/admin/announcements", icon: "📣" },
      { key: "broadcast", label: "Official messages", href: "/admin/tools/broadcast", icon: "📨" },
      { key: "log", label: "Mod log", href: "/admin/log", icon: "📜" },
    ],
  },
] as const;

export type AdminTab = (typeof SECTIONS)[number]["tabs"][number]["key"];

/** The admin pages: a sidebar of sections (a scrolling strip on phones), then the page in a card layout. */
export function AdminShell({ tab, title, hint, preview, children }: { tab: AdminTab; title: string; hint?: ReactNode; preview?: boolean; children: ReactNode }) {
  const user = useSession((s) => s.user);
  const loaded = useSession((s) => s.loaded);
  const perms = usePerms((s) => s.perms);
  const isAdmin = usePerms((s) => s.isAdmin);
  const load = usePerms((s) => s.load);
  useEffect(() => {
    if (loaded) load(user?.id ?? null);
  }, [loaded, user?.id, load]);
  // Only the tabs this person has the power for. The database checks every action again.
  const ready = loaded && perms !== null;
  const sections = ready ? SECTIONS.map((s) => ({ label: s.label, tabs: s.tabs.filter((t) => canOpenTab(t.key, perms, isAdmin)) })).filter((s) => s.tabs.length > 0) : [];
  const first = sections[0]?.tabs[0];
  const allowed = ready && canOpenTab(tab, perms, isAdmin);
  const item = (active: boolean) =>
    `flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-[14px] transition-colors ${
      active ? "bg-[var(--studio-accent)] font-medium text-white" : "text-text-2 hover:bg-hover hover:text-text"
    }`;
  return (
    <div className="min-h-[calc(100dvh-56px)] bg-[var(--studio-page)]" data-admin-page={tab}>
      <div className="mx-auto flex max-w-[1400px] flex-col lg:flex-row">
        <aside className="hidden w-[240px] shrink-0 border-r border-divider px-3 py-6 lg:block" aria-label="Admin sections">
          <p className="px-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-text-3">Admin panel</p>
          <nav aria-label="Admin" className="sticky top-[72px] mt-3 max-h-[calc(100dvh-110px)] space-y-4 overflow-y-auto pb-6">
            {sections.map((s) => (
              <div key={s.label}>
                <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-3">{s.label}</p>
                <div className="space-y-0.5">
                  {s.tabs.map((t) => (
                    <Link key={t.key} href={t.href} aria-current={t.key === tab ? "page" : undefined} className={item(t.key === tab)}>
                      <span aria-hidden className="w-5 text-center text-[15px]">{t.icon}</span>
                      <span className="truncate">{t.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </nav>
        </aside>
        <nav aria-label="Admin" className="flex gap-1.5 overflow-x-auto border-b border-divider bg-surface px-3 py-2 lg:hidden">
          {sections.flatMap((s) => s.tabs).map((t) => (
            <Link key={t.key} href={t.href} aria-current={t.key === tab ? "page" : undefined} className={`${item(t.key === tab)} whitespace-nowrap !rounded-full !py-1.5`}>
              <span aria-hidden>{t.icon}</span>
              {t.label}
            </Link>
          ))}
        </nav>
        <div className="min-w-0 flex-1 px-4 py-6 sm:px-8">
          {preview && (
            <p className="mb-4 rounded-lg bg-hover px-4 py-3 text-[13px] text-text-2" data-preview-notice>
              Preview: made up rows, shown in development without a database.
            </p>
          )}
          <header className="mb-6 border-b border-divider pb-4">
            <h1 className="text-[26px] font-semibold leading-8 text-text">{title}</h1>
            {hint && <p className="mt-1 text-[14px] text-text-2">{hint}</p>}
          </header>
          {!ready ? (
            <p className="text-[14px] text-text-2" data-admin-loading>
              Loading...
            </p>
          ) : allowed ? (
            children
          ) : (
            <p className={`${card} px-4 py-8 text-center text-[14px] text-text-2`} data-admin-denied>
              {user ? "Your role doesn't include this page." : "Sign in with a staff account to see this page."}
              {first && (
                <>
                  {" "}
                  <Link href={first.href} className="text-[var(--link)]">
                    Go to {first.label}
                  </Link>
                </>
              )}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminError({ code }: { code: string }) {
  return (
    <p className={`${card} px-4 py-6 text-center text-[14px] text-text-2`} data-admin-error={code}>
      {code === "not_set_up" ? "Moderation isn't set up yet: run migration 016." : "The admin data could not be read. Try again."}
    </p>
  );
}

export const card = "rounded-xl bg-surface shadow-[0_1px_3px_rgba(0,0,0,0.08)] ring-1 ring-divider dark:shadow-none";
