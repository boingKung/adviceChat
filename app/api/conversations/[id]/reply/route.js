// // app/api/conversations/[id]/reply/route.js
// import { NextResponse } from "next/server";
// import mongoose from "mongoose";
// import { randomUUID } from "crypto";

// import Conversation from "@/models/Conversation";
// import Channel from "@/models/Channel";
// import Message from "@/models/Message";
// import {
//   getAuthedUserFromRequest,
//   canAccessConversation,
//   normalizeObjectId,
//   buildUserSummary,
// } from "@/lib/conversationAccess";
// import {
//   buildSessionResponse,
//   getConversationWithFreshSession,
// } from "@/lib/chatSession";
// import { emitConversationEvent, emitPlatformEvent } from "@/lib/socketEmit";

// export const runtime = "nodejs";
// export const dynamic = "force-dynamic";

// async function sendLinePushMessage({ channel, to, text }) {
//   const accessToken = channel?.credentials?.channel_access_token;

//   if (!accessToken) {
//     throw new Error("LINE channel access token is missing");
//   }

//   if (!to) {
//     throw new Error("LINE target id is missing");
//   }

//   const res = await fetch("https://api.line.me/v2/bot/message/push", {
//     method: "POST",
//     headers: {
//       "Content-Type": "application/json",
//       Authorization: `Bearer ${accessToken}`,
//     },
//     body: JSON.stringify({
//       to,
//       messages: [
//         {
//           type: "text",
//           text,
//         },
//       ],
//     }),
//   });

//   if (!res.ok) {
//     const raw = await res.text().catch(() => "");
//     throw new Error(`LINE push failed: ${raw || res.status}`);
//   }

//   return {
//     requestId: res.headers.get("x-line-request-id") || "",
//   };
// }

// export async function POST(req, context) {
//   try {
//     const { user, response } = await getAuthedUserFromRequest(req);
//     if (response) return response;

//     const { id: conversationId } = await context.params;

//     if (!mongoose.Types.ObjectId.isValid(conversationId)) {
//       return NextResponse.json(
//         { error: "Invalid conversation id" },
//         { status: 400 },
//       );
//     }

//     const body = await req.json().catch(() => ({}));
//     const text = String(body?.text || "").trim();

//     if (!text) {
//       return NextResponse.json({ error: "Text is required" }, { status: 400 });
//     }

//     const conversation = await getConversationWithFreshSession(
//       Conversation,
//       conversationId,
//     );

//     if (!conversation) {
//       return NextResponse.json(
//         { error: "Conversation not found" },
//         { status: 404 },
//       );
//     }

//     if (!canAccessConversation(user, conversation)) {
//       return NextResponse.json({ error: "Forbidden" }, { status: 403 });
//     }

//     const session = buildSessionResponse(conversation, user._id);

//     if (!session.canReply) {
//       return NextResponse.json(
//         {
//           error: "Please start chat before replying",
//           session,
//         },
//         { status: 409 },
//       );
//     }

//     const channelId = normalizeObjectId(conversation.channel);
//     if (!channelId) {
//       return NextResponse.json(
//         { error: "Conversation channel is invalid" },
//         { status: 400 },
//       );
//     }

//     const channel = await Channel.findById(channelId).lean();

//     if (!channel) {
//       return NextResponse.json({ error: "Channel not found" }, { status: 404 });
//     }

//     if (channel.isActive === false) {
//       return NextResponse.json(
//         { error: "Channel is inactive" },
//         { status: 400 },
//       );
//     }

//     if (channel.type !== "line") {
//       return NextResponse.json(
//         { error: `Channel type "${channel.type}" is not supported yet` },
//         { status: 400 },
//       );
//     }

//     const targetId = conversation.externalRoomId || conversation.externalUserId;
//     if (!targetId) {
//       return NextResponse.json(
//         { error: "Conversation target is missing" },
//         { status: 400 },
//       );
//     }

//     const lineResult = await sendLinePushMessage({
//       channel,
//       to: targetId,
//       text,
//     });

//     const now = new Date();

//     const createdMessage = await Message.create({
//       conversation: conversation._id,
//       platform: conversation.platform,
//       channel: conversation.channel,
//       direction: "out",
//       senderType: "agent",
//       senderUser: user._id,
//       externalMessageId:
//         lineResult.requestId || `line-push-${Date.now()}-${randomUUID()}`,
//       messageType: "text",
//       text,
//       isRead: true,
//       rawEvent: {
//         provider: "line",
//         type: "push",
//         requestId: lineResult.requestId || "",
//       },
//       sentAt: now,
//     });

//     const updatedConversation = await Conversation.findByIdAndUpdate(
//       { _id: conversation._id },
//       {
//         $set: {
//           lastMessageText: text,
//           lastMessageAt: now,
//           lastMessageSenderType: "agent",
//           lastMessageDirection: "out",
//           unreadCount: 0,
//         },
//       },
//       { returnDocument: "after" },
//     );

