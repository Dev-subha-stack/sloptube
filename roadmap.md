# sloptube roadmap

## Nov 28 feature update (continue one at a time)
- [x] Extend the shared emoji library to community posts and post comments; existing video comments/DM support retained. Signed-in post/comment publishing and reload verified at 591×529; picker now avoids top navigation; test content removed.
- [x] Fix build-blocking syntax error in CommentsSection.tsx.
- [x] Fix community post deletion permissions (only post author and admins can delete/edit posts).
- [x] Dec 5: Slop+ (200 MB uploads, badge, Lounge chat, tenure badges, owner-editable prices, free staff gifts with/without notice), Pro/Max/Verified Creator/OG badges, badge emoji and pictures, group chats + two official groups, DM report with last 10 messages, support tickets, pop-up/scheduled announcements with attachments, staff applications, 3-tier timeouts, private-video review, name and video detail resets, 30-day removed comments with restore, linked accounts, daily cleanup (03:15 UTC), menu links. Admin tabs, tickets, groups, Slop+ page browser-checked; 81 tests pass.
- [ ] Not tried end to end: starting a timeout on a real account, announcement attachment upload, group picture upload, a 200 MB upload.
- [ ] Slop+ card payments and paid gifts on the site — blocked: built-in card checkout is unavailable for sellers in India; Patreon + staff grant is used until the user brings their own payment account.

## Nov 28 selected security fixes
- [x] Restrict post likes and poll vote identities; retain anonymous poll totals.
- [x] Restrict feature flag records; preserve caller-scoped feature evaluation.
- [x] Verify access rules and mark only the three requested findings fixed — signed-in/anonymous browser checks, five database assertions, 20 tests, and rescan passed; five unselected findings untouched.

## Nov 28 recovery
- [x] Fix Home failed-fetch recovery — three bounded GET attempts; signed-in test-account browser checks confirmed automatic recovery and manual retry at 591×473; eight regression tests passed.

