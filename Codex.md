# Codex Work Log

This file records the relevant investigation and code-change history from the Codex chat for this workspace. Keep it as an engineering log, not as user-facing product documentation.

## Mojibake Guard Rule

Thai text in this repository must remain readable Thai. Before and after editing files that contain Thai UI copy, error messages, comments, or documentation:

1. Search for common mojibake markers:

   ```powershell
   rg -n "เธ|เน|โ|๐|ฃ|ฅ|ฒ|ฃ|ยฃ|ยง" app lib models utils README.md Codex.md
   ```

2. If the file already contains mojibake before the task, do not rewrite unrelated Thai text unless the task explicitly asks for text repair.

3. If a patch introduces new mojibake, stop and fix that patch before continuing.

4. Prefer ASCII for new engineering docs unless Thai wording is specifically needed.

5. When touching Thai strings, verify the exact edited lines with:

   ```powershell
   $i=1; Get-Content -LiteralPath "path\to\file" -Encoding UTF8 | ForEach-Object { "{0,4}: {1}" -f $i, $_; $i++ }
   ```

6. Do not use broad formatters or encoding conversion commands on files with Thai text unless the task is specifically an encoding repair.

## 2026-05-22

### Manage Permission Delete Investigation

Symptom:

- Clicking delete on `ManagePermissionPage` called:

  ```text
  DELETE /api/manage-permission/69a90a27666f955967c75be5
  ```

- The API returned `400 Bad Request`.
- The browser displayed `Role id ไม่ถูกต้อง`.

Root cause:

- The client sent the correct role ID from `app/(app-shell)/User/managePermission/page.jsx`.
- `PUT` in `app/api/manage-permission/[id]/route.js` correctly used:

  ```js
  const { id: roleId } = await params;
  ```

- `DELETE` incorrectly used:

  ```js
  const roleId = params?.id;
  ```

- In Next.js 16, dynamic route `params` can be asynchronous, so `params?.id` can resolve as `undefined`. Mongoose ObjectId validation then returned false and produced the 400 response.

Change made:

- Updated `DELETE` in `app/api/manage-permission/[id]/route.js` to await params before reading `id`.

Verification:

- `npm run build` was run after the change and passed.

### Documentation Update

Change made:

- Replaced the starter-style `README.md` with a project-specific map covering structure, relationships, runtime flow, environment variables, operations notes, and change log.
- Added this `Codex.md` file to preserve investigation notes and working rules.

Note:

- On Windows, `Readme.md` and `README.md` refer to the same path in normal case-insensitive filesystem behavior, so the existing `README.md` was updated.

### Platform Conversation Sidebar Realtime And Layout

Symptom:

- On `platforms/[platformId]`, the conversation sidebar appeared to receive several realtime updates, then stopped updating until the page was refreshed.
- Long latest-message text in the sidebar expanded across multiple visual lines instead of being clipped.
- The conversation sidebar did not scroll when many conversations were present.

Likely cause:

- The webhook and API paths emit platform conversation summary updates, but the client had no recovery fetch when the Socket.IO connection reconnected or missed events.
- The sidebar list had `flex: 1` and overflow styles, but the parent sidebar was not a flex column with a bounded scroll area.
- Latest-message text used an incomplete multi-line clipping style instead of a one-line ellipsis.

Changes made:

- Added a reusable `loadConversations()` callback in `app/(app-shell)/platforms/[platformId]/page.jsx`.
- Reused that callback for the initial conversation load.
- Called `loadConversations({ showLoading: false })` after the socket connects and joins the platform room, so reconnects resync the sidebar from `/api/platforms/[platformId]/conversations?status=open`.
- Updated `app/(app-shell)/platforms/[platformId]/platforms.css`:
  - `.conversation-sidebar` is now a flex column with bounded height.
  - `.conversation-list` scrolls vertically while hiding the scrollbar.
  - `.conversation-name` and `.conversation-last-text` truncate to one line with an ellipsis.
  - `.conversation-middle` and unread badges have width constraints so ellipsis can work reliably.

