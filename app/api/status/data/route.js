import { NextResponse } from "next/server";
import mongoose from "mongoose";

import dbConnect from "@/lib/mongodb";
import User from "@/models/User";
import Platform from "@/models/Platform";
import Channel from "@/models/Channel";
import Message from "@/models/Message";
import { getAuthSessionFromRequest } from "@/lib/authSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WINDOW_DAYS = 3;
const MAX_LIMIT = 300;

async function getAuthUser(req) {
  const { user, response } = await getAuthSessionFromRequest(req, {
    select: "_id isActive platforms channels role activeSessionId",
    populate: { path: "role", select: "name permissions" },
  });

  return response ? null : user;
}

function hasStatusPermission(user) {
  const permissions = user?.role?.permissions || [];

  return (
    permissions.includes("dashboard.view") ||
    permissions.includes("live_chat") ||
    permissions.includes("chat.view") ||
    permissions.includes("user.manage") ||
    permissions.includes("platform.manage")
  );
}

function toObjectId(value) {
  const id = String(value || "");
  return mongoose.Types.ObjectId.isValid(id)
    ? new mongoose.Types.ObjectId(id)
    : null;
}

function parseDate(value, fallback) {
  const date = value ? new Date(value) : fallback;
  return Number.isNaN(date.getTime()) ? fallback : date;
}

function formatUserName(user) {
  const fullName = `${user?.firstName || ""} ${user?.lastName || ""}`.trim();
  return fullName || user?.email || "";
}

function serializeMessage(message) {
  const platform = message.platform || {};
  const channel = message.channel || {};
  const senderUser = message.senderUser || null;

  return {
    id: String(message._id),
    conversationId: message.conversation ? String(message.conversation) : "",
    platform: {
      id: platform?._id ? String(platform._id) : "",
      name: platform?.name || "",
    },
    channel: {
      id: channel?._id ? String(channel._id) : "",
      name: channel?.name || "",
      type: channel?.type || "",
    },
    direction: message.direction || "",
    senderType: message.senderType || "",
    senderUser: senderUser?._id
      ? {
          id: String(senderUser._id),
          name: formatUserName(senderUser),
          email: senderUser.email || "",
        }
      : null,
    externalMessageId: message.externalMessageId || "",
    messageType: message.messageType || "",
    text: message.text || "",
    mediaUrl: message.mediaUrl || "",
    sentAt: message.sentAt || null,
    createdAt: message.createdAt || null,
  };
}

async function getAllowedScope(user) {
  const allowedPlatformIds = (user.platforms || [])
    .map((item) => toObjectId(item?._id || item))
    .filter(Boolean);
  const allowedChannelTypes = (user.channels || [])
    .map((item) => String(item || "").toLowerCase())
    .filter((item) => ["line", "facebook"].includes(item));

  if (!allowedPlatformIds.length) {
    return {
      platforms: [],
      channels: [],
      platformIds: [],
      channelIds: [],
      users: [],
    };
  }

  const platforms = await Platform.find({
    _id: { $in: allowedPlatformIds },
    isActive: true,
  })
    .sort({ name: 1 })
    .lean();

  const platformIds = platforms.map((platform) => platform._id);
  const channelQuery = {
    platform_id: { $in: platformIds },
    isActive: true,
  };

  if (allowedChannelTypes.length) {
    channelQuery.type = { $in: allowedChannelTypes };
  }

  const channels = await Channel.find(channelQuery)
    .sort({ type: 1, name: 1 })
    .lean();
  const channelIds = channels.map((channel) => channel._id);
  const users = await User.find({
    isActive: true,
    platforms: { $in: platformIds },
  })
    .select("_id firstName lastName email")
    .sort({ firstName: 1, lastName: 1, email: 1 })
    .lean();

  return {
    platforms,
    channels,
    users,
    platformIds,
    channelIds,
  };
}

function buildFilter({ searchParams, scope }) {
  const query = {
    platform: { $in: scope.platformIds },
    channel: { $in: scope.channelIds },
  };

  const platformId = toObjectId(searchParams.get("platformId"));
  const channelId = toObjectId(searchParams.get("channelId"));
  const userId = toObjectId(searchParams.get("userId"));
  const direction = String(searchParams.get("direction") || "all");

  if (platformId && scope.platformIds.some((id) => id.equals(platformId))) {
    query.platform = platformId;
  }

  if (channelId && scope.channelIds.some((id) => id.equals(channelId))) {
    query.channel = channelId;
  }

  if (userId) {
    query.senderUser = userId;
  }

  if (["in", "out", "system"].includes(direction)) {
    query.direction = direction;
  }

  return query;
}

export async function GET(req) {
  try {
    await dbConnect();

    const user = await getAuthUser(req);
    if (!user || user.isActive === false) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasStatusPermission(user)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = req.nextUrl;
    const limit = Math.min(
      Math.max(Number(searchParams.get("limit") || 100), 1),
      MAX_LIMIT,
    );
    const cursorEnd = parseDate(searchParams.get("cursorEnd"), new Date());
    const windowStart = new Date(
      cursorEnd.getTime() - WINDOW_DAYS * 24 * 60 * 60 * 1000,
    );

    const scope = await getAllowedScope(user);

    if (!scope.platformIds.length || !scope.channelIds.length) {
      return NextResponse.json({
        window: {
          start: windowStart.toISOString(),
          end: cursorEnd.toISOString(),
          days: WINDOW_DAYS,
        },
        totalMatching: 0,
        windowCount: 0,
        hasOlder: false,
        rows: [],
        options: {
          platforms: [],
          channels: [],
          users: [],
        },
      });
    }

    const baseQuery = buildFilter({ searchParams, scope });
    const windowQuery = {
      ...baseQuery,
      sentAt: {
        $gte: windowStart,
        $lt: cursorEnd,
      },
    };
    const olderQuery = {
      ...baseQuery,
      sentAt: {
        $lt: windowStart,
      },
    };

    const [totalMatching, windowCount, olderCount, messages] =
      await Promise.all([
        Message.countDocuments(baseQuery),
        Message.countDocuments(windowQuery),
        Message.countDocuments(olderQuery),
        Message.find(windowQuery)
          .sort({ sentAt: -1, _id: -1 })
          .limit(limit)
          .populate("platform", "name")
          .populate("channel", "name type")
          .populate("senderUser", "firstName lastName email")
          .lean(),
      ]);

    return NextResponse.json({
      window: {
        start: windowStart.toISOString(),
        end: cursorEnd.toISOString(),
        days: WINDOW_DAYS,
      },
      totalMatching,
      windowCount,
      returnedCount: messages.length,
      limit,
      hasOlder: olderCount > 0,
      nextCursorEnd: windowStart.toISOString(),
      rows: messages.map(serializeMessage),
      options: {
        platforms: scope.platforms.map((platform) => ({
          id: String(platform._id),
          name: platform.name || "",
        })),
        channels: scope.channels.map((channel) => ({
          id: String(channel._id),
          platformId: String(channel.platform_id),
          name: channel.name || channel.type || "",
          type: channel.type || "",
        })),
        users: scope.users.map((item) => ({
          id: String(item._id),
          name: formatUserName(item),
          email: item.email || "",
        })),
      },
    });
  } catch (error) {
    console.error("GET /api/status/data error:", error);
    return NextResponse.json(
      {
        error: "Load data failed",
        detail: error?.message || "Unknown error",
      },
      { status: 500 },
    );
  }
}
