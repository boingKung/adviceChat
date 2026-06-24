import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import dbConnect from "@/lib/mongodb";
import User from "@/models/User";

export const SESSION_REPLACED_REASON = "session_replaced";
export const SESSION_REPLACED_MESSAGE =
  "มีการเข้าสู่ระบบซ้อน กรุณาเข้าสู่ระบบใหม่";

export function getUserIdFromPayload(payload) {
  return payload?.sub || payload?.userId || payload?.id || null;
}

export function getTokenFromRequest(req) {
  return req.cookies.get("token")?.value || "";
}

export function verifyAuthToken(token) {
  if (!token) return null;

  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return null;
  }
}

export function buildUnauthorizedResponse(
  reason = "unauthorized",
  message = "Unauthorized",
) {
  return NextResponse.json(
    {
      error: message,
      message,
      reason,
    },
    { status: 401 },
  );
}

export function isSessionCurrent(payload, user) {
  const tokenSessionId = String(payload?.sid || "");
  const activeSessionId = String(user?.activeSessionId || "");

  if (!tokenSessionId) return false;
  if (!activeSessionId) return false;

  return tokenSessionId === activeSessionId;
}

export async function getAuthSessionFromRequest(
  req,
  {
    select = "_id firstName lastName email imageUrl isActive activeSessionId",
    populate = null,
    requireCurrentSession = true,
  } = {},
) {
  const token = getTokenFromRequest(req);
  if (!token) {
    return {
      response: buildUnauthorizedResponse("missing_token", "Unauthorized"),
    };
  }

  const payload = verifyAuthToken(token);
  if (!payload) {
    return {
      response: buildUnauthorizedResponse("invalid_token", "Invalid token"),
    };
  }

  const userId = getUserIdFromPayload(payload);
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    return {
      response: buildUnauthorizedResponse("unauthorized", "Unauthorized"),
    };
  }

  await dbConnect();

  let query = User.findById(userId).select(select);
  if (populate) {
    const items = Array.isArray(populate) ? populate : [populate];
    for (const item of items) {
      query = query.populate(item);
    }
  }

  const user = await query.lean();

  if (!user || user.isActive === false) {
    return {
      response: buildUnauthorizedResponse(
        "user_inactive",
        "User not found or inactive",
      ),
    };
  }

  if (requireCurrentSession && !isSessionCurrent(payload, user)) {
    return {
      response: buildUnauthorizedResponse(
        SESSION_REPLACED_REASON,
        SESSION_REPLACED_MESSAGE,
      ),
      reason: SESSION_REPLACED_REASON,
      payload,
      user,
    };
  }

  return {
    payload,
    token,
    user,
    sessionId: String(payload?.sid || ""),
  };
}

export function appendSessionReplacedLoginUrl(path = "/login") {
  return `${path}?reason=${SESSION_REPLACED_REASON}`;
}
