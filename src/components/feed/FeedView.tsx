import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { SkeletonRow, videoGridClass } from "@/components/VideoCard";
import type { feedState } from "@/lib/feed/server";
import type { shelfShorts } from "@/lib/shorts/server";
import { encodeCursor } from "@/lib/feed/cursor";
import type { FeedCard, FeedKind } from "@/lib/feed/types";
import { FeaturedVideo, pickFeatured } from "./FeaturedVideo";
import { FeedGrid } from "./FeedGrid";
import { LiveNowRow } from "@/components/live/Live";

const frame = "mx-auto max-w-[2200px] px-0 py-6 sm:px-6";

const CHIPS: { href: string; label: string; kind?: string }[] = [
  { href: "/", label: "All", kind: "newest" },
  { href: "/trending", label: "Trending", kind: "trending" },
  { href: "/shorts", label: "Snips" },
  { href: "/feed/subscriptions", label: "Subscriptions" },
  { href: "/top-rated", label: "Top rated" },
];

/** The home RPC caps its initial list at 1,000; continue with the existing feed endpoint at that boundary. */
function homeContinuation(cards: FeedCard[]): string | null {
  if (cards.length !== 1000) return null;
  const oldest = [...cards].sort(
    (a, b) =>
      Date.parse(a.publishedAt) - Date.parse(b.publishedAt) ||
      a.publishedAt.localeCompare(b.publishedAt) ||
      a.id.localeCompare(b.id),
  )[0];
  return oldest ? encodeCursor({ publishedAt: oldest.publishedAt, id: oldest.id }) : null;
}

/** YouTube-style chips under the top bar: quick jumps between feeds. */
function Chips({ kind }: { kind: string }) {
  return (
    <nav aria-label="Browse" className="chips sticky top-14 z-20 -mt-3 mb-4 flex gap-2 overflow-x-auto bg-[var(--page)] px-3 py-3 sm:mb-5 sm:gap-3 sm:px-0" data-feed-chips>
      {CHIPS.map((c) => {
        const active = c.kind === kind;
        return (
          <Link
            key={c.href}
            href={c.href}
            data-chip
            aria-current={active ? "page" : undefined}
            className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[14px] font-medium transition-colors duration-200 ${
              active ? "bg-text text-[var(--surface)]" : "bg-[var(--hover)] text-text hover:bg-[var(--active)]"
            }`}
          >
            {c.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Header({ title, kind }: { title: string; kind?: string }) {
  return (
    <>
      {kind && <Chips kind={kind} />}
      <h1 className={kind ? "sr-only" : "mb-4 px-3 text-[20px] font-normal leading-7 text-text sm:px-0"}>{title}</h1>
    </>
  );
}

/** While the first page loads: the header over two rows of skeleton cards. */
export function FeedSkeleton({ title }: { title: string }) {
  return (
    <div className={frame} data-feed-state="loading">
      <Header title={title} />
      <div aria-hidden className="-mt-3 mb-5 flex gap-3 overflow-hidden px-3 py-3 sm:px-0">
        {CHIPS.map((c) => (
          <span key={c.href} className="h-8 w-20 shrink-0 rounded-[8px] bg-skeleton" />
        ))}
      </div>
      <div aria-hidden className="mb-8 grid gap-4 px-3 sm:px-0 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:gap-8">
        <div className="aspect-video rounded-[16px] bg-skeleton" />
        <div className="hidden flex-col justify-center gap-3 md:flex">
          <div className="h-4 w-24 bg-skeleton" />
          <div className="h-7 w-[85%] bg-skeleton" />
          <div className="h-7 w-[60%] bg-skeleton" />
        </div>
      </div>
      <div className={videoGridClass}>
        <SkeletonRow />
        <SkeletonRow />
        <SkeletonRow />
      </div>
    </div>
  );
}

/**
 * The home grid and /trending. With the feed flag off (or no database) the
 * feature 1 placeholder grid stays. Signed out people see the same feed.
 * Reads the request, so it is rendered inside <Suspense>.
 */
export type FeedViewData = { state: Awaited<ReturnType<typeof feedState>>; shelf: Awaited<ReturnType<typeof shelfShorts>> };

export function FeedView({
  kind,
  title,
  placeholder,
  data,
}: {
  kind: Extract<FeedKind, "newest" | "trending">;
  title: string;
  placeholder: { title?: string; hint?: string };
  data: FeedViewData;
}) {
  const { state, shelf } = data;
  switch (state.kind) {
    case "off":
    case "no-db":
      return (
        <div data-feed-state={state.kind}>
          <EmptyState {...placeholder} />
        </div>
      );
    case "not-set-up":
      return (
        <div data-feed-state="not-set-up">
          <EmptyState
            title="The home feed isn't set up yet."
            hint="Run supabase/migrations/008_feed.sql in the Supabase SQL editor."
          />
        </div>
      );
    case "ready": {
      // The Snips shelf (feature 11), only on the home feed and only with the shorts flag on.
      if (state.page.cards.length === 0 && shelf.length === 0) {
        return (
          <div className={frame} data-feed-state="empty">
            {kind === "newest" && <><Header title={title} kind={kind} /><LiveNowRow /></>}
            <EmptyState title="Nothing here yet" hint="Public videos show up here once they are processed." cards={4} />
          </div>
        );
      }
      // Home opens with the most watched of the newest videos, big; the grid follows without it.
      const featured =
        kind === "newest"
          ? state.page.featured !== undefined
            ? state.page.featured
            : pickFeatured(state.page.cards)
          : null;
      const page = {
        ...state.page,
        cards: featured ? state.page.cards.filter((c) => c.id !== featured.id) : state.page.cards,
        next: state.page.next ?? (kind === "newest" ? homeContinuation(state.page.cards) : null),
      };
      return (
        <div className={frame} data-feed-state="ready">
          <Header title={title} kind={kind} />
          {kind === "newest" && <LiveNowRow />}
          {featured && <FeaturedVideo video={featured} now={state.now} />}
          {kind === "newest" && <h2 className="mb-3 mt-5 px-3 text-[19px] font-bold leading-7 text-text sm:mb-4 sm:mt-0 sm:px-0 sm:text-[20px]">New videos</h2>}
          <FeedGrid kind={kind} initial={page} now={state.now} ranked={kind === "trending"} shelf={shelf} />
        </div>
      );
    }
  }
}

