// Ported page: the original app's /. Home lists every public video, newest upload first.
import { queryOptions, useQuery } from "@tanstack/react-query";
import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createServerFn } from "@tanstack/react-start";
import { metadataToHead } from "@/lib/seo/head";

import { FeedSkeleton, FeedView, type FeedViewData } from "@/components/feed/FeedView";

const metadata = { title: "sloptube", description: "A video platform, built in the open one feature at a time." };

/** How long the home list counts as fresh: coming back within this shows it instantly with no new read. */
const HOME_STALE_MS = 5 * 60 * 1000;

const loadHome = createServerFn({ method: "GET" }).handler(async (): Promise<FeedViewData> => {
  const { homeState } = await import("@/lib/feed/server");
  const { shelfShorts } = await import("@/lib/shorts/server");
  const state = await homeState();
  const shelf = state.kind === "ready" ? await shelfShorts() : [];
  return { state, shelf };
});

const homeQuery = queryOptions({
  queryKey: ["home-videos"],
  queryFn: () => loadHome(),
  staleTime: HOME_STALE_MS,
  gcTime: 30 * 60 * 1000,
});

function Page() {
  const initial = Route.useLoaderData();
  // The loader's copy seeds the cache on the first visit; later visits read the cache.
  const { data } = useQuery({
    ...homeQuery,
    initialData: initial,
    ...(initial.state.kind === "ready" ? { initialDataUpdatedAt: initial.state.now } : {}),
  });
  return <FeedView kind="newest" title="Recommended" placeholder={{}} data={data} />;
}

function HomeLoadError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  const [retrying, setRetrying] = useState(false);
  return (
    <div role="alert" className="flex min-h-64 flex-col items-center justify-center gap-4 p-6 text-center text-text-2">
      <p>Couldn't load videos. Check your connection and try again.</p>
      <Button variant="outline" disabled={retrying} onClick={async () => {
        setRetrying(true);
        try {
          await router.invalidate();
          reset();
        } finally {
          setRetrying(false);
        }
      }}><RefreshCw className={retrying ? "animate-spin" : ""} />{retrying ? "Retrying…" : "Try again"}</Button>
    </div>
  );
}

export const Route = createFileRoute("/")({
  pendingComponent: () => <FeedSkeleton title="Recommended" />,
  pendingMs: 150,
  pendingMinMs: 200,
  // Cached list returns at once; a list older than 5 minutes refreshes in the background.
  loader: ({ context }) => context.queryClient.ensureQueryData({ ...homeQuery, revalidateIfStale: true }),
  head: () => metadataToHead(metadata),
  component: Page,
  errorComponent: HomeLoadError,
});
