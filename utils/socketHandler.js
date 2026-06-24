// utils/socketHandler.js
const jwt = require("jsonwebtoken");
const cookie = require("cookie");
const { appendRealtimeDebugLog } = require("./realtimeDebugLog");

const SOCKET_DEBUG =
  process.env.SOCKET_DEBUG === "1" || process.env.NODE_ENV !== "production";

const SESSION_REPLACED_REASON = "session_replaced";
const SESSION_REPLACED_MESSAGE =
  "มีการเข้าสู่ระบบซ้อน กรุณาเข้าสู่ระบบใหม่";

function logSocket(io, entry) {
  appendRealtimeDebugLog(io, entry);
}

function rejectUnauthorized(
  io,
  socket,
  message = "Unauthorized",
  reason = "unauthorized",
) {
  logSocket(io, {
    source: "socketHandler",
    type: "socket:auth:error",
    level: "error",
    socketId: socket.id,
    message,
    details: { reason },
  });

  try {
    socket.emit("auth:error", { message, reason });
    if (reason === SESSION_REPLACED_REASON) {
      socket.emit("session:replaced", { message, reason });
    }
  } catch (err) {
    console.error("emit auth:error failed:", err);
  }

  setTimeout(() => {
    socket.disconnect(true);
  }, 30);
}

module.exports = async function socketHandler(io, socket) {
  try {
    const [{ default: dbConnect }, { default: User }] = await Promise.all([
      import("../lib/mongodb.js"),
      import("../models/User.js"),
    ]);

    const cookieHeader = socket.handshake.headers.cookie;
    if (!cookieHeader) {
      rejectUnauthorized(io, socket, "Missing cookie", "missing_token");
      return;
    }

    const cookies = cookie.parse(cookieHeader);
    const token = cookies.token;

    if (!token) {
      rejectUnauthorized(io, socket, "Missing token", "missing_token");
      return;
    }

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      rejectUnauthorized(io, socket, "Invalid token", "invalid_token");
      return;
    }

    const userId = payload?.sub || payload?.userId || payload?.id;
    const role = payload?.role || "";
    const sessionId = String(payload?.sid || "");

    if (!userId) {
      rejectUnauthorized(io, socket, "Unauthorized");
      return;
    }

    await dbConnect();
    const user = await User.findById(userId)
      .select("_id isActive activeSessionId")
      .lean();

    if (!user || user.isActive === false) {
      rejectUnauthorized(io, socket, "Unauthorized", "user_inactive");
      return;
    }

    if (!sessionId || String(user.activeSessionId || "") !== sessionId) {
      rejectUnauthorized(
        io,
        socket,
        SESSION_REPLACED_MESSAGE,
        SESSION_REPLACED_REASON,
      );
      return;
    }

    socket.user = {
      userId: String(userId),
      sessionId,
      role,
    };

    const userRoomName = `user:${userId}`;
    socket.join(userRoomName);

    logSocket(io, {
      source: "socketHandler",
      type: "socket:auth",
      level: "info",
      socketId: socket.id,
      userId: String(userId),
      roomName: userRoomName,
      message: "Socket authenticated",
      details: { role },
    });

    if (SOCKET_DEBUG) {
      console.log("[socket:auth]", {
        socketId: socket.id,
        userId: String(userId),
        role,
      });
    }

    socket.on("join:platform", ({ platformId }) => {
      if (!platformId) return;
      const roomName = `platform:${platformId}`;
      socket.join(roomName);
      logSocket(io, {
        source: "socketHandler",
        type: "socket:join",
        level: "info",
        socketId: socket.id,
        userId: String(userId),
        roomName,
        roomSize: io?.sockets?.adapter?.rooms?.get(roomName)?.size || 0,
        message: "Socket joined platform room",
      });
      if (SOCKET_DEBUG) {
        console.log("[socket:join]", {
          socketId: socket.id,
          roomName,
          userId: String(userId),
        });
      }
    });

    socket.on("leave:platform", ({ platformId }) => {
      if (!platformId) return;
      const roomName = `platform:${platformId}`;
      socket.leave(roomName);
      logSocket(io, {
        source: "socketHandler",
        type: "socket:leave",
        level: "info",
        socketId: socket.id,
        userId: String(userId),
        roomName,
        roomSize: io?.sockets?.adapter?.rooms?.get(roomName)?.size || 0,
        message: "Socket left platform room",
      });
    });

    socket.on("join:conversation", ({ conversationId }) => {
      if (!conversationId) return;
      const roomName = `conversation:${conversationId}`;
      socket.join(roomName);
      logSocket(io, {
        source: "socketHandler",
        type: "socket:join",
        level: "info",
        socketId: socket.id,
        userId: String(userId),
        roomName,
        roomSize: io?.sockets?.adapter?.rooms?.get(roomName)?.size || 0,
        message: "Socket joined conversation room",
      });
      if (SOCKET_DEBUG) {
        console.log("[socket:join]", {
          socketId: socket.id,
          roomName,
          userId: String(userId),
        });
      }
    });

    socket.on("leave:conversation", ({ conversationId }) => {
      if (!conversationId) return;
      const roomName = `conversation:${conversationId}`;
      socket.leave(roomName);
      logSocket(io, {
        source: "socketHandler",
        type: "socket:leave",
        level: "info",
        socketId: socket.id,
        userId: String(userId),
        roomName,
        roomSize: io?.sockets?.adapter?.rooms?.get(roomName)?.size || 0,
        message: "Socket left conversation room",
      });
    });

    socket.on("join:debug", () => {
      const roomName = "debug:realtime";
      socket.join(roomName);
      logSocket(io, {
        source: "socketHandler",
        type: "socket:join",
        level: "info",
        socketId: socket.id,
        userId: String(userId),
        roomName,
        roomSize: io?.sockets?.adapter?.rooms?.get(roomName)?.size || 0,
        message: "Socket joined realtime debug room",
      });
    });

    socket.on("disconnect", (reason) => {
      logSocket(io, {
        source: "socketHandler",
        type: "socket:disconnect",
        level: "warning",
        socketId: socket.id,
        userId: String(userId),
        message: "Socket disconnected",
        details: { reason },
      });
      if (SOCKET_DEBUG) {
        console.log("[socket:disconnect]", {
          socketId: socket.id,
          userId: String(userId),
          reason,
        });
      }
    });
  } catch (error) {
    console.error("socketHandler error:", error);
    rejectUnauthorized(io, socket, "Socket authentication failed");
  }
};
