// Release notes. The newest entry goes FIRST. After the site is published, the first visit
// sends the newest entry once (per version) to everyone, as a message from the official
// SlopTube account. Add an entry here whenever new features ship; never reuse a version.

export type ChangelogEntry = { version: string; title: string; body: string };

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "2026-12-12",
    title: "What's new on SlopTube",
    body: [
      "• Name styles: pick a colour, gradient and effect (glow, shimmer, wave, outline) for your name in Settings.",
      "• Live: streams now show on Home, with SlopTube's own live chat.",
      "• Go live from Twitch, Kick, your own stream link, or share your screen straight from the browser.",
      "• Official SlopTube messages: updates like this one arrive here in Messages.",
      "• \"Keep this account signed in on this device\" option when signing in.",
      "• Fixed: Snips restarting on their own, and the Posts tab on channel pages.",
    ].join("\n"),
  },
];

export const LATEST_CHANGELOG: ChangelogEntry | null = CHANGELOG[0] ?? null;
