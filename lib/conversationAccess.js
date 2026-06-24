// lib/conversationAccess.js
import { NextResponse } from "next/server";
import mongoose from "mongoose";

import { getAuthSessionFromRequest } from "@/lib/authSession";

export function getUserIdFromPayload(payload) {
  return payload?.sub || payload?.userId || payload?.id || null;
}

export function normalizeObjectId(value) {
  if (!value) return null;

  const raw =
    typeof value === "object" && value !== null && value._id
      ? value._id
      : value;

  return mongoose.Types.ObjectId.isValid(raw) ? String(raw) : null;
}

export function normalizeObjectIdArray(arr = []) {
  if (!Array.isArray(arr)) return [];
  return arr.map(normalizeObjectId).filter(Boolean);
}

export function canAccessConversation(user, conversation) {
  const userPlatformIds = normalizeObjectIdArray(user?.platforms);
  const userChannelIds = normalizeObjectIdArray(user?.channels);

  const conversationPlatformId = normalizeObjectId(conversation?.platform);
  const conversationChannelId = normalizeObjectId(conversation?.channel);

  if (
    !conversationPlatformId ||
    !userPlatformIds.includes(conversationPlatformId)
  ) {
    return false;
  }

  // fallback กันกรณี channels ข้อมูลเก่ายังไม่สะอาด
  if (userChannelIds.length === 0) {
    return true;
  }

  return (
    !!conversationChannelId && userChannelIds.includes(conversationChannelId)
  );
}

export function buildUserSummary(user) {
  if (!user) return null;

  const firstName = user.firstName || "";
  const lastName = user.lastName || "";

  return {
    _id: user._id,
    firstName,
    lastName,
    fullName: `${firstName} ${lastName}`.trim(),
    email: user.email || "",
    imageUrl: user.imageUrl || "",
  };
}

export async function getAuthedUserFromRequest(req) {
  return getAuthSessionFromRequest(req, {
    select:
      "_id firstName lastName email imageUrl isActive platforms channels activeSessionId",
  });
}
