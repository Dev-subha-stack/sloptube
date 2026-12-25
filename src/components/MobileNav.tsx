"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";
import { useFlag, useSession } from "@/lib/store/session";
import {
  AccountCircleIcon,
  HomeIcon,
  SnipsIcon,
  SubscriptionsIcon,
  UploadIcon,
} from "@/components/icons";

type Tab = {
  key: "home" | "snips" | "create" | "subscriptions" | "you";
  href: string;
  label: string;
  Icon: ComponentType<{ className?: string }>;
  create?: boolean;
};

/** A compact, thumb-friendly navigation bar for phones; all links use existing app routes. */
export function MobileNav() {
  const pathname = usePathname();
  const user = useSession((s) => s.user);
  const shorts = useFlag("shorts");
  const upload = useFlag("upload");
  const subscriptions = useFlag("subscriptions");
  const engagement = useFlag("engagement");

  if (pathname.startsWith("/embed/") || pathname.startsWith("/studio") || pathname.startsWith("/admin")) return null;

  const tabs: Tab[] = [
    { key: "home", href: "/", label: "Home", Icon: HomeIcon },
    ...(shorts ? [{ key: "snips" as const, href: "/shorts", label: "Snips", Icon: SnipsIcon }] : []),
    ...(upload
      ? [{
          key: "create" as const,
          href: user ? "/upload" : "/login?next=/upload",
          label: "Create",
          Icon: UploadIcon,
          create: true,
        }]
      : []),
    ...(subscriptions
      ? [{ key: "subscriptions" as const, href: "/feed/subscriptions", label: "Subscriptions", Icon: SubscriptionsIcon }]
      : []),
    {
      key: "you",
      href: user?.channelHandle ? `/@${user.channelHandle}` : engagement ? "/library" : user ? "/settings" : "/login",
      label: "You",
      Icon: AccountCircleIcon,
    },
  ];

  const youActive =
    pathname.startsWith("/@") ||
    pathname.startsWith("/library") ||
    pathname.startsWith("/settings") ||
    pathname.startsWith("/feed/history") ||
    pathname.startsWith("/feed/watch-later") ||
    pathname.startsWith("/playlists");

  return (
    <nav className="mobile-bottom-nav tab:hidden" aria-label="Main navigation" data-mobile-bottom-nav>
      <div className="mobile-bottom-nav__items">
        {tabs.map(({ key, href, label, Icon, create }) => {
          const active =
            key === "home"
              ? pathname === "/"
              : key === "snips"
                ? pathname.startsWith("/shorts")
                : key === "subscriptions"
                  ? pathname.startsWith("/feed/subscriptions")
                  : key === "you"
                    ? youActive
                    : false;

          return (
            <Link
              key={key}
              href={href}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              data-mobile-nav={key}
              className={`mobile-nav-link ${create ? "mobile-nav-link--create" : ""}`}
            >
              <span className={`mobile-nav-icon ${create ? "mobile-nav-icon--create" : ""}`}>
                <Icon className="h-6 w-6" />
              </span>
              <span className="mobile-nav-label">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
