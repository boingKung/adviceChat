# AdviceChat - เอกสารโครงสร้างระบบภาษาไทย

เอกสารนี้ทำไว้สำหรับส่งมอบงานให้คนที่มาดูแลต่อ โดยอธิบายว่าโค้ดส่วนไหนอยู่ที่ไหน หน้าไหน render จากไฟล์ไหน ใช้ component อะไร ใช้ API เส้นไหน และ API แต่ละเส้นไปอ่าน/เขียน model หรือยิงออกไปหา service ภายนอกอะไรบ้าง

เอกสารประวัติการแก้ปัญหาและกฎการทำงานกับ Codex อยู่ที่ `Codex.md`

## ภาพรวมระบบ

AdviceChat เป็นระบบจัดการแชทสำหรับ LINE และ Facebook/Messenger

โครงหลัก:

- Frontend และ API ใช้ Next.js App Router อยู่ใน `app/`
- Realtime ใช้ Socket.IO ผ่าน custom server ที่ `server.js`
- Database ใช้ MongoDB ผ่าน Mongoose models ใน `models/`
- API routes อยู่ใน `app/api/`
- Helper ฝั่ง server อยู่ใน `lib/`
- Socket.IO runtime handler อยู่ใน `utils/socketHandler.js`

ภาพรวม flow:

```text
Browser
  -> Next.js page/component
  -> app/api/*
  -> lib/*
  -> models/*
  -> MongoDB

Webhook LINE/Facebook
  -> app/api/webhook/*
  -> upsert Customer / Conversation / Message
  -> emit Socket.IO ผ่าน lib/socketEmit.js
  -> Browser realtime update
```

## โครงสร้าง Folder หลัก

```text
app/
  (app-shell)/        หน้า authenticated ที่มี TopBar + LeftMenu + main
  (topbar)/           หน้า authenticated ที่มี TopBar อย่างเดียว
  api/                API routes ทั้งหมด
  components/         React components กลาง
  context/            React context
  css/                CSS กลาง
  first-login/        หน้า first login จาก invite
  login/              หน้า login

lib/                  server helpers เช่น auth, db, socket emit, upload
models/               Mongoose schemas
utils/                runtime utilities เช่น Socket.IO handler
server.js             custom HTTP server + Socket.IO
README.md             README ภาษาอังกฤษ
README_TH.md          README ภาษาไทยฉบับนี้
Codex.md              work log และกฎเฉพาะ repo
```

## รายละเอียด Folder และไฟล์ระบบกลาง

หมวดนี้อธิบาย folder ที่ไม่ใช่หน้าโดยตรง แต่เป็นแกนกลางของระบบ เช่น context, models, lib และ utils

### `app/context/`

ใช้เก็บ React Context สำหรับแชร์ state ระหว่าง component ที่อยู่คนละชั้น โดยไม่ต้องส่ง props ต่อกันยาว ๆ

#### `app/context/AppShellContext.js`

ใช้กับ layout หลักของระบบหลัง login

สิ่งที่เก็บ:

- `currentChannelName` ชื่อ platform/channel ที่กำลังใช้งาน
- `setCurrentChannelName(name)` function สำหรับเปลี่ยนชื่อที่แสดงบน TopBar

Flow การทำงาน:

```text
app/(app-shell)/layout.js
  -> ครอบ children ด้วย <AppShellProvider>
  -> TopBar อ่าน currentChannelName
  -> page เช่น platforms/[platformId]/page.jsx เรียก setCurrentChannelName(...)
  -> TopBar เปลี่ยนชื่อที่แสดงตาม page ปัจจุบัน
```

รายละเอียด:

- ตอน mount จะอ่าน `selectedPlatformName` จาก `localStorage`
- เวลา set ชื่อใหม่ จะเขียนกลับเข้า `localStorage`
- ถ้า component เรียก `useAppShell()` นอก `AppShellProvider` จะ throw error เพื่อกันใช้งานผิด layout

ใช้เมื่อ:

- ต้องการให้หน้าข้างใน `(app-shell)` ส่งข้อมูลขึ้นไปให้ `TopBar`
- ตอนนี้ใช้หลัก ๆ กับชื่อ platform/channel ปัจจุบัน

### `models/`

เก็บ Mongoose schema ของ MongoDB แต่ละ collection

API routes ส่วนใหญ่จะ import model จาก folder นี้เพื่ออ่าน/เขียน DB

#### `models/User.js`

เก็บ user ของระบบ

ข้อมูลสำคัญ:

- ชื่อ นามสกุล email password รูป profile
- `role` อ้างถึง `Role`
- `platforms` platform ที่ user มีสิทธิ์เข้า
- `channels` ประเภท channel ที่ user ใช้ได้ เช่น `line`, `facebook`
- `isActive`, `onlineStatus`, `lastSeenAt`
- single active login session:
  - `activeSessionId`
  - `activeSessionStartedAt`
  - `activeSessionUserAgent`
  - `activeSessionIp`
- chat availability:
  - `chatAvailability`
  - `chatAvailabilityUpdatedAt`
- invite/first-login fields เช่น `inviteTokenHash`, `inviteTokenExpiresAt`, `firstLoginRequired`

ใช้โดย:

- auth routes
- user management
- profile
- online summary
- Socket.IO auth

#### `models/Role.js`

เก็บ role ของ user

ข้อมูลสำคัญ:

- `name` ชื่อ role
- `permissions` array ของ permission code

ใช้โดย:

- manage permission
- manage users
- auth/me เพื่อส่ง role กลับไป client

#### `models/Permission.js`

เก็บ permission catalog

ข้อมูลสำคัญ:

- `code` รหัส permission
- `label` ชื่อที่แสดง
- `group` กลุ่ม permission
- `description`
- `sortOrder`
- `isActive`

ใช้โดย:

- seed permission
- manage permission
- role-permission summary

#### `models/Platform.js`

เก็บ platform/business workspace

ข้อมูลสำคัญ:

- `name`
- `isActive`
- `createdAt`

ใช้โดย:

- select platforms
- manage platforms
- conversation list
- status dashboard

#### `models/Channel.js`

เก็บ channel ภายใต้ platform เช่น LINE หรือ Facebook

ข้อมูลสำคัญ:

- `platform_id` อ้างถึง `Platform`
- `name`
- `type` เป็น `line` หรือ `facebook`
- `credentials`
  - LINE: `channel_secret`, `channel_access_token`
  - Facebook: `page_id`, `page_access_token`, `app_secret`, `verify_token`
- `isActive`

ใช้โดย:

- webhook LINE/Facebook
- reply API
- manage platforms
- status dashboard

#### `models/Customer.js`

เก็บ customer ที่มาจาก provider ภายนอก เช่น LINE user หรือ Facebook sender

ข้อมูลสำคัญ:

- `platform`, `channel`
- `externalUserId` id จาก provider
- `displayName`
- `pictureUrl` รูปจาก provider
- cached avatar fields:
  - `cachedPictureUrl`
  - `cachedPictureFileId`
  - `cachedPictureFileDir`
  - `cachedPictureSourceUrl`
  - `cachedPictureSyncedAt`
- `statusMessage`
- `contactDescription`
  - firstName, lastName, email, phoneNumber
- `lastProfileSyncAt`
- `lastMessageAt`

ใช้โดย:

- webhook profile sync
- conversation info panel
- customer avatar cache

#### `models/Conversation.js`

เก็บห้องแชทหนึ่งห้อง

ข้อมูลสำคัญ:

- `platform`, `channel`, `customer`
- `externalUserId`, `externalRoomId`
- `customerName`, `customerAvatar` เป็น denormalized data เพื่อให้ sidebar โหลดเร็ว
- `followers` รายชื่อ user ที่ follow conversation นี้
- `status` เช่น `queue`, `active`, `assigned`, `done`, `closed`
- assignment fields เช่น `ownerAgent`, `assignedTo`, `takenBy`
- summary fields:
  - `lastMessageText`
  - `lastMessageAt`
  - `unreadCount`
  - `lastMessageSenderType`
  - `lastMessageDirection`
- chat session lock:
  - `chatSessionStatus`
  - `chatSessionAgent`
  - `chatSessionStartedAt`
  - `chatSessionExpiresAt`
  - `chatSessionLastExtendedAt`
  - `chatSessionWasStarted`

ใช้โดย:

- conversation sidebar
- LiveChat
- start/done/extend chat
- reply API
- follow API
- webhook inbound message

#### `models/Message.js`

เก็บข้อความในห้องแชท

ข้อมูลสำคัญ:

- `conversation`, `platform`, `channel`
- `direction` เป็น `in`, `out`, `system`
- `senderType` เป็น `customer`, `agent`, `system`
- `senderUser` อ้างถึง `User` สำหรับข้อความ agent
- `externalMessageId` id จาก LINE/Facebook
- `messageType` เช่น text, image, video, audio, file, sticker, system
- `eventType` สำหรับ system log เช่น `start_chat`, `done_chat`
- `text`, `mediaUrl`, `fileName`, `mimeType`
- `rawEvent` เก็บ provider payload
- `sentAt`

ใช้โดย:

- โหลดข้อความใน LiveChat
- webhook inbound
- reply outbound
- system log ตอน start/done chat
- dashboard/data

#### `models/CustomerTag.js`

เก็บ tag ของ customer

ข้อมูลสำคัญ:

- `customer`, `platform`, `channel`
- `name`
- `color`
- `createdBy`, `updatedBy`
- `isActive`

ใช้โดย:

- ConversationInfo
- conversation info API

#### `models/CustomerLabel.js`

เก็บ label ของ customer คล้าย tag แต่แยก collection

ข้อมูลสำคัญ:

- `customer`, `platform`, `channel`
- `name`
- `color`
- `createdBy`, `updatedBy`
- `isActive`

ใช้โดย:

- ConversationInfo
- conversation info API

#### `models/CustomerNote.js`

เก็บ note ที่ agent เขียนให้ customer/conversation

ข้อมูลสำคัญ:

- `customer`
- `conversation`
- `platform`, `channel`
- `noteText`
- `createdBy`, `updatedBy`
- `isDeleted`

ใช้โดย:

- ConversationInfo
- conversation info API

### `lib/`

เก็บ helper ฝั่ง server ที่ API routes และ webhook เรียกใช้ร่วมกัน

