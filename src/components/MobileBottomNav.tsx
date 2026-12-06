"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { AccountCircleIcon, HomeIcon, SnipsIcon, SubscriptionsIcon } from "@/components/icons";
import { useSession } from "@/lib/store/session";

/** Compact YouTube-inspired navigation for the phone layout. */
export function MobileBottomNav() {
  const pathname = usePathname();
  const user = useSession((s) => s.user);

  // The watch and vertical Snips viewers need the full viewport for playback.
  if (
    pathname === "/watch" ||
    pathname.startsWith("/watch/") ||
    pathname.startsWith("/embed/") ||
    pathname === "/shorts" ||
    pathname.startsWith("/shorts/") ||
    pathname === "/studio" ||
    pathname.startsWith("/studio/")
  ) {
    return null;
  }

  const homeActive = pathname === "/";
  const subscriptionsActive = pathname.startsWith("/feed/subscriptions") || pathname === "/subscriptions";
  const youActive =
    pathname === "/library" ||
    pathname.startsWith("/feed/history") ||
    pathname.startsWith("/feed/watch-later") ||
    pathname.startsWith("/playlists");
  const createHref = user ? "/upload" : "/login?next=%2Fupload";

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation" data-mobile-bottom-nav>
      <Link href="/" className="mobile-nav-item" data-mobile-nav-item data-active={homeActive || undefined} aria-current={homeActive ? "page" : undefined}>
        <span className="mobile-nav-icon"><HomeIcon className="h-[23px] w-[23px]" /></span>
        <span>Home</span>
      </Link>
      <Link href="/shorts" className="mobile-nav-item" data-mobile-nav-item>
        <span className="mobile-nav-icon"><SnipsIcon className="h-[24px] w-[24px]" /></span>
        <span>Snips</span>
      </Link>
      <Link href={createHref} className="mobile-nav-item mobile-nav-create" data-mobile-nav-item data-mobile-create aria-label="Create video">
        <span className="mobile-create-orb"><Plus className="h-6 w-6" strokeWidth={2.5} /></span>
        <span>Create</span>
      </Link>
      <Link href="/feed/subscriptions" className="mobile-nav-item" data-mobile-nav-item data-active={subscriptionsActive || undefined} aria-current={subscriptionsActive ? "page" : undefined}>
        <span className="mobile-nav-icon"><SubscriptionsIcon className="h-[23px] w-[23px]" /></span>
        <span>Subscriptions</span>
      </Link>
      <Link href="/library" className="mobile-nav-item" data-mobile-nav-item data-active={youActive || undefined} aria-current={youActive ? "page" : undefined}>
        <span className="mobile-nav-icon mobile-nav-avatar">
          {user ? <Avatar name={user.displayName} url={user.avatarUrl} size={24} /> : <AccountCircleIcon className="h-[23px] w-[23px]" />}
        </span>
        <span>You</span>
      </Link>
    </nav>
  );
}
