import { NextResponse } from "next/server";
import mongoose from "mongoose";

import dbConnect, { getMongoDiagnostics } from "@/lib/mongodb";
import Platform from "@/models/Platform";
import Channel from "@/models/Channel";
import Message from "@/models/Message";
import { getAuthSessionFromRequest } from "@/lib/authSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REQUEST_TIMEOUT_MS = 7000;

function getBaseUrl(req) {
  const forwardedProto = req.headers.get("x-forwarded-proto");
  const forwardedHost = req.headers.get("x-forwarded-host");
  const host = forwardedHost || req.headers.get("host") || "";
  const protocol = forwardedProto || req.nextUrl.protocol.replace(":", "");

  if (host) return `${protocol}://${host}`;
  return req.nextUrl.origin;
}

function msSince(startedAt) {
  return Date.now() - startedAt;
}

function stateFromOk(ok, warning = false) {
  if (ok) return "ok";
  if (warning) return "warning";
  return "error";
}

function hasValue(value) {
  return Boolean(String(value || "").trim());
}

async function getAuthUser(req) {
  const { user, response } = await getAuthSessionFromRequest(req, {
    select: "_id isActive platforms channels role activeSessionId",
    populate: { path: "role", select: "name permissions" },
  });

  return response ? null : user;
}

async function fetchJsonWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const startedAt = Date.now();

  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));

    return {
      ok: res.ok,
      status: res.status,
      latencyMs: msSince(startedAt),
      data,
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      latencyMs: msSince(startedAt),
      error:
        error?.name === "AbortError"
          ? `Request timed out after ${REQUEST_TIMEOUT_MS}ms`
          : error?.message || "Request failed",
    };
  } finally {
    clearTimeout(timer);
  }
}