#### `lib/mongodb.js`

จัดการ MongoDB connection singleton

หน้าที่:

- อ่าน `MONGODB_URI`
- connect Mongoose
- cache connection ไว้ที่ `global._mongoose`
- มี diagnostics สำหรับ debug MongoDB URI และ connection

ใช้โดย:

- API routes เกือบทั้งหมด
- Socket.IO auth ผ่าน `utils/socketHandler.js`

#### `lib/authSession.js`

helper กลางสำหรับ auth/session ใน API routes

หน้าที่:

- อ่าน token จาก cookie
- verify JWT ด้วย `JWT_SECRET`
- หา user id จาก payload
- query `User`
- เช็ค `User.isActive`
- เช็ค single active session โดยเทียบ token `sid` กับ `User.activeSessionId`
- ถ้า session ถูกแทนที่ จะตอบ 401 พร้อม reason `session_replaced`

function สำคัญ:

- `getAuthSessionFromRequest(req, options)`
- `verifyAuthToken(token)`
- `buildUnauthorizedResponse(reason, message)`
- `isSessionCurrent(payload, user)`

ใช้โดย:

- API routes ที่ต้อง login
- `lib/conversationAccess.js`

#### `lib/conversationAccess.js`

helper สำหรับ API ที่เกี่ยวกับ conversation

หน้าที่:

- normalize ObjectId
- ตรวจว่า user มีสิทธิ์เข้าถึง conversation หรือไม่
- สร้าง user summary สำหรับส่งไป client
- มี `getAuthedUserFromRequest(req)` ที่เลือก field user ที่ conversation API ต้องใช้

ใช้โดย:

- messages API
- reply API
- start/done/extend chat
- follow API
- conversation info API

#### `lib/chatSession.js`

helper สำหรับระบบ lock ห้องแชท 1:1 ระหว่าง agent กับ customer

หน้าที่:

- กำหนดเวลา session ด้วย `CHAT_SESSION_MINUTES`
- คำนวณเวลาคงเหลือ
- เช็ค session หมดอายุ
- สร้าง response session ให้ LiveChat เช่น `canStart`, `canReply`, `canDone`
- ถ้า session หมดอายุ จะ reset conversation กลับเป็น waiting

ใช้โดย:

- messages API
- start-chat API
- done-chat API
- extend-chat API
- reply API

#### `lib/socketEmit.js`

helper สำหรับ API routes ที่ต้อง emit Socket.IO event

หน้าที่:

- อ่าน Socket.IO instance จาก `global._io`
- emit ไป room:
  - `conversation:[conversationId]`
  - `platform:[platformId]`
  - `user:[userId]`
- เก็บ realtime debug logs ใน memory
- broadcast debug log ไป `debug:realtime`

function สำคัญ:

- `emitConversationEvent(conversationId, eventName, payload)`
- `emitPlatformEvent(platformId, eventName, payload)`
- `emitUserEvent(userId, eventName, payload)`
- `getRealtimeDebugLogs()`
- `clearRealtimeDebugLogs()`

ใช้โดย:

- webhook routes
- reply API
- start/done/extend chat
- follow API
- status/debug API

#### `lib/presence.js`

helper สำหรับ online presence

หน้าที่:

- กำหนด timeout online ด้วย `PRESENCE_TIMEOUT_MS`
- คำนวณ cutoff time
- เช็คว่า user ยัง online หรือไม่จาก `onlineStatus` และ `lastSeenAt`

ใช้โดย:

- `/api/auth/ping`
- `/api/users/online-summary`

#### `lib/adviceUpload.js`

helper สำหรับ upload file ไป Advice upload service

หน้าที่:

- sanitize filename
- เดา extension จาก content-type
- สร้าง FormData ให้ upstream upload API
- ยิงไป `https://docs.advice.co.th/api/upfile/upload`
- คืน `fileUrl`, `fileDir`, `fileId`

ใช้โดย:

- `/api/upload/profile-image`
- `lib/customerAvatarCache.js`

#### `lib/customerAvatarCache.js`

helper สำหรับ cache รูป customer จาก LINE/Facebook มาเก็บที่ Advice storage

หน้าที่:

- เลือก URL รูปที่ควรใช้ด้วย `getCustomerAvatarUrl(customer)`
- เช็คว่าควร cache ใหม่ไหมด้วย `shouldCacheCustomerAvatar(customer, providerPictureUrl)`
- download provider image
- validate ว่าเป็น image และไม่เกิน 5MB
- upload ไป Advice storage:
  - `path: customer_profile`
  - `module: chat_advice/customer_profile`
- คืน field สำหรับ update `Customer`

ใช้โดย:

- LINE webhook
- Facebook webhook

#### `lib/facebook.js`

helper สำหรับ Facebook Graph API

หน้าที่:

- ส่งข้อความ text ไป Messenger ผ่าน Graph API
- รับ `pageId`, `pageAccessToken`, `recipientId`, `text`

ใช้โดย:

- reply API
- webhook/status บางส่วนที่ต้องคุยกับ Facebook

#### `lib/mail/sendInviteFirstLoginEmail.js`

helper สำหรับส่ง invite email

หน้าที่:

