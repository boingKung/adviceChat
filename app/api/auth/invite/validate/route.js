import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import dbConnect from "@/lib/mongodb";
import User from "@/models/User";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    await dbConnect();

    const { searchParams } = new URL(req.url);
    const token = searchParams.get("token") || "";

    if (!token) {
      return NextResponse.json({ error: "missing token" }, { status: 400 });
    }

    const candidates = await User.find({
      inviteStatus: "invited",
      inviteTokenExpiresAt: { $gt: new Date() },
      inviteTokenHash: { $ne: "" },
    }).select("_id email inviteTokenHash");

    let matchedUser = null;

    for (const user of candidates) {
      const ok = await bcrypt.compare(token, user.inviteTokenHash || "");
      if (ok) {
        matchedUser = user;
        break;
      }
    }

    if (!matchedUser) {
      return NextResponse.json(
        { error: "ลิงก์ไม่ถูกต้องหรือหมดอายุแล้ว" },
        { status: 400 },
      );
    }

    return NextResponse.json({
      ok: true,
      email: matchedUser.email,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "ตรวจสอบลิงก์ไม่สำเร็จ" },
      { status: 500 },
    );
  }
}
