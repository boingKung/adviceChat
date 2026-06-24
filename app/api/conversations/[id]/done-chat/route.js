// app/api/conversations/[id]/done-chat/route.js
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { randomUUID } from "crypto";

import Conversation from "@/models/Conversation";
import Message from "@/models/Message";
import {
  getAuthedUserFromRequest,
  canAccessConversation,
  buildUserSummary,
} from "@/lib/conversationAccess";
import {
  buildSessionResponse,
  buildWaitingSession,
  getConversationWithFreshSession,
} from "@/lib/chatSession";
import { emitConversationEvent, emitPlatformEvent } from "@/lib/socketEmit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getAgentDisplayName(user) {
  return (
    `${user?.firstName || ""} ${user?.lastName || ""}`.trim() ||
    user?.email ||
    "Agent"
  );
}

function mapSystemMessage(message, user) {
  return {
    _id: message._id,
    conversation: message.conversation,
    platform: message.platform,
    channel: message.channel,
    direction: message.direction,
    senderType: message.senderType,
    senderUser: buildUserSummary(user),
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

    const currentSession = buildSessionResponse(conversation, user._id);

    if (currentSession.status === "waiting") {
      return NextResponse.json({
        ok: true,
        session: buildWaitingSession(),
      });
    }

    if (!currentSession.lockedByMe) {
      return NextResponse.json(
        {
          error: "This chat is locked by another agent",
          session: currentSession,
        },
        { status: 409 },
      );
    }

    await Conversation.updateOne(
      { _id: conversation._id },
      {
        $set: {
          status: "done",
          chatSessionStatus: "waiting",
          chatSessionAgent: null,
          chatSessionStartedAt: null,
          chatSessionExpiresAt: null,
          chatSessionLastExtendedAt: null,
        },
      },
    );

    const session = buildWaitingSession();
    const now = new Date();
    const systemMessage = await Message.create({
      conversation: conversation._id,
      platform: conversation.platform,
      channel: conversation.channel,
      direction: "system",
      senderType: "system",
      senderUser: user._id,
      externalMessageId: `system-done-${Date.now()}-${randomUUID()}`,
      messageType: "text",
      eventType: "done_chat",
      text: `Done chat by ${getAgentDisplayName(user)}`,
      isRead: true,
      rawEvent: {
        type: "done_chat",
        userId: String(user._id),
      },
      sentAt: now,
    });

    const responseMessage = mapSystemMessage(systemMessage, user);

    emitConversationEvent(conversation._id, "conversation:session:update", {
      conversationId: String(conversation._id),
      session,
    });

    emitConversationEvent(conversation._id, "conversation:message:new", {
      conversationId: String(conversation._id),
      message: responseMessage,
    });
    emitPlatformEvent(
      conversation.platform,
      "platform:conversation:summary:update",
      {
        platformId: String(conversation.platform),
        conversation: {
          _id: String(conversation._id),
          customerName: conversation.customerName || "",
          customerAvatar: conversation.customerAvatar || "",
          lastMessageText: conversation.lastMessageText || "",
          lastMessageAt: conversation.lastMessageAt || null,
          unreadCount: conversation.unreadCount || 0,
          status: "done",
          lastMessageSenderType:
            conversation.lastMessageSenderType || "customer",
          lastMessageDirection: conversation.lastMessageDirection || "in",
        },
      },
    );

    return NextResponse.json({
      ok: true,
      session,
      message: responseMessage,
    });
  } catch (error) {
    console.error("POST /api/conversations/[id]/done-chat error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
