import { NextResponse } from "next/server";

import dbConnect from "@/lib/mongodb";
import {
  clearRealtimeDebugLogs,
  getRealtimeDebugLogs,
} from "@/lib/socketEmit";
import { getAuthSessionFromRequest } from "@/lib/authSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getAuthUser(req) {
  const { user, response } = await getAuthSessionFromRequest(req, {
    select: "_id isActive role activeSessionId",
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

async function authorize(req) {
  await dbConnect();

  const user = await getAuthUser(req);
  if (!user || user.isActive === false) {
    return {
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (!hasStatusPermission(user)) {
    return {
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return { user };
}

function getSocketStats() {
  const io = global._io;
  const rooms = io?.sockets?.adapter?.rooms;
  const roomStats = [];

  if (rooms) {
    rooms.forEach((sockets, roomName) => {
      if (!sockets.has(roomName)) {
        roomStats.push({
          roomName,
          size: sockets.size,
        });
      }
    });
  }

  return {
    socketServer: Boolean(io),
    socketClients: io?.sockets?.sockets?.size || 0,
    rooms: roomStats
      .sort((a, b) => b.size - a.size || a.roomName.localeCompare(b.roomName))
      .slice(0, 100),
  };
}

export async function GET(req) {
  try {
    const auth = await authorize(req);
    if (auth.response) return auth.response;

    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      ...getSocketStats(),
      logs: getRealtimeDebugLogs(),
    });
  } catch (error) {
    console.error("GET /api/status/debug error:", error);
    return NextResponse.json(
      {
        error: "Load debug status failed",
        detail: error?.message || "Unknown error",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(req) {
  try {
    const auth = await authorize(req);
    if (auth.response) return auth.response;

    clearRealtimeDebugLogs();

    return NextResponse.json({
      ok: true,
      generatedAt: new Date().toISOString(),
      logs: getRealtimeDebugLogs(),
    });
  } catch (error) {
    console.error("DELETE /api/status/debug error:", error);
    return NextResponse.json(
      {
        error: "Clear debug logs failed",
        detail: error?.message || "Unknown error",
      },
      { status: 500 },
    );
  }
}
