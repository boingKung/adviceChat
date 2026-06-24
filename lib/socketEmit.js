// lib/socketEmit.js
const SOCKET_DEBUG =
  process.env.SOCKET_DEBUG === "1" || process.env.NODE_ENV !== "production";
const REALTIME_DEBUG_LOG = process.env.REALTIME_DEBUG_LOG !== "0";
const MAX_REALTIME_DEBUG_LOGS = 300;

function appendRealtimeDebugLog(entry) {
  if (!REALTIME_DEBUG_LOG) return null;

  const log = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    createdAt: new Date().toISOString(),
    ...entry,
  };
  const logs = global._realtimeDebugLogs || [];
  global._realtimeDebugLogs = [log, ...logs].slice(0, MAX_REALTIME_DEBUG_LOGS);

  try {
    global._io?.to("debug:realtime").emit("debug:realtime-log:new", log);
  } catch (err) {
    if (SOCKET_DEBUG) console.error("[debug:realtime-log:emit-failed]", err);
  }

  return log;
}

function logEmit(eventName, roomName, io, payload) {
  const room = io?.sockets?.adapter?.rooms?.get(roomName);
  const details = {
    eventName,
    roomName,
    roomSize: room?.size || 0,
    hasIo: Boolean(io),
    payloadKeys: payload ? Object.keys(payload) : [],
  };

  appendRealtimeDebugLog({
    source: "socketEmit",
    type: "socket:emit",
    level: details.roomSize > 0 ? "info" : "warning",
    eventName,
    roomName,
    roomSize: details.roomSize,
    message:
      details.roomSize > 0
        ? "Socket event emitted to room"
        : "Socket event emitted but room has no connected clients",
    details,
  });

  if (SOCKET_DEBUG) console.log("[socket:emit]", details);
}

function logEmitSkip(eventName, roomName, details) {
  appendRealtimeDebugLog({
    source: "socketEmit",
    type: "socket:emit:skip",
    level: "error",
    eventName,
    roomName,
    roomSize: 0,
    message: "Socket event was skipped before emit",
    details,
  });

  if (SOCKET_DEBUG) {
    console.log("[socket:emit:skip]", {
      eventName,
      roomName,
      ...details,
    });
  }
}

export function addRealtimeDebugLog(entry) {
  return appendRealtimeDebugLog(entry);
}

export function getRealtimeDebugLogs() {
  return global._realtimeDebugLogs || [];
}

export function clearRealtimeDebugLogs() {
  global._realtimeDebugLogs = [];
  appendRealtimeDebugLog({
    source: "debug",
    type: "debug:clear",
    level: "info",
    message: "Realtime debug logs cleared",
  });
}

export function emitConversationEvent(conversationId, eventName, payload = {}) {
  const io = global._io;
  const roomName = `conversation:${conversationId}`;

  if (!io || !conversationId) {
    logEmitSkip(eventName, roomName, {
      hasIo: Boolean(io),
      hasConversationId: Boolean(conversationId),
    });
    return;
  }

  logEmit(eventName, roomName, io, payload);
  io.to(roomName).emit(eventName, payload);
}

export function emitPlatformEvent(platformId, eventName, payload = {}) {
  const io = global._io;
  const roomName = `platform:${platformId}`;

  if (!io || !platformId) {
    logEmitSkip(eventName, roomName, {
      hasIo: Boolean(io),
      hasPlatformId: Boolean(platformId),
    });
    return;
  }

  logEmit(eventName, roomName, io, payload);
  io.to(roomName).emit(eventName, payload);
}