- สร้าง subject/text/html สำหรับ invite
- ยิง mail payload ไป external mail service จาก env:
  - `MAIL_API_URL`
  - `MAIL_API_MODULE`
- แนบ invite URL และข้อมูล role/platform

ใช้โดย:

- `/api/manage-users/invite`

#### `lib/mail/transporter.js`

สร้าง nodemailer transporter ผ่าน Gmail

ปัจจุบันมีไว้เป็น helper mail อีกแบบหนึ่ง แต่ flow invite หลักใช้ `sendInviteFirstLoginEmail.js` ที่ยิง external mail service

### `utils/`

เก็บ utility runtime ที่อยู่นอก App Router โดยเฉพาะส่วน custom Socket.IO server

#### `utils/socketHandler.js`

ตัวจัดการ Socket.IO connection ทุก connection

ถูกเรียกจาก:

```text
server.js
  -> io.on("connection", socket => socketHandler(io, socket))
```

หน้าที่:

- อ่าน cookie จาก socket handshake
- อ่าน token จาก cookie
- verify JWT
- connect MongoDB
- โหลด `User`
- เช็ค `User.isActive`
- เช็ค token `sid` กับ `User.activeSessionId`
- ถ้า session เก่า จะ emit:
  - `auth:error`
  - `session:replaced`
- join room `user:[userId]`
- รับ event จาก client เพื่อ join/leave room:
  - `join:platform`
  - `leave:platform`
  - `join:conversation`
  - `leave:conversation`
  - `join:debug`
- log socket auth/join/leave/disconnect เข้า realtime debug log

ใช้โดย:

- app-shell layout
- topbar layout
- platform page
- LiveChat
- dashboard/debug

#### `utils/realtimeDebugLog.js`

helper CommonJS สำหรับ debug logs ในฝั่ง Socket.IO runtime

หน้าที่:

- append log เข้า `global._realtimeDebugLogs`
- จำกัดจำนวน log สูงสุดด้วย `MAX_REALTIME_DEBUG_LOGS`
- emit log ใหม่ไป room `debug:realtime`

ใช้โดย:

- `utils/socketHandler.js`

## Route Group คืออะไร

Next.js folder ที่มีวงเล็บ เช่น `(app-shell)` และ `(topbar)` เป็น route group

ชื่อ folder จะไม่เข้าไปอยู่ใน URL แต่ใช้แยก layout

ตัวอย่าง:

```text
app/(app-shell)/dashboard/page.jsx
URL จริงคือ /dashboard

app/(topbar)/selectPlatforms/page.jsx
URL จริงคือ /selectPlatforms
```

## Layout หลัก

### `app/(app-shell)/layout.js`

ใช้กับหน้าหลัง login ที่เป็น workspace เต็ม

Render โครงแบบนี้:

```jsx
<TopBar />
<LeftMenu />
<main>{children}</main>
```

แปลว่า:

- `TopBar` คือแถบบน
- `LeftMenu` คือเมนูด้านซ้าย
- `main` คือพื้นที่ของหน้านั้น ๆ เช่น dashboard, chat, profile, user management

หน้าที่ของ layout นี้:

- fetch `/api/auth/me` เพื่อตรวจ user
- ถ้า token ไม่ถูกต้องหรือ session ถูกแทนที่ จะ redirect ไป login
- เปิด Socket.IO ระดับ user เพื่อรอฟัง `session:replaced`
- ครอบหน้าด้วย `AppShellProvider`
- ส่งชื่อ channel/platform ปัจจุบันให้ top bar ผ่าน context

ใช้กับหน้า:

- `/dashboard`
- `/dashboard/data`
- `/dashboard/debug`
- `/platforms/[platformId]`
- `/Profile`
- `/Profile/changePassword`
- `/User/managePermission`
- `/User/managePlatforms`
- `/User/manageUsers`

### `app/(topbar)/layout.js`

ใช้กับหน้าหลัง login ที่ต้องการแค่ TopBar แต่ไม่ต้องมี LeftMenu

Render โครงแบบนี้:

```jsx
<TopBar />
<main>{children}</main>
```

ตอนนี้ใช้กับ:

- `/selectPlatforms`

หน้าที่หลักเหมือน app-shell คือเช็ค `/api/auth/me` และฟัง `session:replaced` แต่ไม่มี LeftMenu และไม่มี `AppShellProvider`

## หน้าและ Component สำคัญ

### ตารางหน้า -> ไฟล์ -> ใช้ API

