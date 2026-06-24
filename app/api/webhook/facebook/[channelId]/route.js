// app/api/webhook/facebook/[channelId]/route.js
import crypto from "crypto";
import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";

import Channel from "@/models/Channel";
import Conversation from "@/models/Conversation";
import Message from "@/models/Message";
import Customer from "@/models/Customer";

import { emitConversationEvent, emitPlatformEvent } from "@/lib/socketEmit";
import {
  cacheCustomerAvatar,
  getCustomerAvatarUrl,
  shouldCacheCustomerAvatar,
} from "@/lib/customerAvatarCache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PROFILE_SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000;

function shouldRefreshProfile(customer) {
  if (!customer?.displayName || !customer?.pictureUrl) return true;
  if (!customer?.lastProfileSyncAt) return true;

  const lastSync = new Date(customer.lastProfileSyncAt).getTime();
  if (Number.isNaN(lastSync)) return true;

  return Date.now() - lastSync > PROFILE_SYNC_INTERVAL_MS;
}

function verifyFacebookSignature(rawBody, signatureHeader, appSecret) {
  if (!signatureHeader || !appSecret) return false;

  // รูปแบบ: sha256=....
  const expected = crypto
    .createHmac("sha256", appSecret)
    .update(rawBody, "utf8")
    .digest("hex");

  const received = String(signatureHeader || "").replace(/^sha256=/, "");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, "utf8"),
      Buffer.from(received, "utf8"),
    );
  } catch {
    return false;
  }
}

function buildMessageSummary(doc) {
  return {
    _id: String(doc._id),
    conversation: String(doc.conversation),
    platform: String(doc.platform),
    channel: String(doc.channel),
    direction: doc.direction,
    senderType: doc.senderType,
    senderUser: doc.senderUser || null,
    externalMessageId: doc.externalMessageId || "",
    messageType: doc.messageType || "text",
    text: doc.text || "",
    mediaUrl: doc.mediaUrl || "",
    fileName: doc.fileName || "",
    mimeType: doc.mimeType || "",
    isRead: !!doc.isRead,
    sentAt: doc.sentAt,
    createdAt: doc.createdAt,
  };
}

function buildConversationSummary(conversation) {
  return {
    _id: String(conversation._id),
    platform: String(conversation.platform),
    channel: String(conversation.channel),
    customer: conversation.customer ? String(conversation.customer) : null,
    customerName: conversation.customerName || "",
    customerAvatar: conversation.customerAvatar || "",
    externalUserId: conversation.externalUserId || "",
    externalRoomId: conversation.externalRoomId || "",
    status: conversation.status || "queue",
    unreadCount: Number(conversation.unreadCount || 0),
    lastMessageText: conversation.lastMessageText || "",
    lastMessageAt: conversation.lastMessageAt || null,
    channelType: "facebook",
    lastMessageSenderType: conversation.lastMessageSenderType || "",
    lastMessageDirection: conversation.lastMessageDirection || "",
  };
}

