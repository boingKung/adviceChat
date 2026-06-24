# AdviceChat

AdviceChat is a Next.js chat-management application for handling LINE and Facebook/Messenger conversations. It uses a custom Node server for Socket.IO realtime events, MongoDB through Mongoose for persistence, and Kubernetes/Huawei Cloud manifests for deployment.

## What To Keep In This README

Keep this file focused on information a new maintainer needs to work safely:

- What each top-level file or directory does
- How runtime pieces relate to each other
- Environment variables and deployment assumptions
- Important operational risks and known debugging paths
- A short change log for behavior, performance, deployment, and architecture updates

Implementation history and Codex-specific investigation notes belong in `Codex.md`.

## Project Structure

### Quick Codebase Orientation

This project uses the Next.js App Router. Parentheses in route folders are
Next.js route groups: they organize layouts without adding that folder name to
the URL.

- `app/(app-shell)/`
  Main authenticated product shell. Pages here render with the full workspace
  chrome: `TopBar`, `LeftMenu`, and the app-shell content area. Use this group
  for pages that belong inside the main back-office/chat workspace, such as
  `/platforms/[platformId]`, `/dashboard`, `/Profile`, and `/User/*`.

- `app/(topbar)/`
  Authenticated pages that need only the top bar, without the left menu. The
  current main page here is `/selectPlatforms`, where a user chooses which
  platform/channel workspace to enter. Use this group for authenticated
  transitional pages that should not show the full left navigation.

- `app/login/` and `app/first-login/`
  Public or pre-authentication screens. These pages do not use the authenticated
  app shell layouts.

- `app/api/`
  Server-side API routes. These are grouped by domain: auth, platforms,
  conversations, webhooks, users, status, uploads, and admin actions.

- `app/components/`
  Shared client UI components. The most important chat components are
  `LiveChat.jsx`, `ConversationInfo.jsx`, `topBar.jsx`, and `leftMenu.jsx`.

- `app/context/`
  React context shared by app-shell pages. `AppShellContext` currently carries
  the active channel/platform display name into the top bar.

- `app/css/`
  Shared application CSS. Feature-specific CSS can also live next to pages, for
  example `app/(app-shell)/platforms/[platformId]/platforms.css`.

- `lib/`
  Server-side helper modules: MongoDB connection, auth/session validation,
  chat-session lock logic, conversation access checks, Socket.IO emit helpers,
  provider helpers, upload helpers, and customer avatar caching.

- `models/`
  Mongoose schemas. These define the persisted MongoDB shape used by API routes
  and webhooks.

- `utils/`
  Runtime utilities outside the Next.js app tree. `utils/socketHandler.js`
  wires Socket.IO authentication and room joining for the custom server.

### Main Screen Structure

The main chat screen is `app/(app-shell)/platforms/[platformId]/page.jsx`.
It owns the conversation sidebar and passes the selected conversation into:

- `app/components/LiveChat.jsx`
  Center panel. Loads messages, listens to conversation Socket.IO events, sends
  replies, starts/dones chat sessions, toggles follow state, and renders message
  rows.

- `app/components/ConversationInfo.jsx`
  Right panel. Loads and displays customer/conversation metadata.

The page also joins the platform Socket.IO room and listens for
`platform:conversation:summary:update` so the sidebar can update in realtime.
It periodically resyncs from `/api/platforms/[platformId]/conversations` as a
recovery path when socket events are missed or arrive out of order.

### Layout Responsibilities

`app/(app-shell)/layout.js`:

- Fetches `/api/auth/me` to verify the logged-in user.
- Redirects to login when the JWT/session is missing, invalid, or replaced.
- Opens a user-level Socket.IO connection so duplicate-login replacement can be
  detected immediately.
- Wraps children with `AppShellProvider`.
- Renders `TopBar`, `LeftMenu`, and `<main className="app-shell-main">`.

`app/(topbar)/layout.js`:

- Performs the same authenticated-user and duplicate-login checks.
- Opens the same user-level Socket.IO connection for session replacement.
- Renders only `TopBar` plus `<main className="topbar-shell-main">`.
- Does not render `LeftMenu` or `AppShellProvider`.

Use `(app-shell)` when the page should feel like part of the main product
workspace. Use `(topbar)` when the user is authenticated but should not see the
left navigation.

### Common Change Locations

- Login/session behavior:
  `app/api/auth/*`, `lib/authSession.js`, `app/utils/sessionRedirect.js`,
  `models/User.js`, `utils/socketHandler.js`, and authenticated layouts.

- Conversation sidebar data and UI:
  `app/(app-shell)/platforms/[platformId]/page.jsx`,
  `app/(app-shell)/platforms/[platformId]/platforms.css`, and
  `app/api/platforms/[platformId]/conversations/route.js`.