| URL | ไฟล์หน้า | Layout | Component หลัก | API ที่ใช้ |
| --- | --- | --- | --- | --- |
| `/` | `app/page.js` | root | redirect/entry | แล้วแต่ logic ในหน้า |
| `/login` | `app/login/page.jsx` | public | login form | `POST /api/auth/login` |
| `/first-login` | `app/first-login/page.jsx`, `FirstLoginClient.jsx` | public | first login form | `GET /api/auth/invite/validate`, `POST /api/upload/profile-image`, `POST /api/auth/complete-invite` |
| `/selectPlatforms` | `app/(topbar)/selectPlatforms/page.jsx` | topbar | platform selector | `GET /api/auth/me`, `GET /api/platforms` |
| `/platforms/[platformId]` | `app/(app-shell)/platforms/[platformId]/page.jsx` | app-shell | conversation list + `LiveChat` + `ConversationInfo` | `GET /api/auth/me`, `GET /api/platforms`, `GET /api/platforms/[platformId]/conversations` |
| `/dashboard` | `app/(app-shell)/dashboard/page.jsx` | app-shell | status dashboard | `GET /api/status/dashboard` |
| `/dashboard/data` | `app/(app-shell)/dashboard/data/page.jsx` | app-shell | message data browser | `GET /api/status/data` |
| `/dashboard/debug` | `app/(app-shell)/dashboard/debug/page.jsx` | app-shell | realtime debug console | `GET /api/status/debug`, `DELETE /api/status/debug`, Socket.IO `join:debug` |
| `/Profile` | `app/(app-shell)/Profile/page.jsx` | app-shell | profile editor | `GET /api/profile`, `PUT /api/profile`, `POST /api/upload/profile-image` |
| `/Profile/changePassword` | `app/(app-shell)/Profile/changePassword/page.jsx` | app-shell | change password form | `GET /api/profile`, `POST /api/profile/change-password` |
| `/User/manageUsers` | `app/(app-shell)/User/manageUsers/page.jsx` | app-shell | user management | `GET /api/auth/me`, `GET /api/manage-users`, `PUT /api/manage-users/[id]`, `DELETE /api/manage-users/[id]`, `POST /api/manage-users/invite`, `GET /api/manage-users/role-permissions`, `POST /api/upload/profile-image` |
| `/User/managePermission` | `app/(app-shell)/User/managePermission/page.jsx` | app-shell | role/permission management | `GET /api/profile`, `GET /api/manage-permission`, `POST /api/manage-permission`, `PUT /api/manage-permission/[id]`, `DELETE /api/manage-permission/[id]` |
| `/User/managePlatforms` | `app/(app-shell)/User/managePlatforms/page.jsx` | app-shell | platform/channel management | `GET /api/admin/platforms`, `POST /api/admin/platforms`, `GET /api/admin/platforms/[id]`, `PATCH /api/admin/platforms/[id]`, `DELETE /api/admin/platforms/[id]` |

## หน้า Chat หลัก

ไฟล์หลัก:

```text
app/(app-shell)/platforms/[platformId]/page.jsx
```

หน้านี้เป็นตัวคุม layout ของหน้าแชท:

```text
Conversation Sidebar  |  LiveChat  |  ConversationInfo
```

### สิ่งที่ `platforms/[platformId]/page.jsx` ทำ

- โหลด user ด้วย `/api/auth/me`
- โหลด platform list ด้วย `/api/platforms`
- โหลด conversation list ด้วย `/api/platforms/[platformId]/conversations?status=open`
- เปิด Socket.IO
- join room `platform:[platformId]`
- ฟัง event `platform:conversation:summary:update`
- เลือก conversation จาก query string `?conversation=...`
- ส่ง selected conversation เข้า `LiveChat`
- ส่ง selected conversation เข้า `ConversationInfo`
- format เวลาใน conversation list
- แสดง tag เช่น `Following`, `Done`, `Queue`

### `app/components/LiveChat.jsx`

เป็น panel กลางของแชท

ใช้ API:

- `GET /api/conversations/[id]/messages`
- `POST /api/conversations/[id]/start-chat`
- `POST /api/conversations/[id]/done-chat`
- `POST /api/conversations/[id]/extend-chat`
- `POST /api/conversations/[id]/reply`
- `PATCH /api/conversations/[id]/follow`

ใช้ Socket.IO:

- join room `conversation:[conversationId]`
- ฟัง message ใหม่
- ฟัง session update ของห้องแชท

หน้าที่:

- โหลดข้อความล่าสุด
- โหลดข้อความเก่าเพิ่มตอน scroll
- render ข้อความ customer / agent / system log
- start chat / done chat / extend chat
- ส่ง reply ไป LINE/Facebook
- follow/unfollow conversation
- แสดงปุ่ม jump to latest
- render agent name/avatar จาก `Message.senderUser`

### `app/components/ConversationInfo.jsx`

เป็น panel ขวา

ใช้ API:

- `GET /api/conversations/[id]/info`
- `PATCH /api/conversations/[id]/info`
- `PATCH /api/conversations/[id]/contact-description`

หน้าที่:

- แสดงข้อมูล customer
- แสดง customer profile/contact description
- แสดง labels/tags/notes ตามข้อมูลจาก API
- update รายละเอียด customer/conversation

## Component กลาง

| ไฟล์ | ใช้ทำอะไร |
| --- | --- |
| `app/components/topBar.jsx` | แถบบน, user menu, logout, online status, chat availability, online summary |
| `app/components/leftMenu.jsx` | เมนูซ้ายของ app-shell |
| `app/components/SubMenu.jsx` | submenu สำหรับบาง section |
| `app/components/LiveChat.jsx` | chat message panel |
| `app/components/ConversationInfo.jsx` | customer/conversation info panel |
| `app/components/PageLoading.jsx` | loading component |
| `app/components/MongoDbConsoleLogger.jsx` | debug MongoDB status ใน client |
| `app/context/AppShellContext.js` | context สำหรับส่งชื่อ channel/platform ไป TopBar |
| `app/utils/sessionRedirect.js` | helper redirect ไป login พร้อม reason เช่น duplicate login |

