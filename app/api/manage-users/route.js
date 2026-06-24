// app/api/manage-users/route.js
import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import User from "@/models/User";
import Role from "@/models/Role";
import Platform from "@/models/Platform";
import { isPresenceOnline } from "@/lib/presence";
import { getAuthSessionFromRequest } from "@/lib/authSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getAuthUser(req) {
  const { user, response } = await getAuthSessionFromRequest(req, {
    select: "_id isActive activeSessionId",
  });

  return response ? null : user;
}

function normalizeUser(userDoc) {
  const platforms = Array.isArray(userDoc?.platforms) ? userDoc.platforms : [];
  const rawChannels = Array.isArray(userDoc?.channels) ? userDoc.channels : [];

  const platformNames = platforms.map((item) => item?.name).filter(Boolean);

  const platformIds = platforms
    .map((item) => String(item?._id || ""))
    .filter(Boolean);

  // รองรับทั้งกรณี channels เป็น string[] และกรณีอนาคตเป็น object[]
  const channelTypes = [
    ...new Set(
      rawChannels
        .map((item) => {
          if (typeof item === "string") return item;
          return item?.type || "";
        })
        .filter(Boolean),
    ),
  ];

  let statusKey = "offline";
  let statusLabel = "ออฟไลน์";

  const isOnline = isPresenceOnline(userDoc);

  if (userDoc?.isActive === false) {
    statusKey = "inactive";
    statusLabel = "ปิดใช้งาน";
  } else if (isOnline) {
    statusKey = "online";
    statusLabel = "ออนไลน์";
  }

  return {
    _id: String(userDoc._id),
    firstName: userDoc?.firstName || "",
    lastName: userDoc?.lastName || "",
    email: userDoc?.email || "",
    imageUrl: userDoc?.imageUrl || "",
    roleId: userDoc?.role?._id ? String(userDoc.role._id) : "",
    roleName: userDoc?.role?.name || "-",
    platformIds,
    platformNames,
    channelTypes,
    isActive: userDoc?.isActive !== false,
    onlineStatus: isOnline,
    statusKey,
    statusLabel,
    activeLoad: "-",
  };
}

export async function GET(req) {
  try {
    await dbConnect();

    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [users, roles, platforms] = await Promise.all([
      User.find({})
        .select(
          "_id firstName lastName email imageUrl role platforms channels isActive onlineStatus lastSeenAt",
        )
        .populate({ path: "role", model: Role, select: "_id name" })
        .populate({
          path: "platforms",
          model: Platform,
          select: "_id name isActive",
        })
        .lean(),

      Role.find({}).select("_id name").sort({ name: 1 }).lean(),

      Platform.find({ isActive: true })
        .select("_id name isActive")
        .sort({ name: 1 })
        .lean(),
    ]);

    const allowedChannels = ["line", "facebook"];

    const channelTypeOptions = allowedChannels.map((type) => ({
      value: type,
      label: type === "line" ? "Line" : type === "facebook" ? "Facebook" : type,
    }));

    return NextResponse.json({
      users: (users || []).map(normalizeUser),
      filters: {
        roles: (roles || []).map((item) => ({
          _id: String(item._id),
          name: item.name || "",
        })),
        platforms: (platforms || []).map((item) => ({
          _id: String(item._id),
          name: item.name || "",
        })),
        channelTypes: channelTypeOptions,
      },
    });
  } catch (error) {
    console.error("GET /api/manage-users error:", error);
    return NextResponse.json(
      { error: "โหลดข้อมูล Users ไม่สำเร็จ" },
      { status: 500 },
    );
  }
}
