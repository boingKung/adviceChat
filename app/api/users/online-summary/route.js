//app/api/users/online-summary/route.js
import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import User from "@/models/User";
import { getPresenceCutoff } from "@/lib/presence";
import { getAuthSessionFromRequest } from "@/lib/authSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getAuthUser(req) {
  const { user, response } = await getAuthSessionFromRequest(req, {
    select: "_id isActive activeSessionId",
  });

  return response ? null : user;
}

export async function GET(req) {
  try {
    await dbConnect();
    const cutoff = getPresenceCutoff();

    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const users = await User.find({
      _id: { $ne: authUser._id }, // ไม่เอาตัวเอง เพราะมี avatar ตัวเองอยู่ขวาสุดแล้ว
      isActive: true,
      onlineStatus: true,
      lastSeenAt: { $gte: cutoff },
    })
      .select("_id firstName lastName email imageUrl lastSeenAt")
      .sort({ lastSeenAt: -1, firstName: 1, lastName: 1 })
      .lean();

    return NextResponse.json({
      users: (users || []).map((item) => ({
        _id: String(item._id),
        firstName: item.firstName || "",
        lastName: item.lastName || "",
        email: item.email || "",
        imageUrl: item.imageUrl || "",
      })),
    });
  } catch (error) {
    console.error("GET /api/users/online-summary error:", error);
    return NextResponse.json(
      { error: "โหลดข้อมูลผู้ใช้ออนไลน์ไม่สำเร็จ" },
      { status: 500 },
    );
  }
}