- Live chat messages and buttons:
  `app/components/LiveChat.jsx`,
  `app/api/conversations/[id]/*`, `models/Conversation.js`, and
  `models/Message.js`.

- Customer info panel:
  `app/components/ConversationInfo.jsx`,
  `app/api/conversations/[id]/info/route.js`, and customer-related models.

- Provider inbound messages:
  `app/api/webhook/line/[channelId]/route.js`,
  `app/api/webhook/facebook/[channelId]/route.js`, `models/Customer.js`,
  `models/Conversation.js`, and `models/Message.js`.

- Realtime/socket behavior:
  `server.js`, `utils/socketHandler.js`, `lib/socketEmit.js`, and client socket
  listeners in `platforms/[platformId]/page.jsx` and `LiveChat.jsx`.

- Profile image and customer avatar uploads:
  `app/api/upload/profile-image/route.js`, `lib/adviceUpload.js`, and
  `lib/customerAvatarCache.js`.

### Application Runtime

- `server.js`
  Starts the Next.js app through a custom HTTP server and attaches Socket.IO. It sets `global._io` so API routes can emit realtime events through helpers such as `lib/socketEmit.js`.

- `app/`
  Contains the Next.js App Router pages, layouts, shared CSS, client components, and API routes.

- `app/page.js`
  Root route. In this project the authenticated application flow usually redirects users into login, platform selection, or app-shell pages.

- `app/(app-shell)/`
  Authenticated workspace pages. These include chat screens, profile management, and user administration.

- `app/(app-shell)/dashboard/page.jsx`
  Operational status dashboard. It reads `/api/status/dashboard` and displays MongoDB, Socket.IO, inbound webhook, outbound provider-token, and per-channel health.

- `app/(app-shell)/dashboard/data/page.jsx`
  Database message browser for status monitoring. It filters by platform, channel, user, and direction, then loads message records in 3-day windows with a table view.

- `app/(app-shell)/dashboard/debug/page.jsx`
  Realtime debug dashboard. It reads `/api/status/debug`, joins the `debug:realtime` Socket.IO room, and shows socket auth, room join/leave, disconnect, and emit metadata as live operational logs.

- `app/(app-shell)/platforms/[platformId]/page.jsx`
  Main live-chat workspace for a selected platform. It loads conversations, connects to Socket.IO for platform-level updates, refreshes the conversation sidebar after socket reconnects, and renders `LiveChat` plus `ConversationInfo`.

- `app/components/LiveChat.jsx`
  Conversation message panel. It loads messages, joins a Socket.IO conversation room, sends replies through API routes, and renders customer avatars with image fallback.

- `app/components/ConversationInfo.jsx`
  Right-side customer/conversation information panel. It reads conversation details from `/api/conversations/[id]/info` and shows profile, tags, labels, and notes.

- `app/components/topBar.jsx`
  Top navigation, user profile menu, online status controls, and online user summary polling.

### API Routes

- `app/api/auth/*`
  Login, logout, invite completion, current-user lookup, and presence ping. Login issues a single active session ID per user; newer logins replace older browser/device sessions.

- `app/api/platforms/*`
  Platform and conversation list endpoints available to authenticated users.

- `app/api/conversations/*`
  Conversation detail, message loading, start/done/extend chat session actions, contact edits, and reply sending.

- `app/api/webhook/line/[channelId]/route.js`
  LINE webhook receiver. It validates `x-line-signature`, syncs LINE customer profile data with a 24-hour TTL, creates or updates conversations, stores inbound messages, and emits Socket.IO updates.

- `app/api/webhook/facebook/[channelId]/route.js`
  Facebook/Messenger webhook receiver. It verifies Facebook signatures when an app secret is configured, syncs customer profile data with a 24-hour TTL, writes inbound messages, and emits Socket.IO updates.

- `app/api/manage-permission/*`
  Role and permission management. The collection is backed by `models/Role.js` and `models/Permission.js`. The `[id]` route handles role update and delete.

- `app/api/manage-users/*`
  User listing, edit, delete, invite, and role-permission summary endpoints.

- `app/api/admin/*`
  Administrative platform/channel creation and permission seeding.

- `app/api/status/dashboard/route.js`
  Authenticated status endpoint used by `/dashboard`. It checks MongoDB connectivity, Socket.IO server availability, active platforms/channels, webhook configuration, latest inbound/outbound messages, inbound/outbound message counts, LINE bot token validity, and Facebook page token validity. It masks secrets and does not send customer messages.

- `app/api/status/data/route.js`
  Authenticated message-data endpoint used by `/dashboard/data`. It returns filter options plus message rows for the latest 3-day window, then supports loading older 3-day windows with `cursorEnd`.

