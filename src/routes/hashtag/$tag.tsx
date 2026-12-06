import { createFileRoute, notFound, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { VideoCard, videoGridClass } from "@/components/VideoCard";
import { cleanHashtag } from "@/lib/text/linkify";

const loadHashtag = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ tag: z.string().min(1).max(60) }).parse(d))
  .handler(async ({ data }) => {
    const { hashtagCards } = await import("@/lib/feed/server");
    return hashtagCards(data.tag);
  });

function HashtagPage() {
  const { tag, cards, now } = Route.useLoaderData();
  return (
    <div className="px-0 py-6 sm:px-6" data-hashtag-page={tag}>
      <h1 className="px-3 text-[24px] font-medium text-text sm:px-0">#{tag}</h1>
      <p className="mb-6 px-3 text-[13px] text-text-2 sm:px-0">
        {cards.length} {cards.length === 1 ? "video" : "videos"}
      </p>
      {cards.length === 0 ? (
        <p className="px-3 text-[14px] text-text-2 sm:px-0">
          No public videos use this hashtag yet. Add #{tag} to a video&apos;s title, description or tags to start it.
        </p>
      ) : (
        <div className={videoGridClass}>
          {cards.map((c, i) => (
            <VideoCard key={c.id} video={c} now={now} eager={i < 4} heading="h2" hoverPreview={false} />
          ))}
        </div>
      )}
    </div>
  );
}

export const Route = createFileRoute("/hashtag/$tag")({
  loader: async ({ params }) => {
    const tag = cleanHashtag(decodeURIComponent(params.tag));
    if (!tag) throw notFound();
    return { tag, ...(await loadHashtag({ data: { tag } })) };
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `#${loaderData.tag} | sloptube` : "Hashtag | sloptube";
    const description = loaderData ? `Videos tagged #${loaderData.tag} on sloptube.` : "Videos by hashtag on sloptube.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: HashtagPage,
  notFoundComponent: () => (
    <div className="px-6 py-16 text-center">
      <h1 className="text-[20px] text-text">That isn&apos;t a hashtag.</h1>
      <Link to="/trending" className="btn-blue mt-4 inline-flex">
        See trending hashtags
      </Link>
    </div>
  ),
  errorComponent: ({ error }: ErrorComponentProps) => (
    <div className="px-6 py-16 text-center text-[14px] text-text-2">This hashtag couldn&apos;t be loaded. {error instanceof Error ? "Try again in a moment." : ""}</div>
  ),
});
