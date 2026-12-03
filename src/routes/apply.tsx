import { createFileRoute } from "@tanstack/react-router";
import { ApplyView } from "@/components/support/SupportView";

export const Route = createFileRoute("/apply")({
  head: () => ({
    meta: [
      { title: "Apply for staff | sloptube" },
      { name: "description", content: "Apply to join the sloptube moderation and staff team." },
      { property: "og:title", content: "Apply for staff | sloptube" },
      { property: "og:description", content: "Apply to join the sloptube moderation and staff team." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ApplyView,
});