- `app/api/status/debug/route.js`
  Authenticated realtime debug endpoint used by `/dashboard/debug`. It returns in-memory socket debug logs, current Socket.IO client count, and active room summaries. `DELETE` clears the in-memory debug log buffer.

- `app/api/debug/*`
  Debug endpoints, including MongoDB status diagnostics. These should be treated carefully in production because they expose operational state.

### Data Models

- `models/User.js`
  Application users, role assignment, platform/channel access, profile image, active status, presence fields, and the current single-login session fields.

- `models/Role.js`
  Role documents containing a name and an array of permission codes.

- `models/Permission.js`
  Permission catalog used to validate role permission codes and show labels.

- `models/Platform.js`
  Business or channel grouping entity. Users gain access through platform IDs.

- `models/Channel.js`
  LINE or Facebook channel credentials and configuration. Webhook routes look up channels by the dynamic `channelId`.

- `models/Customer.js`
  External customer identity per platform/channel/user ID. Stores `displayName`, provider `pictureUrl`, cached customer avatar storage URL, `statusMessage`, `lastProfileSyncAt`, and agent-entered contact details.

- `models/Conversation.js`
  Chat thread state. It denormalizes customer name/avatar for fast list rendering, stores chat session lock fields, unread counts, status, and message summary fields.

- `models/Message.js`
  Inbound and outbound chat messages, chat timeline system events, provider IDs, text/media metadata, direction, sender type, timestamps, and raw provider event data.

### Libraries And Utilities

- `lib/mongodb.js`
  Mongoose connection singleton and MongoDB diagnostics. Runtime connection uses `MONGODB_URI`.

- `lib/socketEmit.js`
  Helper layer for emitting Socket.IO events from API routes through `global._io`. It also records realtime emit metadata for `/dashboard/debug` without storing full message payloads.

- `lib/facebook.js`
  Facebook Graph API helpers.

- `lib/presence.js`
  Presence timeout logic used by online/offline behavior.

- `lib/mail/*`
  Invite email sender and templates.

- `utils/socketHandler.js`
  Socket.IO connection authentication, platform room joins, conversation room joins, debug room joins, and disconnect handling.

- `utils/realtimeDebugLog.js`
  CommonJS helper used by Socket.IO runtime code to append bounded in-memory realtime debug logs and broadcast them to the `debug:realtime` room.

### Deployment And Local Development

- `package.json`
  Scripts and dependencies. `npm run dev` and `npm start` both run the custom `server.js`; `npm run build` runs the Next.js production build.

- `Dockerfile`
  Multi-stage Node 20 Alpine image. Build-time args are accepted in the builder stage; runtime environment must still be provided by the deployment platform.

- `compose.yaml`
  Production-style Docker Compose service using `.env.production`.

- `docker-compose.dev.yml`
  Development container setup with source volume mounts and polling enabled.

- `k8s/`
  Kubernetes deployments and services for dev, UAT, and prod.

- `k8s-ingress/`
  Huawei CCE ingress manifests, TLS annotations, domains, and service routing.

- `.cloudbuild/build.yml`
  Huawei Cloud build-and-push pipeline.

- `.env`
  Local environment values. Do not commit production secrets.

## Runtime Relationships

- Browser pages call API routes under `app/api/*`.
- Authenticated pages and Socket.IO connections validate the JWT `sid` against `Users.activeSessionId`; a newer login replaces the older session.
- API routes use `lib/mongodb.js` to connect to MongoDB and Mongoose models under `models/*`.
- Webhook routes receive provider events, upsert `Customer`, update `Conversation`, create `Message`, then emit Socket.IO events.
- `server.js` owns the Socket.IO server and stores it as `global._io`.
- Client pages use `socket.io-client` to join platform or conversation rooms and receive realtime updates.
- Authenticated layouts keep a user-level Socket.IO connection open so a replaced session can be notified and redirected back to `/login?reason=session_replaced`.
- `/dashboard/debug` joins `debug:realtime` and receives operational socket log entries emitted by `lib/socketEmit.js` and `utils/socketHandler.js`.
- Role management UI calls `/api/manage-permission`; user management depends on role IDs from `Role`.
- Conversation list views use denormalized `Conversation.customerName` and `Conversation.customerAvatar`, while detail views can also read `Customer`.

## Important Environment Variables

- `MONGODB_URI`
  MongoDB connection string used by `lib/mongodb.js`.

- `JWT_SECRET`
  Token signing and verification secret used by auth routes and Socket.IO authentication.

- `NEXT_PUBLIC_APP_URL`
  Public app base URL used in invite and webhook URL generation.

- `INVITE_TOKEN_EXPIRES_HOURS`
  Invite token lifetime.

- `MAIL_API_URL`, `MAIL_API_MODULE`
  External mail service configuration.