## API Routes ทั้งหมด

### Auth API

| Method | Path | ใช้ทำอะไร | แตะ model/service |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login` | login, สร้าง JWT, สร้าง session id ใหม่, kick session เก่า | `User`, `Role`, `Channel`, Socket.IO room `user:[id]` |
| `POST` | `/api/auth/logout` | logout และ clear active session ถ้า token ตรงกับ session ปัจจุบัน | `User` |
| `GET` | `/api/auth/me` | อ่านข้อมูล user ปัจจุบันจาก cookie token | `User`, `Role` |
| `POST` | `/api/auth/ping` | heartbeat/presence ของ user | `User`, `lib/presence.js` |
| `GET` | `/api/auth/invite/validate` | validate invite token สำหรับ first login | `User` |
| `POST` | `/api/auth/complete-invite` | ตั้ง password/profile ครั้งแรกจาก invite | `User` |

### Platform และ Conversation List API

| Method | Path | ใช้ทำอะไร | แตะ model/service |
| --- | --- | --- | --- |
| `GET` | `/api/platforms` | list platform ที่ user มีสิทธิ์เห็น | `Platform`, `User` |
| `GET` | `/api/platforms/[platformId]/conversations` | list conversation ของ platform สำหรับ sidebar | `Conversation`, `Channel` |

### Conversation API

| Method | Path | ใช้ทำอะไร | แตะ model/service |
| --- | --- | --- | --- |
| `GET` | `/api/conversations/[id]/messages` | โหลดข้อความในห้องแชท พร้อม session state | `Conversation`, `Message`, `User` |
| `POST` | `/api/conversations/[id]/reply` | agent ส่งข้อความออกไปหา customer | `Conversation`, `Message`, LINE Push API หรือ Facebook Graph API, Socket.IO |
| `POST` | `/api/conversations/[id]/start-chat` | agent เริ่มรับแชท, lock session, สร้าง system log | `Conversation`, `Message`, Socket.IO |
| `POST` | `/api/conversations/[id]/done-chat` | agent จบแชท, release session, สร้าง system log | `Conversation`, `Message`, Socket.IO |
| `POST` | `/api/conversations/[id]/extend-chat` | ต่อเวลา chat session lock | `Conversation`, Socket.IO |
| `PATCH` | `/api/conversations/[id]/follow` | follow/unfollow conversation ของ user ปัจจุบัน | `Conversation.followers`, Socket.IO |
| `GET` | `/api/conversations/[id]/info` | โหลดข้อมูล customer/conversation panel ขวา | `Conversation`, `Customer`, `CustomerTag`, `CustomerLabel`, `CustomerNote` |
| `PATCH` | `/api/conversations/[id]/info` | update ข้อมูลฝั่ง conversation/customer info | `Conversation`, `Customer`, tag/label/note models |
| `PATCH` | `/api/conversations/[id]/contact-description` | update contact description ของ customer | `Customer` |

### Webhook API

| Method | Path | ใช้ทำอะไร | ยิงมาจาก/ยิงไปไหน | แตะ model/service |
| --- | --- | --- | --- | --- |
| `GET` | `/api/webhook/line/[channelId]` | endpoint test/verify ตามที่ระบบรองรับ | LINE/webhook testing | `Channel` |
| `POST` | `/api/webhook/line/[channelId]` | รับ event จาก LINE | LINE -> ระบบ | `Channel`, `Customer`, `Conversation`, `Message`, LINE Profile API, Advice upload, Socket.IO |
| `GET` | `/api/webhook/facebook/[channelId]` | verify webhook token | Facebook -> ระบบ | `Channel` |
| `POST` | `/api/webhook/facebook/[channelId]` | รับ event จาก Messenger | Facebook -> ระบบ | `Channel`, `Customer`, `Conversation`, `Message`, Facebook Graph API, Advice upload, Socket.IO |

### User / Role / Permission API

| Method | Path | ใช้ทำอะไร | แตะ model/service |
| --- | --- | --- | --- |
| `GET` | `/api/manage-users` | list users | `User`, `Role` |
| `PUT` | `/api/manage-users/[id]` | update user | `User` |
| `DELETE` | `/api/manage-users/[id]` | delete/deactivate user | `User` |
| `POST` | `/api/manage-users/invite` | invite user | `User`, mail service |
| `GET` | `/api/manage-users/role-permissions` | summary role permissions | `Role`, `Permission` |
| `GET` | `/api/manage-permission` | list roles และ permission catalog | `Role`, `Permission` |
| `POST` | `/api/manage-permission` | create role | `Role`, `Permission` |
| `PUT` | `/api/manage-permission/[id]` | update role | `Role`, `Permission` |
| `DELETE` | `/api/manage-permission/[id]` | delete role | `Role`, `User` |

### Admin Platform API

| Method | Path | ใช้ทำอะไร | แตะ model/service |
| --- | --- | --- | --- |
| `GET` | `/api/admin/platforms` | list platform + channels สำหรับ admin UI | `Platform`, `Channel` |
| `POST` | `/api/admin/platforms` | create platform/channel config | `Platform`, `Channel` |
| `GET` | `/api/admin/platforms/[id]` | get platform detail | `Platform`, `Channel` |
| `PATCH` | `/api/admin/platforms/[id]` | update platform/channel config | `Platform`, `Channel` |
| `DELETE` | `/api/admin/platforms/[id]` | delete/deactivate platform/channel | `Platform`, `Channel` |
| `GET/POST` | `/api/admin/seedPermissions` | seed permission catalog | `Permission` |

### Profile / Upload / Presence API

| Method | Path | ใช้ทำอะไร | แตะ model/service |
| --- | --- | --- | --- |
| `GET` | `/api/profile` | โหลด profile user ปัจจุบัน | `User` |
| `PUT` | `/api/profile` | update profile user ปัจจุบัน | `User` |
| `POST` | `/api/profile/change-password` | เปลี่ยน password | `User`, bcrypt |
| `POST` | `/api/upload/profile-image` | upload รูป profile user ไป storage | Advice upload service |
| `GET` | `/api/users/online-summary` | summary user online | `User`, `presence` |
| `PATCH` | `/api/users/chat-availability` | เปิด/ปิดความพร้อมรับแชท | `User` |

### Status และ Debug API

| Method | Path | ใช้ทำอะไร | แตะ model/service |
| --- | --- | --- | --- |
| `GET` | `/api/status/dashboard` | health dashboard | MongoDB, `Platform`, `Channel`, `Message`, LINE/Facebook token check |
| `GET` | `/api/status/data` | browse message data | `Message`, `Platform`, `Channel`, `Customer`, `Conversation` |
| `GET` | `/api/status/debug` | realtime debug logs | in-memory debug logs, Socket.IO |
| `DELETE` | `/api/status/debug` | clear realtime debug logs | in-memory debug logs |
| `GET` | `/api/debug/db` | debug DB connection | MongoDB |
| `GET` | `/api/debug/mongodb-status` | debug MongoDB status | MongoDB |
| `GET` | `/api/debug/user-sample` | sample user debug | `User` |

## API ที่ยิงออกนอกระบบ

| จุดที่ยิง | ไฟล์ | ปลายทาง |
| --- | --- | --- |
| ส่งข้อความ LINE | `app/api/conversations/[id]/reply/route.js` | `https://api.line.me/v2/bot/message/push` |
| ดึง profile LINE | `app/api/webhook/line/[channelId]/route.js` | LINE Profile API |
| ส่งข้อความ Facebook | `app/api/conversations/[id]/reply/route.js` | Facebook Graph API |
| ดึง profile Facebook | `app/api/webhook/facebook/[channelId]/route.js`, `lib/facebook.js` | Facebook Graph API |
| ตรวจ token provider | `app/api/status/dashboard/route.js` | LINE/Facebook API |
| upload รูป | `lib/adviceUpload.js` | Advice upload service |
| ส่ง email invite | `lib/mail/*` | external mail service |