Source unpacked (no node_modules) at /tmp/src/sloptube (re-extract from user-uploads://sloptube.zip with python zipfile, skipping node_modules/.next/.git/.env*). Comment-stripped SQL at /tmp/mig/s/.

## Migration (done)
- [x] Database 000-023 on Lovable Cloud, ban hook, image addresses
- [x] Every page + API handler ported, auth flows, image proxy, encoder endpoint, tests

## Round 2 requests (Nov 10)
Hosting: stay on the Lovable database for now (user may move to own Supabase later). GitHub: user connects it in Project settings -> Git (agent cannot).
- [x] Owner/admin: romendraroy4@gmail.com (verified email) gets admin + Owner badge
- [x] Bug: uploads credited to the wrong account / channel separation (check)
- [x] Bug: like count drops when clicking like (stale like state after sign-in reload)
- [x] Bug: comment times off by hours
- [x] Bug: views count once per person per video (keep old counts)
- [x] Bug: user lists / elements missing on published site (feature switches on, broken Google pictures fixed; republish needed)
- [x] Faster video loading (player buffering settings, lazy thumbnails)
- [x] Admin: users overview + role management (admin vs moderator powers)
- [x] Badges: blue admin/owner, green moderator, in comments and channel pages
- [x] Bug reports: report-a-bug page for everyone, status tracking, staff replies, admin bugs tab
- [x] Built-in client-side compressor (always on, strong compression)
- [x] Player: loading spinner until playing, draggable miniplayer (keyboard, quality, theater exist)
- [x] Notifications bell: new comments/replies, jump to the comment
- [x] Studio comments (exists: check reply/hide/delete), analytics charts (exists: check)
- [x] Subscriptions feed newest first (exists: check)
- [x] UI customization (appearance settings), like/subscribe animations
- [x] Username change (exists in settings: check)
- [x] NSFW filter: auto-remove video + permanent ban (built; not tried with real explicit content)
- [x] Star ratings: rate videos, top rated page, my ratings history
- [x] Upload limit 50 MB (after compression; compressor targets it)
- [x] Multiple accounts: add several, switch fast from the avatar menu

- [x] PRIORITY: make video uploading work now (user, Nov 14)

## Blocked on user
- [ ] Optional: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, MEDIA_PUBLIC_URL, SITE_URL, YAPIN_CLIENT_ID, YAPIN_CLIENT_SECRET, ENCODER_SECRET (then verify upload, playback, Yapin', encoder)
- [ ] Data export (per-table CSV/JSON) + users export, avatar/banner files
- [x] Feature switches: all on except maintenance, Yapin and the flag panel
- [ ] GitHub: user connects in Project settings -> Git

## Round 3 (Nov 15)
- [x] FIX: home page must show all videos
- [x] FIX: giving someone moderator fails with an error
- [x] Custom emoji per channel
- [x] Suggestions tab (users suggest features, admins see them)
- [x] Share link for unlisted videos with trusted people
- [x] Add-thumbnail button
- [x] Publish button (videos don't auto-publish)
- [ ] Livestreaming + connect YouTube/other apps (do last) — waiting on the user's choice of live video service

## Thumbnail editor (Nov 16)
- [ ] Add thumbnail on the upload page with preview, size, width, height and position

## Round 4 (Nov 17) — do in this order
### Phase 1
- [x] Admin Announcements section; announcements shown to all users (dismissible banner)
### Phase 2
- [x] Support Us / Patreon card in the 3-line drawer (https://www.patreon.com/cw/sloptube, new tab)
### Phase 3
- [x] Custom badges and roles with colour picker, assign to users, granular permissions
- [x] Admin Videos tab: search by title, permanently delete
- [x] Fix mod panel crashes / permission glitches
- [x] Staff can change users' usernames
- [x] FIX: custom badges must show to every user next to names
## Round 5 (Nov 22) — user: "can't watch videos, home looks bad, no updates section"
- [x] Videos play (checked 6 videos on preview and live site, signed out and signed in)
- [x] New Home: featured video, chips without "What's new", tidy Snips row, latest grid
- [x] Playlists and Watch later saved per account; sample playlist videos removed

- [x] EMERGENCY: Snips don't play, flicker, and Home button stuck on Snips
- [x] FIX: sending a direct message fails ("The message didn't send")

### Phase 4
- [x] YouTube-style home grid; all public videos in feed
- [ ] Username/profile changes show everywhere immediately
- [ ] Mobile fit: no horizontal overflow, responsive spacing
- [ ] Snappy animations (pages, buttons, modals, hover)
- [ ] Subscriptions page lists subscribed channels only
- [ ] Studio shortcut in nav/profile menu; like notifications (videos and comments)
- [ ] Direct messages between all users
- [ ] Clickable links in descriptions
- [ ] Download button on watch page; emoji hover preview
### Phase 5
- [ ] Desktop profile icon opens Sign In then jumps Home
- [ ] Remove browser PiP; miniplayer click returns to watch page
- [ ] Paused videos resuming on their own
- [ ] Snips not loading/playing (fake playlist videos removed Nov 22)
- [ ] Upload progress bar resetting to 0%
- [ ] Performance pass

## Nov 22
- [x] Bring in the main2 branch features (already merged into main on GitHub, PR #6)
- [x] Messages: edit, delete and reactions
- [x] Messages: WhatsApp-style replies (hover Reply, double-click, swipe on phones, jump to original)

## Nov 24
- [x] Home lists every public video, newest upload first, cached 5 min; picture-only grid with placeholders; watch page loads the video

## Nov 25 (user: no more database optimisation now)
- [x] BUG: miniplayer goes full screen when next video plays; opening a Snip with miniplayer jumps back to previous video
- [x] Posts (community posts) + more appearance customisation — signed-in publishing/poll/like/comment/reload/delete and appearance persistence/reset verified
- [ ] Report DM messages (admin sees last 10 messages, can timeout/ban)
- [ ] Timeouts, 3 tiers, custom length
- [ ] Hover previews 1-5 s on thumbnails
- [ ] Custom emojis usable in every channel and DMs
- [ ] Badges: Helper, Pro, Max, Verified tick (skip any that exist)
- [ ] Autoplay; feed refresh every 10 min
- [ ] Slop+ premium (200 MB uploads, badge, group chat, paid gifting, free admin gifts with/without notice, durations, prices, tenure badges) — needs payments choice
- [ ] DM group chats; default groups for everyone and Slop+ with customisation
- [ ] Announcements: overlay type, Casual/Suggestion types, image/video attachments, custom time
- [ ] Tickets (private support chat for staff with power)
- [ ] Applications (on/off, sidebar, questions or Google Form, admin review)
- [ ] Staff with power can see private videos
- [ ] Image/emoji in custom badges
- [ ] Daily delete of seen notifications
- [ ] Same network/device account view for staff
- [ ] OG badge (joined before Nov 16); full username reset; admin panel, bug report, suggest in 3-line menu
- [ ] Staff can reset titles/descriptions
- [ ] Removed comments kept 30 days in a filter with undo


## Dec 6 requested additions
- [x] Group messages: reply/react/edit/delete; post comment replies — signed-in browser checks passed.
- [x] Standard video uploads 100 MB; Slop+ stays 200 MB (user confirmed).
- [x] External-link screen except sloptube and YouTube — browser-checked on the Patreon button.
- [x] Hashtags in text, /hashtag pages, Trending hashtags — browser-checked.
- [x] Live: Go live with OBS through YouTube Live (free), /live list and stream page with chat — start/list/end browser-checked.
- [x] GIF uploads in video comments, post comments and group chats — browser-checked in a post comment; custom emoji hover label fixed.
- [x] DM attachments (pictures, GIFs, videos up to 25 MB) — send/reload/delete browser-checked.
- [x] Hide your own badges in Settings > Appearance — not tried in the browser (test account has no badges).
- [x] Collaborations: invite from Studio video page, accept on /collabs, shown on the watch page — not tried end to end with two real channels; collaborator videos are not listed on the collaborator's channel page yet.
- [x] 19 public videos with no picture got one made from the video.
- [ ] Why those uploads lost their picture is not found yet.
- [ ] Speed: database reads measured at a few ms each; no change made.

## Dec 8-9 requested additions
- [x] GIF picker from Gifsnap (safe GIFs only, no NSFW) — user asked Dec 9, before the rest
- [x] Database: group invite links, browse, group attachments (Community = Slop+ only), pings, online/typing, Slop+ phase badge icons, Home scores (migration 0052)
- [x] Group creation through group_create with real error messages — browser-checked
- [x] Groups: invite link page, Browse groups, listed/invite-only switch — browser-checked
- [x] Media in group chats (Community = Slop+ only) with chat compressor; Gifsnap GIFs in groups — browser-checked
- [x] Pings (@username, @everyone) in groups — shown in the browser; the notification to another account not tried
- [x] DMs: GIF button, attachment compressor, typing and online status — not tried with two accounts in the browser
- [x] Slop+ gift popup — not tried in the browser (needs an admin gift)
- [x] Compressor: up to 4K, 60 fps, higher quality — plan tested; no real 4K file encoded
- [x] Home ordered by recommendation score — browser-checked
- [x] Slop+ phase badge icons (✦ ⭐ 🔥 💎 👑)
- [x] BUG (Dec 12): sending a staff application failed for everyone (database rule looped) — fixed; send works, a second waiting one is refused

## Jan 2, 2027 — active request, staff ecosystem first
- [ ] Staff priority: let staff with a specific group-management permission browse groups, read member lists and add invited members; add the private staff-only group.
- [ ] Staff priority: secure admin email recovery/change action with audit history; make this admin-only.
- [ ] Staff priority: searchable active and removed comments; let authorized staff delete submitted applications.
- [ ] Staff priority: richer moderation log for bug, suggestion, ban, suspension, account and group actions.
- [ ] Staff priority: role presets (Trial Helper, Junior Moderator, Moderator, Senior Moderator, Head Moderator, Staff Lead) and narrower per-role tools/permissions.
- [ ] Staff priority: configurable application positions/needs; applicants apply for available staff roles; reviewers can remove an application.
- [ ] Remaining original request: username name styles; admin dashboard overhaul; live rows and external streaming; DB cleanup + one-click admin cleanup; native live chat; official read-only message and publish changelog; featured-video override; keep-signed-in checkbox; browser screen sharing; staff-only group.
- [ ] Original bug fixes: Snips infinite restart; channel Posts tab route.
- [ ] Jan 2 additions after staff priority: group-member staff tools; Lounge and Staff Lounge logos; Home “New videos” row; owner-uploaded videos featured across app; Slop+ glitch name style; ping sound; post notifications; fix Home Live display; scheduled premieres in Home; 720x720 Snips.
- [ ] Payments: Razorpay for Slop+ (seller is in India; connect Razorpay before any checkout code; follow Razorpay subscription/payment guidance as applicable).
- [ ] Do not forget the newly requested moderation audit trail, staff presets/permissions, configurable job applications and email recovery controls.
