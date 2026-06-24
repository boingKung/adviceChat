// app/api/auth/logout/route.js
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import dbConnect from "@/lib/mongodb";
import User from "@/models/User";

export const runtime = "nodejs";

export async function POST(req) {
  try {
    await dbConnect();

    const token = req.cookies.get("token")?.value;

    if (token) {
      try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        const userId = payload?.sub;
        const sessionId = payload?.sid || "";

        if (userId) {
          await User.updateOne(
            {
              _id: userId,
              activeSessionId: sessionId,
            },
            {
              $set: {
                onlineStatus: false,
                lastSeenAt: new Date(),
                lastLogoutAt: new Date(),
                activeSessionId: "",
                activeSessionStartedAt: null,
                activeSessionUserAgent: "",
                activeSessionIp: "",
              },
            },
          );
        }
      } catch (err) {
        // token หมดอายุ/ไม่ถูกต้อง ก็ปล่อยผ่านไปแล้วค่อยลบ cookie
      }
    }

    const res = NextResponse.json({ message: "logged out" });

    res.cookies.set({
      name: "token",
      value: "",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });

    return res;
  } catch (err) {
    console.error("LOGOUT ERROR:", err);

    const res = NextResponse.json({ message: "logged out" });

    res.cookies.set({
      name: "token",
      value: "",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });

    return res;
  }
}