async function checkLineOutbound(channel) {
  const accessToken = channel?.credentials?.channel_access_token || "";

  if (!accessToken) {
    return {
      state: "error",
      label: "Missing token",
      ok: false,
      checked: false,
      message: "LINE channel_access_token is missing.",
    };
  }

  const result = await fetchJsonWithTimeout("https://api.line.me/v2/bot/info", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  return {
    state: stateFromOk(result.ok),
    label: result.ok ? "Token valid" : "Token check failed",
    ok: result.ok,
    checked: true,
    providerStatus: result.status,
    latencyMs: result.latencyMs,
    message:
      result.data?.displayName ||
      result.data?.message ||
      result.error ||
      (result.ok ? "LINE Messaging API is reachable." : "LINE token is invalid."),
  };
}

async function checkFacebookOutbound(channel) {
  const pageAccessToken = channel?.credentials?.page_access_token || "";

  if (!pageAccessToken) {
    return {
      state: "error",
      label: "Missing token",
      ok: false,
      checked: false,
      message: "Facebook page_access_token is missing.",
    };
  }

  const url =
    "https://graph.facebook.com/v25.0/me?fields=id,name&access_token=" +
    encodeURIComponent(pageAccessToken);
  const result = await fetchJsonWithTimeout(url);

  return {
    state: stateFromOk(result.ok),
    label: result.ok ? "Token valid" : "Token check failed",
    ok: result.ok,
    checked: true,
    providerStatus: result.status,
    latencyMs: result.latencyMs,
    message:
      result.data?.name ||
      result.data?.error?.message ||
      result.error ||
      (result.ok
        ? "Facebook Graph API is reachable."
        : "Facebook token is invalid."),
  };
}

async function getLastMessage(channelId, direction) {
  return Message.findOne({
    channel: channelId,
    direction,
  })
    .sort({ sentAt: -1, _id: -1 })
    .select("_id direction messageType text sentAt createdAt rawEvent")
    .lean();
}

async function getMessageMonitor(channelId) {
  const now = Date.now();
  const since1h = new Date(now - 60 * 60 * 1000);
  const since24h = new Date(now - 24 * 60 * 60 * 1000);

  const [
    inbound1h,
    outbound1h,
    inbound24h,
    outbound24h,
    latestInbound,
    latestOutbound,
    latestAny,
  ] = await Promise.all([
    Message.countDocuments({
      channel: channelId,
      direction: "in",
      sentAt: { $gte: since1h },
    }),
    Message.countDocuments({
      channel: channelId,
      direction: "out",
      sentAt: { $gte: since1h },
    }),
    Message.countDocuments({
      channel: channelId,
      direction: "in",
      sentAt: { $gte: since24h },
    }),
    Message.countDocuments({
      channel: channelId,
      direction: "out",
      sentAt: { $gte: since24h },
    }),
    getLastMessage(channelId, "in"),
    getLastMessage(channelId, "out"),
    Message.findOne({
      channel: channelId,
      direction: { $in: ["in", "out"] },
    })
      .sort({ sentAt: -1, _id: -1 })
      .select("_id direction messageType text sentAt createdAt rawEvent")
      .lean(),
  ]);

  return {
    inbound1h,
    outbound1h,
    inbound24h,
    outbound24h,
    latestInbound: summarizeMessage(latestInbound),
    latestOutbound: summarizeMessage(latestOutbound),
    latestAny: summarizeMessage(latestAny),
  };
}

function summarizeMessage(message) {
  if (!message) return null;

  return {
    id: String(message._id),
    direction: message.direction || "",
    messageType: message.messageType || "",
    preview: String(message.text || "").slice(0, 80),
    sentAt: message.sentAt || null,
    createdAt: message.createdAt || null,
  };
}

function getInboundStatus({ channel, baseUrl, lastInbound }) {
  const type = String(channel.type || "").toLowerCase();
  const credentials = channel.credentials || {};
  const webhookUrl = `${baseUrl}/api/webhook/${type}/${channel._id}`;

  if (type === "line") {
    const hasSecret = hasValue(credentials.channel_secret);

    return {
      state: stateFromOk(hasSecret, true),
      label: hasSecret ? "Ready for signed requests" : "Missing channel secret",
      ok: hasSecret,
      webhookUrl,
      method: "POST",
      requiredHeaders: ["x-line-signature"],
      lastInbound: lastInbound || null,
      message: lastInbound
        ? "Inbound webhook has accepted at least one LINE event."
        : "No accepted inbound LINE message found yet.",
    };
  }

  const hasVerifyToken = hasValue(credentials.verify_token);
  const hasAppSecret = hasValue(credentials.app_secret);

  return {
    state: stateFromOk(hasVerifyToken, true),
    label: hasVerifyToken ? "Ready for verify and events" : "Missing verify token",
    ok: hasVerifyToken,
    webhookUrl,
    method: "GET verify / POST events",
    requiredHeaders: hasAppSecret ? ["x-hub-signature-256"] : [],
    lastInbound: lastInbound || null,
    message: lastInbound
      ? "Inbound webhook has accepted at least one Facebook event."
      : "No accepted inbound Facebook message found yet.",
  };
}

function getCredentialStatus(channel) {
  const type = String(channel.type || "").toLowerCase();
  const credentials = channel.credentials || {};

  if (type === "line") {
    return {
      channelSecret: hasValue(credentials.channel_secret),
      channelAccessToken: hasValue(credentials.channel_access_token),
    };
  }

  return {
    pageId: hasValue(credentials.page_id),
    pageAccessToken: hasValue(credentials.page_access_token),
    appSecret: hasValue(credentials.app_secret),
    verifyToken: hasValue(credentials.verify_token),
  };
}

async function buildChannelStatus(channel, platform, baseUrl) {
  const type = String(channel.type || "").toLowerCase();
  const messageMonitor = await getMessageMonitor(channel._id);

  const outbound =
    type === "line"
      ? await checkLineOutbound(channel)
      : await checkFacebookOutbound(channel);

  const inbound = getInboundStatus({
    channel,
    baseUrl,
    lastInbound: messageMonitor.latestInbound,
  });

  return {
    id: String(channel._id),
    name: channel.name || type.toUpperCase(),
    type,
    active: channel.isActive !== false,
    platform: {
      id: String(platform._id),
      name: platform.name || "",
      active: platform.isActive !== false,
    },
    messages: messageMonitor,
    credentials: getCredentialStatus(channel),
    inbound,
    outbound: {
      ...outbound,
      lastOutbound: messageMonitor.latestOutbound,
    },
  };
}

export async function GET(req) {
  const startedAt = Date.now();
  const baseUrl = getBaseUrl(req);
  let database = null;

  try {
    const dbStartedAt = Date.now();
    await dbConnect();

    database = {
      state: "ok",
      connected: true,
      latencyMs: msSince(dbStartedAt),
      host: mongoose.connection.host || "",
      dbName: mongoose.connection.name || "",
      readyState: mongoose.connection.readyState,
      diagnostics: getMongoDiagnostics(),
    };
  } catch (error) {
    return NextResponse.json(
      {
        generatedAt: new Date().toISOString(),
        baseUrl,
        database: {
          state: "error",
          connected: false,
          message: error?.message || "MongoDB connection failed",
          name: error?.name || "MongoError",
          diagnostics: getMongoDiagnostics(),
        },
        app: {
          state: "warning",
          nodeEnv: process.env.NODE_ENV || "",
          socketServer: Boolean(global._io),
        },
        platforms: [],
        channels: [],
      },
      { status: 200 },
    );
  }

  const user = await getAuthUser(req);
  if (!user || user.isActive === false) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const permissions = user?.role?.permissions || [];
  const canViewStatus =
    permissions.includes("dashboard.view") ||
    permissions.includes("live_chat") ||
    permissions.includes("chat.view") ||
    permissions.includes("user.manage") ||
    permissions.includes("platform.manage");

  if (!canViewStatus) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const allowedPlatformIds = (user.platforms || [])
    .map((item) => String(item?._id || item))
    .filter((id) => mongoose.Types.ObjectId.isValid(id))
    .map((id) => new mongoose.Types.ObjectId(id));
  const allowedChannelIds = (user.channels || [])
    .map((item) => String(item || "").toLowerCase())
    .filter((item) => ["line", "facebook"].includes(item));

  if (!allowedPlatformIds.length) {
    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      latencyMs: msSince(startedAt),
      baseUrl,
      database,
      app: {
        state: global._io ? "ok" : "warning",
        nodeEnv: process.env.NODE_ENV || "",
        socketServer: Boolean(global._io),
        socketClients: global._io?.sockets?.sockets?.size || 0,
      },
      summary: {
        platforms: 0,
        channels: 0,
        inboundOk: 0,
        outboundOk: 0,
        inboundMessages1h: 0,
        outboundMessages1h: 0,
        inboundMessages24h: 0,
        outboundMessages24h: 0,
        warningOrError: 0,
      },
      platforms: [],
      channels: [],
    });
  }

  const platformFilter = {
    isActive: true,
    _id: { $in: allowedPlatformIds },
  };

  const platforms = await Platform.find(platformFilter).sort({ name: 1 }).lean();
  const platformIds = platforms.map((platform) => platform._id);

  const channelFilter = {
    platform_id: { $in: platformIds },
    isActive: true,
    ...(allowedChannelIds.length ? { type: { $in: allowedChannelIds } } : {}),
  };

  const channels = await Channel.find(channelFilter)
    .sort({ type: 1, name: 1 })
    .lean();
  const platformMap = new Map(
    platforms.map((platform) => [String(platform._id), platform]),
  );

  const channelStatuses = await Promise.all(
    channels.map((channel) =>
      buildChannelStatus(
        channel,
        platformMap.get(String(channel.platform_id)) || {
          _id: channel.platform_id,
          name: "",
          isActive: true,
        },
        baseUrl,
      ),
    ),
  );

  const totalChannels = channelStatuses.length;
  const inboundOk = channelStatuses.filter((item) => item.inbound.ok).length;
  const outboundOk = channelStatuses.filter((item) => item.outbound.ok).length;
  const inboundMessages1h = channelStatuses.reduce(
    (sum, item) => sum + Number(item.messages?.inbound1h || 0),
    0,
  );
  const outboundMessages1h = channelStatuses.reduce(
    (sum, item) => sum + Number(item.messages?.outbound1h || 0),
    0,
  );
  const inboundMessages24h = channelStatuses.reduce(
    (sum, item) => sum + Number(item.messages?.inbound24h || 0),
    0,
  );
  const outboundMessages24h = channelStatuses.reduce(
    (sum, item) => sum + Number(item.messages?.outbound24h || 0),
    0,
  );

  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    latencyMs: msSince(startedAt),
    baseUrl,
    database,
    app: {
      state: global._io ? "ok" : "warning",
      nodeEnv: process.env.NODE_ENV || "",
      socketServer: Boolean(global._io),
      socketClients: global._io?.sockets?.sockets?.size || 0,
    },
    summary: {
      platforms: platforms.length,
      channels: totalChannels,
      inboundOk,
      outboundOk,
      inboundMessages1h,
      outboundMessages1h,
      inboundMessages24h,
      outboundMessages24h,
      warningOrError:
        totalChannels * 2 - inboundOk - outboundOk + (database.connected ? 0 : 1),
    },
    platforms: platforms.map((platform) => ({
      id: String(platform._id),
      name: platform.name || "",
      active: platform.isActive !== false,
    })),
    channels: channelStatuses,
  });
}