## Realtime / Socket.IO

### Server

`server.js`:

- สร้าง custom HTTP server
- start Next.js
- attach Socket.IO
- เก็บ Socket.IO instance ที่ `global._io`
- ส่ง socket ใหม่เข้า `utils/socketHandler.js`

### Socket handler

`utils/socketHandler.js`:

- อ่าน cookie token จาก socket handshake
- verify JWT ด้วย `JWT_SECRET`
- เช็ค `sid` ใน token เทียบกับ `User.activeSessionId`
- ถ้า session เก่า จะ emit `session:replaced`
- join room:
  - `user:[userId]`
  - `platform:[platformId]`
  - `conversation:[conversationId]`
  - `debug:realtime`

### Event สำคัญ

| Event | ใคร emit | ใครฟัง | ใช้ทำอะไร |
| --- | --- | --- | --- |
| `session:replaced` | login route / socket auth | authenticated layouts | แจ้งว่า login ซ้อนและ redirect |
| `platform:conversation:summary:update` | webhook/reply/start/done/follow APIs | `platforms/[platformId]/page.jsx` | update conversation sidebar |
| `conversation:message:new` | webhook/reply/start/done APIs | `LiveChat.jsx` | append message ใหม่ |
| `conversation:session:update` | start/done/extend APIs | `LiveChat.jsx` | update chat session lock |
| `debug:realtime-log:new` | socket/debug helpers | `/dashboard/debug` | แสดง realtime debug log |

## Data Model หลัก

| Model | Collection | ใช้เก็บอะไร |
| --- | --- | --- |
| `User` | `Users` | user ระบบ, role, platform access, channel access, active session, online/chat availability |
| `Role` | `Roles` | role name และ permission codes |
| `Permission` | `Permissions` | permission catalog |
| `Platform` | `Platforms` | กลุ่มธุรกิจ/brand/platform ที่ user เข้าได้ |
| `Channel` | `Channels` | LINE/Facebook channel config และ credentials |
| `Customer` | `Customers` | identity ของ customer จาก provider, profile, cached avatar, contact description |
| `Conversation` | `Conversations` | ห้องแชท, status, unread, session lock, last message summary, followers |
| `Message` | `Message` | ข้อความ inbound/outbound/system log |
| `CustomerTag` | `CustomerTags` | tags ของ customer |
| `CustomerLabel` | `CustomerLabels` | labels ของ customer |
| `CustomerNote` | `CustomerNotes` | notes ของ customer |

