// Ported page: the original app's /trending.
import { createFileRoute, Link } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { metadataToHead } from "@/lib/seo/head";

import { FeedView } from "@/components/feed/FeedView";

const metadata = { title: "Trending | sloptube" };

const loadFeed = createServerFn({ method: "GET" }).handler(async () => {
  const { feedState } = await import("@/lib/feed/server");
  const { shelfShorts } = await import("@/lib/shorts/server");
  void shelfShorts;
  const { trendingHashtags } = await import("@/lib/feed/server");
  const [state, hashtags] = await Promise.all([feedState("trending"), trendingHashtags()]);
  const shelf: Awaited<ReturnType<typeof shelfShorts>> = [];
  return { state, shelf, hashtags };
});

function Page() {
  const data = Route.useLoaderData();
  return (
    <>
      {data.hashtags.length > 0 && (
        <section className="px-3 pt-6 sm:px-6" data-trending-hashtags>
          <h2 className="text-[16px] font-medium text-text">Trending hashtags</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {data.hashtags.map((h) => (
              <li key={h.tag}>
                <Link to="/hashtag/$tag" params={{ tag: h.tag }} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--hover)] px-3 text-[13px] text-text hover:bg-[var(--active)]">
                  <span className="font-medium">#{h.tag}</span>
                  <span className="text-text-2">{h.videos}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <FeedView kind="trending" title="Trending" placeholder={{ title: "Nothing is trending yet.", hint: "Trending arrives once there are videos to watch." }} data={{ state: data.state, shelf: data.shelf }} />
    </>
  );
}


export const Route = createFileRoute("/trending")({

  loader: () => loadFeed(),
  head: () => metadataToHead(metadata),
  component: Page,
});
