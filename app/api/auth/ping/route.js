// app/api/auth/ping/route.js
import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import User from "@/models/User";
import { getAuthSessionFromRequest } from "@/lib/authSession";

const PRESENCE_WRITE_INTERVAL_MS = 60 * 1000;

export async function POST(req) {
  try {
    await dbConnect();

    const { user, response } = await getAuthSessionFromRequest(req, {
      select: "_id isActive activeSessionId",
    });
    if (response) return response;

    const now = new Date();
    const writeCutoff = new Date(now.getTime() - PRESENCE_WRITE_INTERVAL_MS);

    await User.updateOne(
      {
        _id: user._id,
        $or: [
          { onlineStatus: { $ne: true } },
          { lastSeenAt: null },
          { lastSeenAt: { $lt: writeCutoff } },
        ],
      },
      {
        $set: {
          onlineStatus: true,
          lastSeenAt: now,
        },
      },
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
}