Verification:

- `npm run build` passed after the changes.

### Realtime Message Consistency

Symptom:

- During send/receive testing, realtime text shown in the UI could differ from the actual incoming message until the page was refreshed.
- Refreshing fixed the display because the page then read conversation/message state from MongoDB instead of only using the in-memory Socket.IO payload.

Root cause:

- Webhooks write `Message`, update `Conversation`, then emit Socket.IO payloads.
- The browser sidebar merged `platform:conversation:summary:update` payloads directly into React state.
- If older Socket.IO events arrived after newer ones, the older payload could overwrite `lastMessageText` temporarily.
- `LiveChat` deduplicated by message `_id`, but appended realtime messages without ordering them.

Changes made:

- Updated `app/(app-shell)/platforms/[platformId]/page.jsx`:
  - Added `getTimeMs()` for safe `lastMessageAt` comparison.
  - Added stale-event protection in `upsertConversationItem()`.
  - Added a debounced `loadConversations({ showLoading: false })` after realtime sidebar updates, making MongoDB the recovery source after Socket.IO events.
  - Clears the pending debounce timer when leaving the platform socket.
- Updated `app/components/LiveChat.jsx`:
  - Added realtime message append helper that deduplicates by `_id`.
  - Sorts appended messages by `sentAt`, then `_id`, so delayed realtime payloads do not leave the chat body out of order.

Verification:

- Mojibake marker scan was run before edits. Existing Thai mojibake-like output was not edited.
- `npm run build` passed after the changes.
- Mojibake marker scan was run after edits.

### Live Chat Scroll To Latest

Symptom:

- Opening a conversation attempted to scroll to the latest message, but the viewport could settle around the middle of the chat body.
- Agents also needed a quick way to return to the latest message after scrolling up to inspect older chat history.

Likely cause:

- The chat body used `bottomRef.scrollIntoView()` once after message state changed.
- If message groups, date separators, or layout height changed immediately after that scroll, the one-time scroll could land above the true bottom.

Changes made:

- Updated `app/components/LiveChat.jsx`:
  - Added `scrollToLatest()` using the scroll container's `scrollHeight`.
  - Runs the latest-message scroll across two animation frames so it happens after the DOM has had time to settle.
  - Tracks whether the user is near the bottom.
  - Incoming realtime messages only auto-scroll when the user is already near the bottom.
  - Shows a floating jump-to-latest button when the user scrolls up or when new messages arrive while the user is reading older messages.
- Updated `app/css/components.css`:
  - Added a positioned chat body wrapper.
  - Added floating jump-to-latest button styling.

Verification:

- `npm run build` passed after the changes.
- Mojibake marker scan was run after replacing a non-ASCII arrow with ASCII text inside the button.

### Reply Composer Focus

Symptom:

- After pressing Enter to send a reply, the input could lose focus and the text cursor disappeared.
- This interrupted the expected agent workflow of typing, pressing Enter, and immediately typing the next reply.

Change made:

- Updated `app/components/LiveChat.jsx`:
  - Added an input ref for the reply composer.
  - Added a small delayed focus helper using animation frames so focus returns after React re-renders the sending state.
  - Focuses the composer after `Start Chat` succeeds and after a send attempt finishes.

Verification:

- `npm run build` passed after the change.
- Mojibake marker scan was run after the change.

### Local Realtime Socket Debugging

Symptom:

- Incoming webhook messages reached the application, but both the platform sidebar and active live chat stopped updating in realtime.
- Refreshing could still show saved data, pointing to a realtime delivery issue rather than a database write issue.

Earlier hypothesis:

- Production Kubernetes deployment used two replicas.
- Socket.IO rooms are stored in process memory because no Redis or other shared adapter is configured.
- Webhooks can hit one pod while the user's websocket is connected to another pod, so `global._io.to(room).emit(...)` only reaches sockets connected to the webhook pod.

Correction:

- The user clarified the issue also happens locally through ngrok, so production Kubernetes replicas are not the current test target.
- `k8s/prod/deployment.yaml` was restored and should not be part of this local debugging pass.

Changes made:

- Added temporary Socket.IO debug logging:
  - `lib/socketEmit.js` logs whether `global._io` exists, which room is emitted to, and room size.
  - `utils/socketHandler.js` logs socket authentication, platform/conversation room joins, and disconnects.
  - `app/(app-shell)/platforms/[platformId]/page.jsx` logs platform socket connect, connect errors, disconnects, auth errors, and summary events.
  - `app/components/LiveChat.jsx` logs conversation socket connect, connect errors, disconnects, auth errors, and message events.

Verification:

- `npm run build` passed.
- Mojibake marker scan was run after the change.

### Conversation Socket Cleanup Noise

Symptom:

- Browser console showed `[socket:conversation:disconnect]` with reason `io client disconnect` even though incoming messages and platform events were still received.

Finding:

- The disconnect was initiated by the client cleanup path, not by the network or Socket.IO server.
- `LiveChat` recreates its conversation socket when the socket effect dependencies change.
- `onUnauthorized` was passed from `platforms/[platformId]/page.jsx` as a newly created function on each parent render.
- Sidebar realtime updates can re-render the parent, changing the callback identity and causing `LiveChat` to cleanup the socket effect, call `socket.disconnect()`, and reconnect.

Change made:

- Wrapped `handleUnauthorized` in `useCallback()` in `app/(app-shell)/platforms/[platformId]/page.jsx`.
- Updated dependent callbacks/effects to use the stable callback.

Verification:

- `npm run build` passed.
- Mojibake marker scan was run after the change.

### System Status Dashboard

Request:

- Add a dashboard page to inspect database connectivity plus webhook inbound and outbound status.

Changes made:

- Added `app/api/status/dashboard/route.js`.
  - Authenticates the current user.
  - Checks MongoDB connectivity and returns masked Mongo diagnostics.
  - Reports Socket.IO server availability from `global._io`.
  - Lists active platform/channel configuration available to the user.
  - Checks inbound readiness from required webhook credentials and the latest accepted inbound message.
  - Checks outbound readiness without sending customer messages:
    - LINE: validates `channel_access_token` with `GET https://api.line.me/v2/bot/info`.
    - Facebook: validates `page_access_token` with `GET https://graph.facebook.com/v25.0/me`.
  - Does not return raw secrets or access tokens.
- Added `app/(app-shell)/dashboard/page.jsx`.
  - Shows summary cards for database, channels, inbound, and outbound.
  - Shows Database and Application status blocks.
  - Shows per-channel inbound webhook URL, required headers, last inbound message time, outbound provider status, latency, and last outbound message time.
  - Includes a refresh button and webhook URL copy button.
- Added `app/(app-shell)/dashboard/status_dashboard.css`.
- Updated `app/components/leftMenu.jsx` so the Dashboard item navigates to `/dashboard`.
- Updated the dashboard scroll behavior so `/dashboard` can scroll inside the existing app shell, whose main content normally hides overflow for chat-style pages.
- Added message monitoring:
  - Total inbound/outbound message counts for the last 1 hour and 24 hours.
  - Per-channel inbound/outbound counts for the last 1 hour and 24 hours.
  - Per-channel latest message direction and timestamp.

Notes:

- Inbound status is based on config plus the latest stored inbound message, not by replaying a fake provider webhook into the route.
- Outbound status validates provider tokens and provider API reachability, but intentionally does not call send-message endpoints.
- Message monitor counts come from stored `Message` documents, so they represent messages accepted by the application/database rather than provider delivery receipts.

Verification:

- `npm run build` passed after the changes.
- Mojibake marker scan was run against the files changed for this task and found no new matches.

### Database Data Dashboard

Request:

- Add a Database button on the System Status page.
- Add a `/dashboard/data` page that can filter by platform, channel, and user.
- Show data in a scrollable table.
- Count matching data and load records from the latest 3 days first.
- When the user wants to see older data, load the previous 3-day window and continue backward.

Changes made:

- Added `app/api/status/data/route.js`.
  - Authenticates the current user.
  - Restricts data by the user's allowed platforms and channel types.
  - Returns platform/channel/user dropdown options.
  - Supports filters for `platformId`, `channelId`, `userId`, and `direction`.
  - Returns `Message` rows for a 3-day window.
  - Returns `totalMatching`, `windowCount`, `hasOlder`, and `nextCursorEnd`.
- Added `app/(app-shell)/dashboard/data/page.jsx`.
  - Adds platform, channel, user, and direction filters.
  - Shows total matching count, loaded row count, current window count, and loaded range.
  - Renders a scrollable message table.
  - Adds a "Load previous 3 days" action that appends older rows.
- Added `app/(app-shell)/dashboard/data/status_data.css`.
- Updated `app/(app-shell)/dashboard/page.jsx` with a Database button linking to `/dashboard/data`.
- Updated `app/api/status/dashboard/route.js` to respect the user channel-type access model (`line` / `facebook`) when listing status channels.

Notes:

- The table is based on `Message` documents, so it reflects data already accepted and stored by the application.
- The user filter applies to `senderUser`, so it is mainly useful for outbound agent messages.

Verification:

- `npm run build` passed after the changes.
- Mojibake marker scan was run against the files changed for this task and found no new matches.

### Database Data Realtime Monitor

Request:

- Make `/dashboard/data` update when new messages arrive.
- Avoid a heavy monitoring approach if realtime refresh is expensive.
- Increase the Database Data page font size to base 24px and heading 28px.

Changes made:

- Updated `app/(app-shell)/dashboard/data/page.jsx`.
  - Connects to Socket.IO and joins the platform rooms available to the current user.
  - Listens for `platform:conversation:summary:update`.
  - Debounces refreshes by 1 second so bursts of messages do not trigger one API call per event.
  - Refreshes only the latest 3-day window using the currently applied filters.
  - Merges refreshed latest rows into the existing table so older 3-day windows already loaded by the user are preserved.
- Updated `app/(app-shell)/dashboard/data/status_data.css`.
  - Set the Database Data page base font to 24px.
  - Set page/head section headings to 28px.
  - Enlarged filters, buttons, table text, and direction badges for readability.

Notes:

- This is lighter than constant polling because it only refreshes when Socket.IO reports a platform conversation update.
- In multi-pod production, Socket.IO still needs a shared adapter such as Redis for guaranteed cross-pod event delivery.

Verification:

- `npm run build` passed after the changes.
- Mojibake marker scan was run against the files changed for this task and found no new matches.

### Live Chat Realtime Fallback Sync

Symptom:

- Platform left conversation list and the active `LiveChat` sometimes did not update in realtime.
- Refreshing the page or reopening a conversation loaded the correct messages from MongoDB.

Likely cause:

- Socket.IO events can be missed when the browser socket and webhook/API emitter are not on the same server process.
- This is especially likely in multi-replica production when Socket.IO uses in-memory rooms and no shared adapter such as Redis.
- A missed socket event leaves React state stale even though MongoDB already has the correct message.

Changes made:

- Updated `app/(app-shell)/platforms/[platformId]/page.jsx`.
  - Added a light fallback conversation-list sync every 10 seconds while the tab is visible.
  - The existing socket path still updates immediately when events arrive.
- Updated `app/components/LiveChat.jsx`.
  - Added a light fallback latest-message sync every 5 seconds while a conversation is open and the tab is visible.
  - Fallback sync fetches the latest page of messages and merges unseen messages into the current chat state.
  - It also patches the active conversation summary from the message API response.

Notes:

- This is a UI safety net, not the final infrastructure fix.
- The long-term production fix is still a shared Socket.IO adapter, usually Redis, or another event bus so all pods can emit to all connected clients.

Verification:

