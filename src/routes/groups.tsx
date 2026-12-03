import { createFileRoute } from "@tanstack/react-router";
import { GroupsView } from "@/components/groups/GroupsView";

export const Route = createFileRoute("/groups")({
  head: () => ({
    meta: [
      { title: "Group chats | sloptube" },
      { name: "description", content: "Group chats on sloptube: the community chat, the Slop+ Lounge, and groups you make." },
      { property: "og:title", content: "Group chats | sloptube" },
      { property: "og:description", content: "Group chats on sloptube: the community chat, the Slop+ Lounge, and groups you make." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GroupsView,
});