async function upsertCustomerFromFacebook({ channelDoc, senderId, sentAt }) {
  let customer = await Customer.findOne({
    platform: channelDoc.platform_id,
    channel: channelDoc._id,
    externalUserId: senderId,
  });

  if (!customer) {
    customer = await Customer.create({
      platform: channelDoc.platform_id,
      channel: channelDoc._id,
      externalUserId: senderId,
      sourceType: "facebook_user",
      lastMessageAt: sentAt,
      displayName: "",
      pictureUrl: "",
    });
  }

  const shouldSyncProfile = shouldRefreshProfile(customer);

  if (shouldSyncProfile) {
    const profile = await getFacebookProfile({
      pageAccessToken: channelDoc.credentials?.page_access_token,
      senderId,
    });

    if (profile) {
      const fullName =
        `${profile.first_name || ""} ${profile.last_name || ""}`.trim();

      customer = await Customer.findByIdAndUpdate(
        customer._id,
        {
          $set: {
            displayName: fullName || senderId,
            pictureUrl: profile.profile_pic || "",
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
      console.error("cache Facebook customer avatar failed:", err);
    }
  }

  return customer;
}

async function getFacebookProfile({ pageAccessToken, senderId }) {
  if (!pageAccessToken || !senderId) return null;

  try {
    const url =
      `https://graph.facebook.com/v24.0/${senderId}` +
      `?fields=first_name,last_name,profile_pic` +
      `&access_token=${encodeURIComponent(pageAccessToken)}`;

    const res = await fetch(url, {
      method: "GET",
      cache: "no-store",
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      console.error("getFacebookProfile failed:", data);
      return null;
    }

    return data;
  } catch (err) {
    console.error("getFacebookProfile error:", err);
    return null;
  }
}

async function handleMessagingEvent({ channelDoc, messagingEvent }) {
  const senderId = messagingEvent?.sender?.id || "";
  const pageId = messagingEvent?.recipient?.id || "";
  const sentAt = messagingEvent?.timestamp
    ? new Date(messagingEvent.timestamp)
    : new Date();

  if (!senderId || !pageId) return;

  const message = messagingEvent?.message || {};
  const text = message?.text || "";
  const attachments = Array.isArray(message?.attachments)
    ? message.attachments
    : [];

  if (!text && attachments.length === 0) return;
  const firstAttachment = attachments[0] || null;
  const attachmentType = firstAttachment?.type || "";
  const attachmentUrl = firstAttachment?.payload?.url || "";

  const customer = await upsertCustomerFromFacebook({
    channelDoc,
    senderId,
    sentAt,
  });

  let conversation = await Conversation.findOne({
    platform: channelDoc.platform_id,
    channel: channelDoc._id,
    externalUserId: senderId,
    status: { $ne: "closed" },
  });

  const previewText =
    text ||
    (attachmentType === "image"
      ? "[รูปภาพ]"
      : attachmentType
        ? `[${attachmentType}]`
        : "[ข้อความ]");

  if (!conversation) {
    conversation = await Conversation.create({
      platform: channelDoc.platform_id,
      channel: channelDoc._id,
      customer: customer?._id || null,
      externalUserId: senderId,
      externalRoomId: "",
      customerName: customer?.displayName || senderId,
      customerAvatar: getCustomerAvatarUrl(customer),
      status: "queue",
      unreadCount: 0,
      lastMessageText: previewText,
      lastMessageAt: sentAt,
      lastMessageSenderType: "customer",
      lastMessageDirection: "in",
    });
  } else {
    conversation = await Conversation.findByIdAndUpdate(
      conversation._id,
      {
        $set: {
          ...(customer?._id ? { customer: customer._id } : {}),
          customerName: customer?.displayName || senderId,
          customerAvatar: getCustomerAvatarUrl(customer),
        },
      },
      { returnDocument: "after" },
    );
  }

  const externalMessageId = message?.mid || "";
  const messageType = text ? "text" : attachmentType || "attachment";

  const writeResult = await Message.updateOne(
    {
      channel: channelDoc._id,
      externalMessageId,
    },
    {
      $setOnInsert: {
        conversation: conversation._id,
        platform: channelDoc.platform_id,
        channel: channelDoc._id,
        direction: "in",
        senderType: "customer",
        senderUser: null,
        externalMessageId,
        messageType,
        text: text || "",
        mediaUrl: attachmentUrl || "",
        rawEvent: messagingEvent,
        sentAt,
      },
    },
    { upsert: true },
  );

  const inserted = writeResult.upsertedCount > 0 || writeResult.upsertedId;
  if (!inserted) return;

  const updatedConversation = await Conversation.findByIdAndUpdate(
    conversation._id,
    {
      $set: {
        lastMessageText: previewText,
        lastMessageAt: sentAt,
        lastMessageSenderType: "customer",
        lastMessageDirection: "in",
        customerName: customer?.displayName || senderId,
        customerAvatar: getCustomerAvatarUrl(customer),
        status: "queue",
      },
      $inc: { unreadCount: 1 },
    },
    { returnDocument: "after" },
  );

  const createdMessage = await Message.findOne({
    channel: channelDoc._id,
    externalMessageId,
  }).lean();

  if (createdMessage) {
    emitConversationEvent(updatedConversation._id, "conversation:message:new", {
      conversationId: String(updatedConversation._id),
      message: buildMessageSummary(createdMessage),
    });
  }

  emitPlatformEvent(
    channelDoc.platform_id,
    "platform:conversation:summary:update",
    {
      platformId: String(channelDoc.platform_id),
      conversation: buildConversationSummary(updatedConversation),
    },
  );
}

// GET สำหรับ verify webhook
export async function GET(req, { params }) {
  await dbConnect();

  const { channelId } = await params;
  const url = new URL(req.url);

  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  const channelDoc = await Channel.findById(channelId).lean();

  if (
    !channelDoc ||
    !["facebook", "messenger"].includes(
      String(channelDoc.type || "").toLowerCase(),
    )
  ) {
    return new NextResponse("Channel not found", { status: 404 });
  }

  const verifyToken = channelDoc.credentials?.verify_token || "";

  if (mode === "subscribe" && token === verifyToken) {
    return new NextResponse(challenge || "OK", { status: 200 });
  }

  return new NextResponse("Forbidden", { status: 403 });
}

// POST รับ event จริง
export async function POST(req, { params }) {
  try {
    await dbConnect();

    const { channelId } = await params;
    const rawBody = await req.text();

    const channelDoc = await Channel.findById(channelId).lean();

    if (
      !channelDoc ||
      !["facebook", "messenger"].includes(
        String(channelDoc.type || "").toLowerCase(),
      )
    ) {
      return new NextResponse("Channel not found", { status: 404 });
    }

    const signature = req.headers.get("x-hub-signature-256");
    const appSecret = channelDoc.credentials?.app_secret || "";

    if (appSecret) {
      const valid = verifyFacebookSignature(rawBody, signature, appSecret);
      if (!valid) {
        return new NextResponse("Invalid signature", { status: 401 });
      }
    }

    const body = JSON.parse(rawBody);
    // debugWebhook("raw body : ", body);

    if (body.object !== "page") {
      return NextResponse.json({ ok: true });
    }

    for (const entry of body.entry || []) {
      // debugWebhook("entry", entry);
      for (const messagingEvent of entry.messaging || []) {
        // debugWebhook("entry", entry);
        if (messagingEvent?.message?.is_echo) {
          continue; // กันข้อความ echo ของเพจเอง
        }

        if (messagingEvent?.message) {
          await handleMessagingEvent({
            channelDoc,
            messagingEvent,
          });
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Facebook webhook error:", err);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
