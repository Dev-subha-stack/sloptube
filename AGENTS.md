<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules (sloptube port)

- Original Next.js components keep importing `next/*`; these resolve to small shims in `src/shims/` (tsconfig paths). Why: the ported UI stays unchanged.
- Original API handlers live in `src/handlers/**/route.ts`; each `src/routes/api/**` server route calls them through `callHandler`. Why: one adapter, unchanged handler logic.
- Pages load data through `createServerFn` loaders that dynamically import `src/lib/**/server.ts`; route files only `import type` from those modules. Why: server-only code stays out of the browser bundle.
- Server functions shared by several routes live in `src/functions/` (not `src/server/`, which the client import guard blocks).
- The browser session is in localStorage; `installAuthFetch` adds the bearer to same-origin `/api/*` and `/auth/yapin*` requests, and server code reads it from the request. Why: Lovable Cloud auth has no cookie session.
- `/@handle` addresses are a router rewrite onto `/c/$handle` (`src/router.tsx`). Why: TanStack has no prefix-param equivalent of the old rewrite.
- Profile pictures and banners sit in private buckets and are served by `/api/public/images/$bucket/$`. Why: the workspace blocks public buckets.
- The encoder worker (`worker/`) never holds database keys; it calls `/api/public/encoder/rpc` with `ENCODER_SECRET`, limited to the queue functions. Why: the service role key is not available outside Lovable Cloud.
- Banned accounts are refused by the database on every Data API request (`moderation_pre_request`).

- Without R2 settings, uploads use the private Cloud bucket `videos`: one signed PUT, then `direct_publish` (service role) makes the compressed MP4 playable as is; the player fetches `/api/media/<id>/<file>?link=1` with the bearer to get a signed link. Why: no outside encoder or R2 needed to upload.
- Account switching keeps each saved session in this browser (`sloptube-accounts`); staff powers are always checked in the database, never from browser storage. Why: fast switching without weakening admin checks.
- New uploads are saved private with no publish date (a draft); the Publish button applies the chosen visibility. Why: nothing goes live by accident.
- Private videos can be shared with named accounts through `video_shares`; `watch_video` grants those accounts playback. Why: trusted viewing without making the video unlisted.
- Channel emojis live in the private `emojis` bucket, served by the image proxy, and are written as `:name:` in comment text. Why: comments stay plain text.
- Staff powers come from `has_permission(<power>)` in the database (admins all, built-in moderators a fixed set, custom roles their listed powers); the admin tabs only hide what the database would refuse anyway. Custom role details are admin-only; everyone reads badges through `custom_badges()`. Why: custom roles can't widen access by tampering with the browser.
- Playlists and Watch later live in the database (`playlists`, `playlist_videos`, `watch_later`); lists read through `playlist_cards`/`playlist_summaries`/`watch_later_cards`, which drop videos the caller can't watch. Why: no sample data, and lists follow the account across devices.
- Home reads every public video in one `home_videos()` call (newest upload first, card fields only), cached in TanStack Query for 5 minutes; the home grid never renders `<video>` and shows a placeholder when a video has no picture. Why: instant return to Home and no video downloads in the grid.
- Community posts use dedicated posts/likes/votes/comments tables with database validation and owner-scoped writes; post images use the private posts bucket and image proxy. Why: channel attribution and engagement rules cannot be bypassed by browser edits.
- Appearance choices remain browser-local and are restored before paint through the shared appearance helper. Why: personal styling must not change other users' screens.
- Browser server-function transport retries only GET network failures and temporary gateway responses, at most three attempts, preserving headers and cancellation. Why: interrupted page reads can recover without replaying writes.
- Post engagement identities are owner-readable; public poll results use grouped counts, and feature settings use a caller-scoped snapshot with administrator-only full records. Why: public features must not disclose other users' activity or test membership.
- Community posts and their comments use the shared emoji provider already used by video comments and messages. Why: channel-origin codes render consistently across conversation surfaces.
- Slop+ membership, timeouts, group access and removed-comment text are decided by database functions (`is_slop_plus`, `active_timeout_tier`, `can_access_group`, quarantine trigger); screens only reflect them. Why: perks and restrictions can't be changed from the browser.
- Newer staff tools share one route, `/admin/tools/$tool`, with views in `AdminTools.tsx`, each gated by its own `has_permission` power. Why: one place to add a staff tool.
- Scheduled work runs through `/api/public/jobs/*` routes that call `authenticateCronRequest` first, created with the schedule tools. Why: only the platform scheduler can trigger them.
- Linked-account signals store only salted hashes, written by a signed-in server function through a service-only database function. Why: staff can spot shared networks/devices without storing addresses.

- Group message actions use membership-checked database functions for edits/reactions; post comment parent validation keeps replies in the same post. Why: message controls cannot bypass authorship or conversation access.
- Text everywhere renders through `LinkedText` (`richParts`): web links, `#hashtags` (to `/hashtag/$tag`) and uploaded GIF links (private `gifs` bucket via the image proxy, always loaded by path from this site). Why: one renderer, comments stay plain text.
- `ExternalLinkGuard` in the root layout intercepts every link click that fails `isTrustedLink`; add `data-external-ok` only to links the app itself builds (signed storage links). Why: one place decides what counts as leaving the site.
- DM attachments live in the private `dm-media` bucket and are opened with signed links; storage policies allow only the two chat members. Why: attachments stay as private as the chat.
- Live streams are carried by YouTube Live (free for creators with OBS); `live_streams` stores only the YouTube video id and the pages embed its player and chat. Why: no paid streaming service.
- Badge hiding is stored in `profile_hidden_badges` and applied inside `custom_badges()`/`staff_badges()`. Why: a hidden badge is hidden for every viewer, not just in one browser.
- Collaborations go through `collab_invite`/`collab_respond`/`collab_remove`; `video_collabs()` shows accepted ones publicly. Why: a channel only appears on a video its owner agreed to.

- GIFs are picked from the GifSnap public API in the browser (`GifButton`); `src/lib/gifs/safe.ts` blocks adult searches/titles and `gifPath` only renders `media.gifsnap.com` links. Why: GifSnap has no safe-search switch.
- Groups are created/joined only through `group_create`/`group_join`/`group_join_public`; invite codes live in `group_invites` (no client access). Tables hardened in migration 0045 use column-level grants: a new client-written column needs its own `GRANT INSERT/UPDATE (col)`.
- Group attachments use the private `group-media` bucket (`<group>/<sender>/<time>.<ext>`); the `group_message_media_check` trigger enforces the Community Slop+-only media rule. Why: the browser can't bypass it.
- Online/typing state is polled through `presence_sync` (table `chat_presence`, no client access). Why: people only learn presence for chats they belong to.
- Policies must not sub-select their own table (caused "infinite recursion" on staff applications); use a SECURITY DEFINER helper.
- Home order comes from `home_scores()` + `rankByScore`. Why: one place for the recommendation formula.
