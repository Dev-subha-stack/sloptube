import { createFileRoute } from "@tanstack/react-router";
import { LiveWatch } from "@/components/live/Live";

function Page() {
  const { id } = Route.useParams();
  return <LiveWatch id={id} />;
}

export const Route = createFileRoute("/live/$id")({
  head: () => ({
    meta: [
      { title: "Live stream | sloptube" },
      { name: "description", content: "A live stream on sloptube." },
      { property: "og:title", content: "Live stream | sloptube" },
      { property: "og:description", content: "A live stream on sloptube." },
      { property: "og:type", content: "video.other" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});