- `REALTIME_DEBUG_LOG`
  Set to `0` to disable the in-memory realtime debug log buffer and `/dashboard/debug` live log stream. It is enabled by default.

## Development

Install dependencies:

```bash
npm install
```

Run the app locally:

```bash
npm run dev
```

Build before shipping changes:

```bash
npm run build
```

Open the local app:

```text
http://localhost:3000
```

## Operational Notes

- Socket.IO with multiple Kubernetes replicas needs sticky sessions, websocket-only transport, or a shared adapter such as Redis depending on the deployment goal.
- LINE webhook SSL/TLS failures happen before the request reaches `app/api/webhook/line/[channelId]/route.js`; investigate DNS, Cloudflare, certificate chain, TLS policy, and ciphers first.
- Facebook and LINE profile images are external URLs. UI image tags should keep a fallback because provider URLs can expire or fail.
- Debug routes should not be exposed broadly in production.
- Realtime debug logs are in-memory per Node process. In a multi-replica deployment, `/dashboard/debug` only shows logs for the pod handling that request/socket unless a shared adapter or log sink is added.

## Change Log

### 2026-06-16

#### Single Active Login Session

- Added current-session fields to `User` so one account can have only one active login session.
- Login now creates a new session ID, stores it on the user, embeds it in the JWT, and emits a `session:replaced` event to older sockets for that user.
- Authenticated API helpers and key workspace/admin/status routes now reject stale JWT sessions with `reason: "session_replaced"`.
- Socket.IO authentication now checks the token session ID against MongoDB and joins a user-level room for replacement notifications.
- Authenticated layouts listen for `session:replaced`, show the duplicate-login message once, and redirect to the login page.

#### Live Chat Agent Timeline

- Agent messages now render with the replying agent's name and profile image from `Message.senderUser`.
- Start Chat and Done Chat actions now create system timeline messages with `eventType` values for display in the chat body.
- Live chat renders those system events as centered timeline log entries.

#### Customer Avatar Cache

- Added a shared Advice upload helper used by profile uploads and customer avatar caching.
- LINE and Facebook webhook profile sync now cache customer avatars under `path: customer_profile` and `module: chat_advice/customer_profile`.
- Conversations prefer the cached avatar URL so the UI is less dependent on expiring provider image URLs.

### 2026-05-22

#### Realtime Debug Dashboard

- Added `/dashboard/debug` to monitor socket auth, room joins, room leaves, disconnects, and server emits in realtime.
- Added `/api/status/debug` for authenticated debug log reads and clearing the in-memory debug buffer.
- Added `debug:realtime` Socket.IO room and bounded in-memory debug logs.
- Added a Debug button to `/dashboard`.
- Updated dashboard/debug font sizing to use 24px base text and 28px headings.

#### Manage Permission Delete Fix

- Fixed `DELETE /api/manage-permission/[id]` by awaiting dynamic route params before reading `id`.
- The client was sending the correct role ID, but the API validated `undefined` because `params` can be asynchronous in Next.js 16.

#### Documentation

- Rewrote `README.md` as the main project map.
- Added `Codex.md` for investigation history, change logs, and mojibake checking rules.

#### Platform Conversation Sidebar

- Updated `app/(app-shell)/platforms/[platformId]/page.jsx` so the conversation list reloads after Socket.IO connects or reconnects to the platform room. This gives the sidebar a recovery path if realtime events are missed while the socket is reconnecting.
- Updated `app/(app-shell)/platforms/[platformId]/platforms.css` so the conversation sidebar scrolls with a hidden scrollbar and long names/messages truncate to one line with an ellipsis.
- Added stale-event protection and a debounced DB resync for realtime conversation summary updates, so older Socket.IO payloads cannot overwrite newer sidebar text.
- Updated `app/components/LiveChat.jsx` so realtime appended messages are deduplicated and sorted by `sentAt` plus `_id`.
- Improved live chat scroll behavior by scrolling to the latest message after layout settles and adding a floating jump-to-latest button when the agent scrolls up.
- Kept the reply composer focused after starting a chat and after sending a message, so agents can type and press Enter repeatedly without re-clicking the input.

### 2026-05-05

#### LINE Webhook Method Handling

- Refactored the LINE webhook route so `GET` and `POST` can share the same handler when required for endpoint testing.

### 2026-05-02

#### Profile Sync And Avatar Fallback

- Added 24-hour profile refresh TTL for LINE and Facebook customers.
- Added image fallback handling for conversation list avatars, live chat avatars, and conversation info avatars.

#### Presence Ping Optimization

- Reduced unnecessary MongoDB writes from repeated heartbeat requests.
- Kept online user summary refresh frequent enough for the current expected usage level.
