import { createFileRoute } from "@tanstack/react-router";
import { SupportView } from "@/components/support/SupportView";

export const Route = createFileRoute("/support")({
  head: () => ({
    meta: [
      { title: "Support tickets | sloptube" },
      { name: "description", content: "Open a private help chat with the sloptube team and follow your tickets." },
      { property: "og:title", content: "Support tickets | sloptube" },
      { property: "og:description", content: "Open a private help chat with the sloptube team and follow your tickets." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SupportView,
});