//     const responseMessage = {
//       _id: createdMessage._id,
//       conversation: createdMessage.conversation,
//       platform: createdMessage.platform,
//       channel: createdMessage.channel,
//       direction: createdMessage.direction,
//       senderType: createdMessage.senderType,
//       senderUser: buildUserSummary(user),
//       externalMessageId: createdMessage.externalMessageId || "",
//       messageType: createdMessage.messageType,
//       text: createdMessage.text || "",
//       mediaUrl: createdMessage.mediaUrl || "",
//       fileName: createdMessage.fileName || "",
//       mimeType: createdMessage.mimeType || "",
//       isRead: !!createdMessage.isRead,
//       sentAt: createdMessage.sentAt,
//       createdAt: createdMessage.createdAt,
//     };

//     emitConversationEvent(conversation._id, "conversation:message:new", {
//       conversationId: String(conversation._id),
//       message: responseMessage,
//     });
//     emitPlatformEvent(
//       conversation.platform,
//       "platform:conversation:summary:update",
//       {
//         platformId: String(conversation.platform),
//         conversation: {
//           _id: String(updatedConversation?._id || conversation._id),
//           customerName:
//             updatedConversation?.customerName ||
//             conversation.customerName ||
//             "",
//           customerAvatar:
//             updatedConversation?.customerAvatar ||
//             conversation.customerAvatar ||
//             "",
//           channelType: channel.type || "line",
//           lastMessageText: updatedConversation?.lastMessageText || text,
//           lastMessageAt: updatedConversation?.lastMessageAt || now,
//           unreadCount: updatedConversation?.unreadCount || 0,
//           status: updatedConversation?.status || conversation.status || "queue",
//           lastMessageSenderType: "agent",
//           lastMessageDirection: "out",
//         },
//       },
//     );
//     return NextResponse.json({
//       ok: true,
//       session,
//       message: responseMessage,
//     });
//   } catch (error) {
//     console.error("POST /api/conversations/[id]/reply error:", error);

//     return NextResponse.json(
//       {
//         error: error?.message || "Internal server error",
//       },
//       { status: 500 },
//     );
//   }
// }
// app/api/conversations/[id]/reply/route.js
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { randomUUID } from "crypto";

import Conversation from "@/models/Conversation";
import Channel from "@/models/Channel";
import Message from "@/models/Message";
import {
  getAuthedUserFromRequest,
  canAccessConversation,
  normalizeObjectId,
  buildUserSummary,
} from "@/lib/conversationAccess";
import {
  buildSessionResponse,
  getConversationWithFreshSession,
} from "@/lib/chatSession";
import { emitConversationEvent, emitPlatformEvent } from "@/lib/socketEmit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function sendLinePushMessage({ channel, to, text }) {
  const accessToken = channel?.credentials?.channel_access_token;

  if (!accessToken) {
    throw new Error("LINE channel access token is missing");
  }

  if (!to) {
    throw new Error("LINE target id is missing");
  }

  const res = await fetch("https://api.line.me/v2/bot/message/push", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      to,
      messages: [
        {
          type: "text",
          text,
        },
      ],
    }),
  });

  if (!res.ok) {
    const raw = await res.text().catch(() => "");
    throw new Error(`LINE push failed: ${raw || res.status}`);
  }

  return {
    requestId: res.headers.get("x-line-request-id") || "",
  };
}

