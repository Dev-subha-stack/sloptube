import { createFileRoute } from "@tanstack/react-router";
import { SlopPlusView } from "@/components/premium/SlopPlusView";

export const Route = createFileRoute("/slop-plus")({
  head: () => ({
    meta: [
      { title: "Slop+ | sloptube" },
      { name: "description", content: "Slop+ gives 200 MB uploads, a badge that grows with your membership, and a members-only chat." },
      { property: "og:title", content: "Slop+ | sloptube" },
      { property: "og:description", content: "Slop+ gives 200 MB uploads, a badge that grows with your membership, and a members-only chat." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SlopPlusView,
});
