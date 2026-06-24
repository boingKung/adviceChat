//app/api/auth/complete-invite/route.js
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import dbConnect from "@/lib/mongodb";
import User from "@/models/User";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    await dbConnect();

    const body = await req.json();
    const token = String(body.token || "");
    const firstName = String(body.firstName || "").trim();
    const lastName = String(body.lastName || "").trim();
    const password = String(body.password || "");
    const imageUrl = String(body.imageUrl || "");

    if (!token || !firstName || !lastName || !password) {
      return NextResponse.json(
        { error: "กรุณากรอกข้อมูลให้ครบ" },
        { status: 400 },
      );
    }

    const candidates = await User.find({
      inviteStatus: "invited",
      inviteTokenExpiresAt: { $gt: new Date() },
      inviteTokenHash: { $ne: "" },
    });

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

    matchedUser.firstName = firstName;
    matchedUser.lastName = lastName;
    matchedUser.imageUrl = imageUrl;
    matchedUser.password = await bcrypt.hash(password, 10);
    matchedUser.inviteStatus = "active";
    matchedUser.firstLoginRequired = false;
    matchedUser.profileCompleted = true;
    matchedUser.completedProfileAt = new Date();

    matchedUser.inviteTokenHash = "";
    matchedUser.inviteTokenExpiresAt = null;

    matchedUser.onlineStatus = true;
    matchedUser.lastSeenAt = new Date();
    matchedUser.lastLoginAt = new Date();

    await matchedUser.save();

    // ✅ ทำเหมือน login route
    const authToken = jwt.sign(
      {
        sub: String(matchedUser._id),
        firstName: matchedUser.firstName || "",
        lastName: matchedUser.lastName || "",
        email: matchedUser.email || "",
        imageUrl: matchedUser.imageUrl || "",
      },
      process.env.JWT_SECRET,
      { expiresIn: "2h" },
    );

    const res = NextResponse.json({
      ok: true,
      message: "ตั้งค่าบัญชีเรียบร้อยแล้ว",
    });

    res.cookies.set({
      name: "token",
      value: authToken,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 2,
    });

    return res;
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "บันทึกข้อมูลไม่สำเร็จ" },
      { status: 500 },
    );
  }
}
