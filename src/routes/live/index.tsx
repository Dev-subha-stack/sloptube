import { createFileRoute } from "@tanstack/react-router";
import { LiveList } from "@/components/live/Live";

export const Route = createFileRoute("/live/")({
  head: () => ({
    meta: [
      { title: "Live | sloptube" },
      { name: "description", content: "Watch channels streaming live on sloptube, or go live yourself with OBS." },
      { property: "og:title", content: "Live | sloptube" },
      { property: "og:description", content: "Watch channels streaming live on sloptube, or go live yourself with OBS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LiveList,
});
