// // app/api/conversations/[id]/messages/route.js
// import { NextResponse } from "next/server";
// import jwt from "jsonwebtoken";
// import mongoose from "mongoose";

// import dbConnect from "@/lib/mongodb";
// import User from "@/models/User";
// import Conversation from "@/models/Conversation";
// import Message from "@/models/Message";

// export const runtime = "nodejs";
// export const dynamic = "force-dynamic";

// function getUserIdFromPayload(payload) {
//   return payload?.sub || payload?.userId || payload?.id || null;
// }

// function normalizeObjectId(value) {
//   if (!value) return null;

//   const raw =
//     typeof value === "object" && value !== null && value._id
//       ? value._id
//       : value;

//   return mongoose.Types.ObjectId.isValid(raw) ? String(raw) : null;
// }

// function normalizeObjectIdArray(arr = []) {
//   if (!Array.isArray(arr)) return [];
//   return arr.map(normalizeObjectId).filter(Boolean);
// }

// function canAccessConversation(user, conversation) {
//   const userPlatformIds = normalizeObjectIdArray(user?.platforms);
//   const userChannelIds = normalizeObjectIdArray(user?.channels);

//   const conversationPlatformId = normalizeObjectId(conversation?.platform);
//   const conversationChannelId = normalizeObjectId(conversation?.channel);

//   if (
//     !conversationPlatformId ||
//     !userPlatformIds.includes(conversationPlatformId)
//   ) {
//     return false;
//   }

//   // fallback กันกรณี user.channels ยังมีข้อมูลเก่า/ไม่สะอาด
//   if (userChannelIds.length === 0) {
//     return true;
//   }

//   return (
//     !!conversationChannelId && userChannelIds.includes(conversationChannelId)
//   );
// }

// function mapSenderUser(senderUser) {
//   if (!senderUser) return null;

//   const firstName = senderUser.firstName || "";
//   const lastName = senderUser.lastName || "";

//   return {
//     _id: senderUser._id,
//     firstName,
//     lastName,
//     fullName: `${firstName} ${lastName}`.trim(),
//     email: senderUser.email || "",
//     imageUrl: senderUser.imageUrl || "",
//   };
// }

// function mapMessage(message) {
//   return {
//     _id: message._id,
//     conversation: message.conversation,
//     platform: message.platform,
//     channel: message.channel,
//     direction: message.direction,
//     senderType: message.senderType,
//     senderUser: mapSenderUser(message.senderUser),
//     externalMessageId: message.externalMessageId || "",
//     messageType: message.messageType,
//     text: message.text || "",
//     mediaUrl: message.mediaUrl || "",
//     fileName: message.fileName || "",
//     mimeType: message.mimeType || "",
//     isRead: !!message.isRead,
//     sentAt: message.sentAt,
//     createdAt: message.createdAt,
//   };
// }

// export async function GET(req, context) {
//   try {
//     const token = req.cookies.get("token")?.value;
//     if (!token) {
//       return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
//     }

//     let payload;
//     try {
//       payload = jwt.verify(token, process.env.JWT_SECRET);
//     } catch (err) {
//       return NextResponse.json({ error: "Invalid token" }, { status: 401 });
//     }

//     const userId = getUserIdFromPayload(payload);
//     if (!userId) {
//       return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
//     }

//     const { id: conversationId } = await context.params;

//     if (!mongoose.Types.ObjectId.isValid(conversationId)) {
//       return NextResponse.json(
//         { error: "Invalid conversation id" },
//         { status: 400 },
//       );
//     }

//     await dbConnect();

//     const user = await User.findById(userId)
//       .select(
//         "_id firstName lastName email imageUrl isActive platforms channels",
//       )
//       .lean();

//     if (!user || user.isActive === false) {
//       return NextResponse.json(
//         { error: "User not found or inactive" },
//         { status: 401 },
//       );
//     }

//     const conversation = await Conversation.findById(conversationId).lean();

//     if (!conversation) {
//       return NextResponse.json(
//         { error: "Conversation not found" },
//         { status: 404 },
//       );
//     }

//     if (!canAccessConversation(user, conversation)) {
//       return NextResponse.json({ error: "Forbidden" }, { status: 403 });
//     }

//     const messages = await Message.find({
//       conversation: conversation._id,
//     })
//       .sort({ sentAt: 1, _id: 1 })
//       .populate({
//         path: "senderUser",
//         select: "_id firstName lastName email imageUrl",
//       })
//       .lean();