- `npm run build` passed after the changes.
- Mojibake marker scan was run against the files changed for this task and found no new matches.

## 2026-05-05

### LINE Webhook GET And POST Handling

Context:

- LINE Developer Console SSL/TLS testing and endpoint probing created confusion between TLS failures, route discovery, and HTTP method handling.
- Opening the webhook URL in a browser sends `GET`, while LINE webhook delivery uses `POST`.

Investigation notes:

- A `GET` request to `app.advice.th/.../callback/...` returned a Python/FastAPI-style JSON 405:

  ```json
  {"detail":"Method Not Allowed"}
  ```

- A `GET` request to the local Next.js webhook route returned a Next.js-generated 405 when no `GET` handler existed.
- A manual `POST` request without `x-line-signature` reached the route and returned `Missing signature`, proving the route existed.

Changes made:

- First, a separate `GET` health-check handler was added to `app/api/webhook/line/[channelId]/route.js`.
- Then it was changed to share the original webhook handler between `GET` and `POST`:

  ```js
  export const GET = handleLineWebhook;
  export const POST = handleLineWebhook;
  ```

Operational note:

- Because `GET` now shares the webhook handler, a browser `GET` can hit the same signature/body validation path as `POST`.

Verification:

- `npm run build` passed after the route changes.

## 2026-05-02

### MongoDB Diagnostics Investigation

Question:

- Why did `/api/debug/mongodb-status` show `hasMONGODB_URL: false` while also showing a valid `maskedUri`?

Findings:

- `lib/mongodb.js` uses `process.env.MONGODB_URI` for the actual connection.
- `MONGODB_URL` is only reported in diagnostics and is not used for connecting.
- Therefore `hasMONGODB_URL: false` is not the connection failure.
- The observed error was a network timeout to MongoDB:

  ```text
  Socket 'connect' timed out after 30000ms
  ```

Likely causes:

- Firewall or security group blocking MongoDB port 27017.
- MongoDB bind IP or allowlist blocking the application source.
- Pod/container egress path cannot reach the database IP.

Related files:

- `lib/mongodb.js`
- `app/api/debug/mongodb-status/route.js`
- `Dockerfile`
- `k8s/*/deployment.yaml`

### Socket.IO Production 400 Investigation

Symptom:

- Browser showed repeated Socket.IO 400 errors with:

  ```json
  {"code":1,"message":"Session ID unknown"}
  ```

Findings:

- Production Kubernetes deployment used multiple replicas.
- Socket.IO used default transports, so HTTP long-polling was active.
- Without sticky sessions, polling requests for the same `sid` can hit different pods.
- The second pod does not know the first pod's in-memory Socket.IO session, producing `Session ID unknown`.

Options discussed:

- Use sticky sessions at ELB/Ingress.
- Reduce to one replica.
- Force websocket-only transport if the proxy fully supports websocket upgrades.
- Add a shared Socket.IO adapter such as Redis for robust multi-pod broadcast behavior.

Related files:

- `server.js`
- `app/(app-shell)/platforms/[platformId]/page.jsx`
- `app/components/LiveChat.jsx`
- `k8s/prod/deployment.yaml`
- `k8s-ingress/prod/ingress.yaml`

### Profile Image Failure Investigation

Symptom:

- External profile image URLs sometimes failed with browser errors such as:

  ```text
  net::ERR_HTTP2_PING_FAILED
  ```

Findings:

- Facebook profile image URLs were stored directly from provider responses.
- LINE picture URLs can also change over time.
- Storing provider URLs is useful but should not be treated as permanent.

Changes made:

- Added 24-hour profile refresh TTL for LINE customers in `app/api/webhook/line/[channelId]/route.js`.
- Added 24-hour profile refresh TTL for Facebook customers in `app/api/webhook/facebook/[channelId]/route.js`.
- Added avatar `onError` fallback to `/image/no_image.jpg` in:

  ```text
  app/(app-shell)/platforms/[platformId]/page.jsx
  app/components/LiveChat.jsx
  app/components/ConversationInfo.jsx
  ```

