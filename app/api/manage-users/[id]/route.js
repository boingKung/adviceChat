//app/api/manage-users/[id]/route.js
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
    .map((item) => String(item?._id || item || ""))
    .filter(Boolean);

  const channelTypes = [
    ...new Set(
      rawChannels
        .map((item) => (typeof item === "string" ? item : item?.type || ""))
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
    roleId: userDoc?.role?._id
      ? String(userDoc.role._id)
      : String(userDoc?.role || ""),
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

export async function PUT(req, context) {
  try {
    await dbConnect();

    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await req.json();

    const firstName = String(body.firstName || "").trim();
    const lastName = String(body.lastName || "").trim();
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const imageUrl = String(body.imageUrl || "").trim();
    const roleId = String(body.roleId || "");
    const platformIds = Array.isArray(body.platformIds) ? body.platformIds : [];
    const channels = Array.isArray(body.channels) ? body.channels : [];

    const allowedChannels = ["line", "facebook"];
    const invalidChannels = channels.filter(
      (item) => !allowedChannels.includes(item),
    );

    if (
      !id ||
      !firstName ||
      !lastName ||
      !email ||
      !roleId ||
      platformIds.length === 0 ||
      channels.length === 0
    ) {
      return NextResponse.json(
        { error: "กรุณากรอกข้อมูลให้ครบ" },
        { status: 400 },
      );
    }

    if (invalidChannels.length > 0) {
      return NextResponse.json(
        { error: "มี channel ไม่ถูกต้อง" },
        { status: 400 },
      );
    }

    const role = await Role.findById(roleId).lean();
    if (!role) {
      return NextResponse.json({ error: "ไม่พบ role" }, { status: 400 });
    }

    const platforms = await Platform.find({ _id: { $in: platformIds } })
      .select("_id name")
      .lean();

    if (platforms.length === 0) {
      return NextResponse.json(
        { error: "กรุณาเลือก platform" },
        { status: 400 },
      );
    }

    const duplicated = await User.findOne({
      email: {
        $regex: `^${email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
        $options: "i",
      },
      _id: { $ne: id },
    })
      .select("_id")
      .lean();

    if (duplicated) {
      return NextResponse.json(
        { error: "อีเมลนี้ถูกใช้งานแล้ว" },
        { status: 409 },
      );
    }

    const updated = await User.findByIdAndUpdate(
      id,
      {
        $set: {
          firstName,
          lastName,
          email,
          imageUrl,
          role: roleId,
          platforms: platformIds,
          channels,
        },
      },
      { returnDocument: "after" },
    )
      .populate({ path: "role", select: "_id name" })
      .populate({ path: "platforms", select: "_id name isActive" })
      .lean();

    if (!updated) {
      return NextResponse.json({ error: "ไม่พบ user" }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      user: normalizeUser(updated),
    });
  } catch (error) {
    console.error("PUT /api/manage-users/[id] error:", error);
    return NextResponse.json(
      { error: "บันทึกข้อมูลไม่สำเร็จ" },
      { status: 500 },
    );
  }
}

export async function DELETE(req, context) {
  try {
    await dbConnect();

    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    if (!id) {
      return NextResponse.json({ error: "ไม่พบ user id" }, { status: 400 });
    }

    const deleted = await User.findByIdAndDelete(id).lean();

    if (!deleted) {
      return NextResponse.json({ error: "ไม่พบ user" }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      message: "ลบข้อมูลเรียบร้อยแล้ว",
    });
  } catch (error) {
    console.error("DELETE /api/manage-users/[id] error:", error);
    return NextResponse.json({ error: "ลบข้อมูลไม่สำเร็จ" }, { status: 500 });
  }
}