//     return NextResponse.json({
//       ok: true,
//       conversation: {
//         _id: conversation._id,
//         platform: conversation.platform,
//         channel: conversation.channel,
//         customer: conversation.customer,
//         customerName: conversation.customerName || "",
//         customerAvatar: conversation.customerAvatar || "",
//         status: conversation.status || "",
//         lastMessageText: conversation.lastMessageText || "",
//         lastMessageAt: conversation.lastMessageAt || null,
//         unreadCount: conversation.unreadCount || 0,
//       },
//       messages: messages.map(mapMessage),
//     });
//   } catch (error) {
//     console.error("GET /api/conversations/[id]/messages error:", error);
//     return NextResponse.json(
//       { error: "Internal server error" },
//       { status: 500 },
//     );
//   }
// }
// app/api/conversations/[id]/messages/route.js
import { NextResponse } from "next/server";
import mongoose from "mongoose";

import Conversation from "@/models/Conversation";
import Message from "@/models/Message";
import {
  getAuthedUserFromRequest,
  canAccessConversation,
  buildUserSummary,
} from "@/lib/conversationAccess";
import {
  buildSessionResponse,
  getConversationWithFreshSession,
} from "@/lib/chatSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_MESSAGE_LIMIT = 50;
const MAX_MESSAGE_LIMIT = 100;

function parseMessageLimit(rawLimit) {
  const parsed = Number.parseInt(String(rawLimit || DEFAULT_MESSAGE_LIMIT), 10);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_MESSAGE_LIMIT;
  }

  return Math.min(parsed, MAX_MESSAGE_LIMIT);
}

function mapMessage(message) {
  return {
    _id: message._id,
    conversation: message.conversation,
    platform: message.platform,
    channel: message.channel,
    direction: message.direction,
    senderType: message.senderType,
    senderUser: buildUserSummary(message.senderUser),
    externalMessageId: message.externalMessageId || "",
    messageType: message.messageType,
    eventType: message.eventType || "",
    text: message.text || "",
    mediaUrl: message.mediaUrl || "",
    fileName: message.fileName || "",
    mimeType: message.mimeType || "",
    isRead: !!message.isRead,
    sentAt: message.sentAt,
    createdAt: message.createdAt,
  };
}

export async function GET(req, context) {
  try {
    const { user, response } = await getAuthedUserFromRequest(req);
    if (response) return response;

    const { id: conversationId } = await context.params;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return NextResponse.json(
        { error: "Invalid conversation id" },
        { status: 400 },
      );
    }

    const conversation = await getConversationWithFreshSession(
      Conversation,
      conversationId,
    );

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    if (!canAccessConversation(user, conversation)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const limit = parseMessageLimit(searchParams.get("limit"));
    const beforeId = searchParams.get("beforeId") || "";
    const beforeSentAt = searchParams.get("beforeSentAt") || "";

    const query = {
      conversation: conversation._id,
    };

    if (beforeId && beforeSentAt && mongoose.Types.ObjectId.isValid(beforeId)) {
      const beforeDate = new Date(beforeSentAt);

      if (!Number.isNaN(beforeDate.getTime())) {
        query.$or = [
          { sentAt: { $lt: beforeDate } },
          {
            sentAt: beforeDate,
            _id: { $lt: new mongoose.Types.ObjectId(beforeId) },
          },
        ];
      }
    }

    const rows = await Message.find(query)
      .sort({ sentAt: -1, _id: -1 })
      .limit(limit + 1)
      .populate({
        path: "senderUser",
        select: "_id firstName lastName email imageUrl",
      })
      .lean();

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const messages = pageRows.reverse().map(mapMessage);
    const oldestMessage = messages[0] || null;

    return NextResponse.json({
      ok: true,
      conversation: {
        _id: conversation._id,
        platform: conversation.platform,
        channel: conversation.channel,
        customer: conversation.customer,
        customerName: conversation.customerName || "",
        customerAvatar: conversation.customerAvatar || "",
        status: conversation.status || "",
        lastMessageText: conversation.lastMessageText || "",
        lastMessageAt: conversation.lastMessageAt || null,
        unreadCount: conversation.unreadCount || 0,
        isFollowing: Array.isArray(conversation.followers)
          ? conversation.followers.some((item) => String(item) === String(user._id))
          : false,
      },
      session: buildSessionResponse(conversation, user._id),
      messages,
      pagination: {
        limit,
        hasMore,
        nextCursor: oldestMessage
          ? {
              beforeId: String(oldestMessage._id),
              beforeSentAt: oldestMessage.sentAt,
            }
          : null,
      },
    });
  } catch (error) {
    console.error("GET /api/conversations/[id]/messages error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