Future option:

- Add a server-side avatar proxy/cache route and store a local cached image URL on `Customer`.

Verification:

- `npm run build` passed after the changes.

### LINE Webhook SSL/TLS Investigation

Symptom:

- LINE Developer Console reported:

  ```text
  An SSL connection error occurred.
  ```

Findings:

- This error happens before a request reaches the Next.js route.
- The deployed hostname responded through Cloudflare.
- Therefore the primary checks are DNS, Cloudflare SSL/TLS settings, certificate chain, WAF/bot rules, Huawei ELB TLS policy, and supported cipher suites.

LINE TLS notes:

- TLS 1.2 is acceptable; TLS 1.3 is not strictly required.
- The important part is offering ciphers compatible with LINE, especially ECDHE + GCM or ChaCha20 suites.

Recommended cipher set discussed:

```text
TLS_AES_256_GCM_SHA384
TLS_CHACHA20_POLY1305_SHA256
TLS_AES_128_GCM_SHA256
ECDHE-ECDSA-AES128-GCM-SHA256
ECDHE-RSA-AES128-GCM-SHA256
ECDHE-ECDSA-AES256-GCM-SHA384
ECDHE-RSA-AES256-GCM-SHA384
ECDHE-ECDSA-CHACHA20-POLY1305
ECDHE-RSA-CHACHA20-POLY1305
```

Fallback deployment idea:

- If cipher policy cannot be changed on the existing domain, create a dedicated webhook subdomain with a TLS policy that satisfies LINE and route it to the same application.

### Realtime Debug Dashboard

Request:

- Add a monitor page to see socket emits and related realtime events.
- Add a Debug button from the status dashboard.
- Match dashboard/debug font sizing with the database dashboard.

Changes made:

- Added bounded in-memory realtime debug logs in `lib/socketEmit.js`.
- Added `utils/realtimeDebugLog.js` so the CommonJS socket handler can append logs too.
- Updated `utils/socketHandler.js` to log socket auth, auth errors, room joins, room leaves, debug-room joins, and disconnects.
- Added `app/api/status/debug/route.js` for authenticated log reads and log clearing.
- Added `app/(app-shell)/dashboard/debug/page.jsx` and `status_debug.css`.
- Added a Debug button to `app/(app-shell)/dashboard/page.jsx`.
- Updated `app/(app-shell)/dashboard/status_dashboard.css` to use 24px base text and 28px headings.
- Added a 2-second silent sync fallback on `/dashboard/debug` so new logs appear even if the live socket event is missed.

Operational notes:

- Debug logs intentionally store metadata only: event name, room name, room size, socket ID, user ID, source/type/level, and payload key names.
- Full message payloads are not stored in the debug log.
- Logs are process-local memory. With multiple production replicas, this dashboard sees only the pod that serves the debug API/socket unless a shared log sink or Socket.IO adapter is added.

### Rapid Message Ordering Fix

Symptom:

- When customer messages arrived very quickly, the conversation sidebar could temporarily show messages out of order.
- Live chat could miss an intermediate realtime message until the fallback resync corrected the list.

Changes made:

- Updated `app/components/LiveChat.jsx` to sort realtime messages by `sentAt`, then `createdAt`, then `_id`.
- Added an immediate latest-message sync after joining a conversation socket room to catch events missed during room join timing.
- Updated `app/api/conversations/[id]/messages/route.js` pagination and query sorting to use `sentAt`, `createdAt`, and `_id` consistently.
- Updated inbound LINE and Facebook webhooks so conversation summary is based on the latest message currently in MongoDB after insert, preventing an older webhook request from overwriting a newer summary during concurrent processing.
- Added `updatedAt` to conversation summary payloads and platform conversation list rows so the sidebar has a stable tie-breaker when `lastMessageAt` values match.

Verification:

- `npm run build` passed.
- Mojibake scan was run against the touched files.