async function sendFacebookMessage({ channel, to, text }) {
  const pageAccessToken = channel?.credentials?.page_access_token;
  const pageId = channel?.credentials?.page_id;

  if (!pageAccessToken) {
    throw new Error("Facebook page access token is missing");
  }

  if (!pageId) {
    throw new Error("Facebook page id is missing");
  }

  if (!to) {
    throw new Error("Facebook target PSID is missing");
  }

  const url =
    `https://graph.facebook.com/v25.0/${pageId}/messages` +
    `?access_token=${encodeURIComponent(pageAccessToken)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      recipient: {
        id: to,
      },
      messaging_type: "RESPONSE",
      message: {
        text,
      },
    }),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(
      `Facebook send failed: ${data?.error?.message || res.status}`,
    );
  }

  return {
    recipientId: data?.recipient_id || "",
    messageId: data?.message_id || "",
  };
}

function buildPlatformConversationSummary({
  conversation,
  updatedConversation,
  channelType,
  text,
  now,
}) {
  const nextConversation = updatedConversation || conversation;

  return {
    _id: String(nextConversation?._id || conversation._id),
    platform: String(nextConversation?.platform || conversation.platform),
    channel: String(nextConversation?.channel || conversation.channel),
    customer: nextConversation?.customer
      ? String(nextConversation.customer)
      : conversation.customer
        ? String(conversation.customer)
        : null,
    customerName:
      nextConversation?.customerName || conversation.customerName || "",
    customerAvatar:
      nextConversation?.customerAvatar || conversation.customerAvatar || "",
    externalUserId:
      nextConversation?.externalUserId || conversation.externalUserId || "",
    externalRoomId:
      nextConversation?.externalRoomId || conversation.externalRoomId || "",
    channelType: channelType || "line",
    lastMessageText: nextConversation?.lastMessageText || text,
    lastMessageAt: nextConversation?.lastMessageAt || now,
    unreadCount: Number(nextConversation?.unreadCount || 0),
    status: nextConversation?.status || conversation.status || "queue",
    lastMessageSenderType: "agent",
    lastMessageDirection: "out",
  };
}

export async function POST(req, context) {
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

    const body = await req.json().catch(() => ({}));
    const text = String(body?.text || "").trim();

    if (!text) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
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

    const session = buildSessionResponse(conversation, user._id);

    if (!session.canReply) {
      return NextResponse.json(
        {
          error: "Please start chat before replying",
          session,
        },
        { status: 409 },
      );
    }

    const channelId = normalizeObjectId(conversation.channel);
    if (!channelId) {
      return NextResponse.json(
        { error: "Conversation channel is invalid" },
        { status: 400 },
      );
    }

    const channel = await Channel.findById(channelId).lean();

    if (!channel) {
      return NextResponse.json({ error: "Channel not found" }, { status: 404 });
    }

    if (channel.isActive === false) {
      return NextResponse.json(
        { error: "Channel is inactive" },
        { status: 400 },
      );
    }

    const channelType = String(channel.type || "").toLowerCase();

    let targetId = "";
    let providerResult = null;
    let providerName = "";

    if (channelType === "line") {
      targetId =
        conversation.externalRoomId || conversation.externalUserId || "";

      if (!targetId) {
        return NextResponse.json(
          { error: "Conversation target is missing" },
          { status: 400 },
        );
      }

      providerResult = await sendLinePushMessage({
        channel,
        to: targetId,
        text,
      });
      providerName = "line";
    } else if (channelType === "facebook") {
      targetId = conversation.externalUserId || "";

      if (!targetId) {
        return NextResponse.json(
          { error: "Facebook PSID is missing" },
          { status: 400 },
        );
      }

      providerResult = await sendFacebookMessage({
        channel,
        to: targetId,
        text,
      });
      providerName = "facebook";
    } else {
      return NextResponse.json(
        { error: `Channel type "${channel.type}" is not supported yet` },
        { status: 400 },
      );
    }

    const now = new Date();

    const createdMessage = await Message.create({
      conversation: conversation._id,
      platform: conversation.platform,
      channel: conversation.channel,
      direction: "out",
      senderType: "agent",
      senderUser: user._id,
      externalMessageId:
        providerName === "line"
          ? providerResult.requestId ||
            `line-push-${Date.now()}-${randomUUID()}`
          : providerResult.messageId || `fb-send-${Date.now()}-${randomUUID()}`,
      messageType: "text",
      text,
      isRead: true,
      rawEvent:
        providerName === "line"
          ? {
              provider: "line",
              type: "push",
              requestId: providerResult.requestId || "",
            }
          : {
              provider: "facebook",
              type: "send_api",
              recipientId: providerResult.recipientId || "",
              messageId: providerResult.messageId || "",
            },
      sentAt: now,
    });

    const updatedConversation = await Conversation.findByIdAndUpdate(
      conversation._id,
      {
        $set: {
          lastMessageText: text,
          lastMessageAt: now,
          lastMessageSenderType: "agent",
          lastMessageDirection: "out",
          unreadCount: 0,
        },
      },
      { returnDocument: "after" },
    );

    const responseMessage = {
      _id: createdMessage._id,
      conversation: createdMessage.conversation,
      platform: createdMessage.platform,
      channel: createdMessage.channel,
      direction: createdMessage.direction,
      senderType: createdMessage.senderType,
      senderUser: buildUserSummary(user),
      externalMessageId: createdMessage.externalMessageId || "",
      messageType: createdMessage.messageType,
      eventType: createdMessage.eventType || "",
      text: createdMessage.text || "",
      mediaUrl: createdMessage.mediaUrl || "",
      fileName: createdMessage.fileName || "",
      mimeType: createdMessage.mimeType || "",
      isRead: !!createdMessage.isRead,
      sentAt: createdMessage.sentAt,
      createdAt: createdMessage.createdAt,
    };

    emitConversationEvent(conversation._id, "conversation:message:new", {
      conversationId: String(conversation._id),
      message: responseMessage,
    });

    emitPlatformEvent(
      conversation.platform,
      "platform:conversation:summary:update",
      {
        platformId: String(conversation.platform),
        conversation: buildPlatformConversationSummary({
          conversation,
          updatedConversation,
          channelType,
          text,
          now,
        }),
      },
    );

    return NextResponse.json({
      ok: true,
      session,
      message: responseMessage,
    });
  } catch (error) {
    console.error("POST /api/conversations/[id]/reply error:", error);

    return NextResponse.json(
      {
        error: error?.message || "Internal server error",
      },
      { status: 500 },
    );
  }
}
