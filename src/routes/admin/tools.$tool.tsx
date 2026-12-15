import { createFileRoute } from "@tanstack/react-router";
import { AdminShell, type AdminTab } from "@/components/admin/AdminShell";
import { AdminBroadcast, AdminOverview } from "@/components/admin/AdminOverview";
import { AdminApplications, AdminTickets, DmReports, LinkedAccounts, PrivateVideos, RemovedComments, SlopPlusAdmin, UserTools } from "@/components/admin/AdminTools";

const TOOLS: Record<string, { tab: AdminTab; title: string; hint: string; View: () => React.ReactNode }> = {
  overview: { tab: "overview", title: "Overview", hint: "How the site is doing right now.", View: AdminOverview },
  broadcast: { tab: "broadcast", title: "Official messages", hint: "Read-only messages from the SlopTube account to everyone.", View: AdminBroadcast },
  usertools: { tab: "usertools", title: "User tools", hint: "Find one account to time out, rename, or give Slop+.", View: UserTools },
  dmreports: { tab: "dmreports", title: "DM reports", hint: "Reported direct messages, with the last 10 messages of the chat.", View: DmReports },
  removed: { tab: "removed", title: "Removed comments", hint: "Deleted and removed comments from the last 30 days. Restore to undo.", View: RemovedComments },
  private: { tab: "private", title: "Private videos", hint: "Private videos from every account, for review.", View: PrivateVideos },
  alts: { tab: "alts", title: "Linked accounts", hint: "Accounts that share a network or a device.", View: LinkedAccounts },
  tickets: { tab: "tickets", title: "Support tickets", hint: "Private help chats opened by users.", View: AdminTickets },
  applications: { tab: "applications", title: "Staff applications", hint: "Open or close applications and review what people sent.", View: AdminApplications },
  slopplus: { tab: "slopplus", title: "Slop+", hint: "Prices and members.", View: SlopPlusAdmin },
};

export const Route = createFileRoute("/admin/tools/$tool")({
  ssr: false,
  head: ({ params }) => {
    const t = TOOLS[params.tool];
    const title = `${t?.title ?? "Tools"} | sloptube admin`;
    const description = t?.hint ?? "Staff tools for sloptube.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        { name: "robots", content: "noindex" },
      ],
    };
  },
  component: ToolPage,
});

function ToolPage() {
  const { tool } = Route.useParams();
  const t = TOOLS[tool] ?? TOOLS["usertools"]!;
  return (
    <AdminShell tab={t.tab} title={t.title} hint={t.hint}>
      <t.View />
    </AdminShell>
  );
}
