// app/api/webhook/line/[channelId]/route.js
import crypto from "crypto";
import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";

import Channel from "@/models/Channel";
import Conversation from "@/models/Conversation"; // ถ้าบาสเปลี่ยนชื่อไฟล์เป็น Conversation.js ค่อยแก้กลับ
import Message from "@/models/Message";
import Customer from "@/models/Customer";
import { emitConversationEvent, emitPlatformEvent } from "@/lib/socketEmit";
import {
  cacheCustomerAvatar,
  getCustomerAvatarUrl,
  shouldCacheCustomerAvatar,
} from "@/lib/customerAvatarCache";

const PROFILE_SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000;

function shouldRefreshProfile(customer) {
  if (!customer?.displayName || !customer?.pictureUrl) return true;
  if (!customer?.lastProfileSyncAt) return true;

  const lastSync = new Date(customer.lastProfileSyncAt).getTime();
  if (Number.isNaN(lastSync)) return true;

  return Date.now() - lastSync > PROFILE_SYNC_INTERVAL_MS;
}

function verifyLineSignature(rawBody, signature, channelSecret) {
  const expected = crypto
    .createHmac("SHA256", channelSecret)
    .update(rawBody)
    .digest("base64");

  return expected === signature;
}

async function getLineProfile({ channelAccessToken, source }) {
  const sourceType = source?.type || "";
  const userId = source?.userId || "";

  if (!channelAccessToken || !userId) return null;

  let url = "";

  if (sourceType === "user") {
    url = `https://api.line.me/v2/bot/profile/${userId}`;
  } else if (sourceType === "group" && source?.groupId) {
    url = `https://api.line.me/v2/bot/group/${source.groupId}/member/${userId}`;
  } else if (sourceType === "room" && source?.roomId) {
    url = `https://api.line.me/v2/bot/room/${source.roomId}/member/${userId}`;
  } else {
    return null;
  }

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${channelAccessToken}`,
      },
    });

    if (!res.ok) {
      return null;
    }

    return await res.json();
  } catch (err) {
    console.error("getLineProfile error:", err);
    return null;
  }
}

async function upsertCustomerFromLine({ channelDoc, source, sentAt }) {
  const externalUserId = source?.userId || "";
  if (!externalUserId) return null;

  let customer = await Customer.findOne({
    platform: channelDoc.platform_id,
    channel: channelDoc._id,
    externalUserId,
  });

  if (!customer) {
    customer = await Customer.create({
      platform: channelDoc.platform_id,
      channel: channelDoc._id,
      externalUserId,
      sourceType: source?.type || "user",
      lastMessageAt: sentAt,
    });
  }

  const shouldSyncProfile = shouldRefreshProfile(customer);

  if (shouldSyncProfile) {
    const profile = await getLineProfile({
      channelAccessToken: channelDoc.credentials?.channel_access_token,
      source,
    });

    if (profile) {
      customer = await Customer.findByIdAndUpdate(
        customer._id,
        {
          $set: {
            displayName: profile.displayName || "",
            pictureUrl: profile.pictureUrl || "",
            statusMessage: profile.statusMessage || "",
            lastProfileSyncAt: new Date(),
            lastMessageAt: sentAt,
          },
        },
        { returnDocument: "after" },
      );
    } else {
      customer = await Customer.findByIdAndUpdate(
        customer._id,
        {
          $set: {
            lastMessageAt: sentAt,
          },
        },
        { returnDocument: "after" },
      );
    }
  } else {
    customer = await Customer.findByIdAndUpdate(
      customer._id,
      {
        $set: {
          lastMessageAt: sentAt,
        },
      },
      { returnDocument: "after" },
    );
  }

  if (shouldCacheCustomerAvatar(customer, customer?.pictureUrl)) {
    try {
      const avatarPatch = await cacheCustomerAvatar({
        customer,
        providerPictureUrl: customer.pictureUrl,
      });

      if (avatarPatch?.cachedPictureUrl) {
        customer = await Customer.findByIdAndUpdate(
          customer._id,
          { $set: avatarPatch },
          { returnDocument: "after" },
        );
      }
    } catch (err) {
      console.error("cache LINE customer avatar failed:", err);
    }
  }

  return customer;
}

function isConversationSessionStillActive(conversation) {
  if (!conversation) return false;
  if (conversation.chatSessionStatus !== "active") return false;
  if (!conversation.chatSessionExpiresAt) return false;

  return new Date(conversation.chatSessionExpiresAt).getTime() > Date.now();
}

async function handleTextMessageEvent({ channelDoc, event }) {
  const source = event.source || {};
  const message = event.message || {};

  const externalUserId = source.userId || "";
  const externalRoomId = source.groupId || source.roomId || "";
  const text = message.text || "";
  const sentAt = new Date(event.timestamp || Date.now());

  if (!externalUserId && !externalRoomId) return;

  const customer = await upsertCustomerFromLine({
    channelDoc,
    source,
    sentAt,
  });

  let conversation = await Conversation.findOne({
    platform: channelDoc.platform_id,
    channel: channelDoc._id,
    externalUserId,
    externalRoomId,
    status: { $ne: "closed" },
  });
  const isSessionActive = isConversationSessionStillActive(conversation);
  if (!conversation) {
    conversation = await Conversation.create({
      platform: channelDoc.platform_id,
      channel: channelDoc._id,
      customer: customer?._id || null,
      externalUserId,
      externalRoomId,
      customerName: customer?.displayName || "",
      customerAvatar: getCustomerAvatarUrl(customer),
      status: "queue",
      lastMessageText: text,
      lastMessageAt: sentAt,
      unreadCount: 0,
      lastMessageSenderType: "customer",
      lastMessageDirection: "in",
    });
  } else {
    await Conversation.updateOne(
      { _id: conversation._id },
      {
        $set: {
          ...(customer?._id ? { customer: customer._id } : {}),
          ...(customer?.displayName
            ? { customerName: customer.displayName }
            : {}),
          ...(customer?.pictureUrl
            ? { customerAvatar: getCustomerAvatarUrl(customer) }
            : {}),
        },
      },
    );
  }
  let createdMessage = null;

  try {
    createdMessage = await Message.create({
      conversation: conversation._id,
      platform: channelDoc.platform_id,
      channel: channelDoc._id,
      direction: "in",
      senderType: "customer",
      senderUser: null,
      externalMessageId: message.id || "",
      messageType: "text",
      text,
      rawEvent: event,
      sentAt,
    });
  } catch (err) {
    if (err?.code === 11000) {
      return;
    }
    throw err;
  }

  const updatedConversation = await Conversation.findByIdAndUpdate(
    { _id: conversation._id },
    {
      $set: {
        status: "queue",
        lastMessageText: text,
        lastMessageAt: sentAt,
        lastMessageSenderType: "customer",
        lastMessageDirection: "in",
        ...(customer?.displayName
          ? { customerName: customer.displayName }
          : {}),
        ...(customer?.pictureUrl
          ? { customerAvatar: getCustomerAvatarUrl(customer) }
          : {}),
      },
      $inc: { unreadCount: 1 },
    },
    { returnDocument: "after" },
  );

  const socketMessage = {
    _id: createdMessage._id,
    conversation: createdMessage.conversation,
    platform: createdMessage.platform,
    channel: createdMessage.channel,
    direction: createdMessage.direction,
    senderType: createdMessage.senderType,
    senderUser: null,
    externalMessageId: createdMessage.externalMessageId || "",
    messageType: createdMessage.messageType,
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
    message: socketMessage,
  });

  emitPlatformEvent(
    channelDoc.platform_id,
    "platform:conversation:summary:update",
    {
      platformId: String(channelDoc.platform_id),
      conversation: {
        _id: String(updatedConversation?._id || conversation._id),
        customerName:
          updatedConversation?.customerName ||
          customer?.displayName ||
          conversation.customerName ||
          "",
        customerAvatar:
          updatedConversation?.customerAvatar ||
          getCustomerAvatarUrl(customer) ||
          conversation.customerAvatar ||
          "",
        channelType: channelDoc.type || "line",
        lastMessageText: updatedConversation?.lastMessageText || text,
        lastMessageAt: updatedConversation?.lastMessageAt || sentAt,
        unreadCount: updatedConversation?.unreadCount || 0,
        status: updatedConversation?.status || conversation.status || "queue",
        lastMessageSenderType: "customer",
        lastMessageDirection: "in",
      },
    },
  );
}

async function handleLineWebhook(req, { params }) {
  try {
    await dbConnect();

    const { channelId } = await params;

    const signature = req.headers.get("x-line-signature");
    const rawBody = await req.text();

    if (!signature) {
      return new NextResponse("Missing signature", { status: 400 });
    }

    const channelDoc = await Channel.findById(channelId).lean();

    if (
      !channelDoc ||
      String(channelDoc.type || "").toLowerCase() !== "line" ||
      !channelDoc.credentials?.channel_secret
    ) {
      return new NextResponse("Channel not found", { status: 404 });
    }

    const isValid = verifyLineSignature(
      rawBody,
      signature,
      channelDoc.credentials.channel_secret,
    );

    if (!isValid) {
      return new NextResponse("Invalid signature", { status: 401 });
    }

    const body = JSON.parse(rawBody);

    for (const event of body.events || []) {
      if (event.type === "message" && event.message?.type === "text") {
        await handleTextMessageEvent({ channelDoc, event });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("LINE webhook error:", err);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

export const GET = handleLineWebhook;
export const POST = handleLineWebhook;
