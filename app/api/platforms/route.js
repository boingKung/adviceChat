import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/lib/mongodb";
import Platform from "@/models/Platform";
import Channel from "@/models/Channel";
import { getAuthSessionFromRequest } from "@/lib/authSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    await dbConnect();

    const { user, response } = await getAuthSessionFromRequest(req, {
      select: "_id isActive platforms channels role activeSessionId",
      populate: { path: "role", select: "name permissions" },
    });
    if (response) return response;

    const permissions = user?.role?.permissions || [];
    const canViewLiveChat =
      permissions.includes("live_chat") || permissions.includes("chat.view");

    if (!canViewLiveChat) {
      return NextResponse.json({ message: "forbidden" }, { status: 403 });
    }

    const allowedPlatformIds = (user?.platforms || [])
      .map((x) => String(x?._id || x))
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    const allowedChannelIds = (user?.channels || [])
      .map((x) => String(x?._id || x))
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    if (!allowedPlatformIds.length) {
      return NextResponse.json({ platforms: [] }, { status: 200 });
    }

    const platforms = await Platform.find({
      _id: { $in: allowedPlatformIds },
      isActive: true,
    })
      .sort({ _id: -1 })
      .lean();

    const platformIds = platforms.map((p) => p._id);

    const channelFilter = {
      platform_id: { $in: platformIds },
      isActive: true,
    };

    if (allowedChannelIds.length) {
      channelFilter._id = { $in: allowedChannelIds };
    }

    const channels = await Channel.find(channelFilter).lean();

    const map = {};
    for (const ch of channels) {
      const key = String(ch.platform_id);
      if (!map[key]) map[key] = [];
      map[key].push(ch);
    }

    const rows = platforms.map((p) => ({
      ...p,
      channels: map[String(p._id)] || [],
    }));

    return NextResponse.json({ platforms: rows }, { status: 200 });
  } catch (err) {
    console.error("GET /api/platforms error:", err);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
