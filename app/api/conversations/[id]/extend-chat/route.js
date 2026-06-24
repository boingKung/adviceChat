// app/api/conversations/[id]/extend-chat/route.js
import { NextResponse } from "next/server";
import mongoose from "mongoose";

import Conversation from "@/models/Conversation";
import {
  getAuthedUserFromRequest,
  canAccessConversation,
} from "@/lib/conversationAccess";
import {
  CHAT_SESSION_MINUTES,
  addMinutes,
  buildSessionResponse,
  getConversationWithFreshSession,
} from "@/lib/chatSession";
import { emitConversationEvent } from "@/lib/socketEmit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

    if (currentSession.status !== "active" || !currentSession.lockedByMe) {
      return NextResponse.json(
        {
          error: "You cannot extend this chat session",
          session: currentSession,
        },
        { status: 409 },
      );
    }

    const base =
      conversation.chatSessionExpiresAt &&
      new Date(conversation.chatSessionExpiresAt).getTime() > Date.now()
        ? new Date(conversation.chatSessionExpiresAt)
        : new Date();

    const nextExpiresAt = addMinutes(base, CHAT_SESSION_MINUTES);
    const now = new Date();

    await Conversation.updateOne(
      { _id: conversation._id },
      {
        $set: {
          chatSessionExpiresAt: nextExpiresAt,
          chatSessionLastExtendedAt: now,
        },
      },
    );

    const nextConversation = {
      ...conversation,
      chatSessionExpiresAt: nextExpiresAt,
      chatSessionLastExtendedAt: now,
    };

    const session = buildSessionResponse(nextConversation, user._id);

    emitConversationEvent(conversation._id, "conversation:session:update", {
      conversationId: String(conversation._id),
      session,
    });

    return NextResponse.json({
      ok: true,
      session,
    });
  } catch (error) {
    console.error("POST /api/conversations/[id]/extend-chat error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
