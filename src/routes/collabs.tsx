import { createFileRoute } from "@tanstack/react-router";
import { CollabsView } from "@/components/collabs/Collabs";

export const Route = createFileRoute("/collabs")({
  head: () => ({
    meta: [
      { title: "Collaborations | sloptube" },
      { name: "description", content: "Invitations to collaborate on videos with other sloptube channels." },
      { property: "og:title", content: "Collaborations | sloptube" },
      { property: "og:description", content: "Invitations to collaborate on videos with other sloptube channels." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CollabsView,
});