## Flow สำคัญ

### Login และ single active session

```text
/login
  -> POST /api/auth/login
  -> ตรวจ email/password
  -> สร้าง session id ใหม่
  -> update User.activeSessionId
  -> set cookie token ที่มี sid
  -> emit session:replaced ไป user room เดิม
```

ทุก API ที่ใช้ auth จะตรวจ token และ session ผ่าน `lib/authSession.js`

ทุก Socket.IO connection จะตรวจ token และ session ผ่าน `utils/socketHandler.js`

### Customer ส่งข้อความเข้า

```text
LINE/Facebook webhook
  -> app/api/webhook/*
  -> verify signature/token
  -> sync customer profile
  -> cache avatar ผ่าน lib/customerAvatarCache.js ถ้าจำเป็น
  -> upsert Customer
  -> upsert/update Conversation
  -> create Message
  -> emit platform:conversation:summary:update
  -> emit conversation:message:new
```

### Agent เปิดห้องแชท

```text
/platforms/[platformId]?conversation=[id]
  -> page.jsx เลือก conversation จาก sidebar
  -> render LiveChat
  -> LiveChat GET /api/conversations/[id]/messages
  -> LiveChat join conversation room
```

### Agent กด Start Chat

```text
LiveChat
  -> POST /api/conversations/[id]/start-chat
  -> lock Conversation.chatSessionAgent
  -> set session expires
  -> create Message system log eventType=start_chat
  -> emit session update
  -> emit message/system log
```

### Agent ส่งข้อความ

```text
LiveChat
  -> POST /api/conversations/[id]/reply
  -> ตรวจสิทธิ์และ chat session
  -> ยิง LINE Push API หรือ Facebook Graph API
  -> create outbound Message
  -> update Conversation.lastMessage*
  -> emit conversation:message:new
  -> emit platform:conversation:summary:update
```

### Agent กด Done Chat

```text
LiveChat
  -> POST /api/conversations/[id]/done-chat
  -> release chat session
  -> update Conversation status/session
  -> create Message system log eventType=done_chat
  -> emit session update
  -> emit message/system log
```

### Agent กด Follow

```text
LiveChat
  -> PATCH /api/conversations/[id]/follow
  -> add/remove current user ใน Conversation.followers
  -> API อ่านค่าจาก DB กลับมาเป็น isFollowing
  -> emit platform:conversation:summary:update
  -> page.jsx update sidebar tag Following
  -> LiveChat เปลี่ยนปุ่ม Follow/Unfollow ตามผล server
```

## จุดที่ควรระวัง

- ถ้าเพิ่ม field ใน Mongoose schema แล้ว dev server เปิดค้างอยู่ อาจต้อง restart เพราะ model ถูก cache ใน process
- ถ้าแตะข้อความไทย ให้ทำ mojibake scan ตาม `Codex.md`
- Socket.IO ใน production หลาย pod ต้องคิดเรื่อง sticky session หรือ shared adapter เช่น Redis
- Provider avatar URL อาจหมดอายุ ระบบจึง cache avatar ผ่าน Advice upload service
- Debug API ไม่ควรเปิดกว้างใน production
- `global._io` มีค่าเฉพาะ process นั้น ถ้ามีหลาย replica event realtime จะขึ้นกับ pod ที่รับ request/socket

## เพิ่ม feature ใหม่ควรเริ่มดูไฟล์ไหน

| งาน | เริ่มที่ไฟล์ |
| --- | --- |
| แก้หน้า chat/sidebar | `app/(app-shell)/platforms/[platformId]/page.jsx` |
| แก้หน้าข้อความแชท | `app/components/LiveChat.jsx` |
| แก้ข้อมูล panel ขวา | `app/components/ConversationInfo.jsx` |
| แก้ login/session | `app/api/auth/*`, `lib/authSession.js`, `utils/socketHandler.js` |
| แก้ webhook LINE/Facebook | `app/api/webhook/line/[channelId]/route.js`, `app/api/webhook/facebook/[channelId]/route.js` |
| แก้ส่งข้อความ agent | `app/api/conversations/[id]/reply/route.js` |
| แก้ start/done chat | `app/api/conversations/[id]/start-chat/route.js`, `app/api/conversations/[id]/done-chat/route.js` |
| แก้ follow | `app/api/conversations/[id]/follow/route.js`, `app/components/LiveChat.jsx`, `platforms/[platformId]/page.jsx` |
| แก้ user management | `app/(app-shell)/User/manageUsers/page.jsx`, `app/api/manage-users/*` |
| แก้ role/permission | `app/(app-shell)/User/managePermission/page.jsx`, `app/api/manage-permission/*` |
| แก้ platform/channel admin | `app/(app-shell)/User/managePlatforms/page.jsx`, `app/api/admin/platforms/*` |
| แก้ upload รูป | `app/api/upload/profile-image/route.js`, `lib/adviceUpload.js` |
| แก้ realtime | `server.js`, `utils/socketHandler.js`, `lib/socketEmit.js` |
