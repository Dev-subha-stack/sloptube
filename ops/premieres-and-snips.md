# SlopTube feature setup

The frontend is ready for the contracts below. The new database functions are not included in this change. Until they exist, premiere scheduling and Razorpay checkout show an unavailable message. Existing Patreon instructions remain available as a fallback.

## Square Snips

Update the database's Snip classification and upload processing to accept square videos, including 720 × 720, as well as vertical videos. Keep the existing duration limit and uploader opt-out. Ensure the Snip listing returns the dimensions so the player can fit square clips without cropping.

## Premieres

The Studio editor schedules ready, public, non-Snip videos. The home page reads upcoming and live premieres once per minute. Implement the following RPC contracts to enable the interface.

| RPC | Arguments | Result |
| --- | --- | --- |
| `get_video_premiere` | `p_video_id` | One premiere object, a one-row array, or null when none exists |
| `schedule_video_premiere` | `p_video_id`, `p_scheduled_at` | Successful response after creating or updating a future schedule |
| `cancel_video_premiere` | `p_video_id` | Successful response after cancelling a scheduled premiere |
| `list_upcoming_premieres` | None | Array of scheduled or live premiere objects, ordered by start time |

Each premiere object contains `video_id`, `title`, `thumbnail` (a displayable URL or null), `channel_name`, `scheduled_at` (ISO timestamp), and `status` (`scheduled`, `live`, `ended`, or `cancelled`). Return an error when a change cannot be made. The frontend treats missing functions as unavailable.

The backend also needs to advance the premiere at its scheduled time and make playback available through the existing watch page. The frontend provides a waiting room and starts playback at the elapsed time when the backend reports `live`. Continuous synchronization and shared premiere chat are not implemented. The backend needs to define when the premiere ends and when the recording becomes available normally.

## Razorpay

`list_slop_plus_checkout_plans` returns an array of objects containing `tier`, `label`, `amount_minor` and `currency`. Use the currency's minor units and a three-letter currency code. This price list is separate from the existing dollar-denominated Patreon plans.

`create_slop_plus_checkout` accepts `p_tier` and returns an object with `checkout_url`, a hosted Razorpay URL on `razorpay.com` or `rzp.io`. The frontend redirects the signed-in customer to that URL. The payment service must record completed payments and update Slop+ membership before the existing membership display reflects the purchase. No payment is considered complete merely because the browser opened checkout.

## Featured video

The home feed prefers the newest eligible owner upload. An optional `get_home_featured_video` RPC can return `{ "video_id": "..." }` or null to expose the existing manual pin to the home feed. A valid pin takes precedence over automatic selection. Only a video in the public home feed can be selected.

## Staff and moderation

The handbook and hiring templates cover Trial Helper, Junior Moderator, Moderator, Senior Moderator, Head Moderator and Staff Lead. The existing application configuration publishes one opening at a time. Supporting multiple simultaneous openings requires storing each opening and its questions separately and associating submitted applications with the selected opening.

Comment and case searches currently filter the records loaded by the admin screens. Searching all historical comments and moderation events requires paginated database search and retention of removed content. To show replies to suggestions and bug reports alongside bans, suspensions and other decisions, record the actor, target, action, timestamp and relevant context for each event in the moderation history.
