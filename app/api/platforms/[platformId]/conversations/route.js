import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import Conversation from "@/models/Conversation";
import { getAuthSessionFromRequest } from "@/lib/authSession";

export async function GET(req, { params }) {
  try {
    await dbConnect();

    const { platformId } = await params;
    const { user, response } = await getAuthSessionFromRequest(req, {
      select: "_id isActive platforms channels activeSessionId",
    });
    if (response) return response;

    const allowedPlatformIds = (user?.platforms || []).map((item) =>
      String(item?._id || item),
    );

    if (!allowedPlatformIds.includes(String(platformId))) {
      return NextResponse.json({ message: "forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);

    const status = searchParams.get("status") || "open";

    const query = {
      platform: platformId,
    };

    if (status === "open") {
      query.status = { $ne: "closed" };
    } else if (status !== "all") {
      query.status = status;
    }

    const rows = await Conversation.find(query)
      .populate("channel", "type name")
      .sort({ lastMessageAt: -1, createdAt: -1 })
      .lean();

    const conversations = rows.map((row) => ({
      isFollowing: Array.isArray(row.followers)
        ? row.followers.some((item) => String(item) === String(user._id))
        : false,
      _id: String(row._id),
      platform: String(row.platform),
      channelId: row.channel?._id ? String(row.channel._id) : "",
      channelType: row.channel?.type || "",
      channelName: row.channel?.name || "",
      customerId: row.customer ? String(row.customer) : "",
      customerName: row.customerName || "",
      customerAvatar: row.customerAvatar || "",
      externalUserId: row.externalUserId || "",
      externalRoomId: row.externalRoomId || "",
      status: row.status || "queue",
      lastMessageText: row.lastMessageText || "",
      lastMessageAt: row.lastMessageAt,
      unreadCount: row.unreadCount || 0,
      assignedTo: row.assignedTo ? String(row.assignedTo) : null,
      createdAt: row.createdAt,
      lastMessageSenderType: row.lastMessageSenderType || "customer",
      lastMessageDirection: row.lastMessageDirection || "in",
    }));

    return NextResponse.json({ conversations });
  } catch (err) {
    console.error("GET conversations error:", err);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 },
    );
  }
}
