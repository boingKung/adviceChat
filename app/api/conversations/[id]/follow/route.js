import { NextResponse } from "next/server";
import mongoose from "mongoose";

import dbConnect from "@/lib/mongodb";
import Conversation from "@/models/Conversation";
import {
  canAccessConversation,
  getAuthedUserFromRequest,
} from "@/lib/conversationAccess";
import { emitPlatformEvent } from "@/lib/socketEmit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function includesUser(followers = [], userId) {
  return followers.some((item) => {
    const raw =
      typeof item === "object" && item !== null && item._id ? item._id : item;

    return String(raw) === String(userId);
  });
}

export async function PATCH(req, context) {
  try {
    await dbConnect();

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
    const following = Boolean(body?.following);

    const conversation = await Conversation.findById(conversationId).lean();
    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    if (!canAccessConversation(user, conversation)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const userObjectId = new mongoose.Types.ObjectId(String(user._id));
    const update = following
      ? { $addToSet: { followers: userObjectId } }
      : { $pull: { followers: { $in: [userObjectId, String(user._id)] } } };

    await Conversation.collection.updateOne(
      { _id: conversation._id },
      update,
    );

    const updatedConversation = await Conversation.collection.findOne(
      { _id: conversation._id },
      { projection: { followers: 1 } },
    );

    const isFollowing = includesUser(
      updatedConversation?.followers,
      userObjectId,
    );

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
          status: conversation.status || "queue",
          lastMessageSenderType:
            conversation.lastMessageSenderType || "customer",
          lastMessageDirection: conversation.lastMessageDirection || "in",
          isFollowing,
        },
      },
    );

    return NextResponse.json({
      ok: true,
      isFollowing,
    });
  } catch (error) {
    console.error("PATCH /api/conversations/[id]/follow error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
