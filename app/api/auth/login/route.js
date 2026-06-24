import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import dbConnect from "@/lib/mongodb";
import User from "@/models/User";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function escapeRegex(s = "") {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function POST(req) {
  try {
    await dbConnect();

    const { email, password } = await req.json().catch(() => ({}));
    if (!email || !password) {
      return NextResponse.json(
        { message: "email & password required" },
        { status: 400 }
      );
    }

    const e = String(email).trim();
    console.log("[auth/login] Login attempt", { email: e });

    const user = await User.findOne({
      email: { $regex: `^${escapeRegex(e)}$`, $options: "i" },
    }).lean();

    console.log("[auth/login] User lookup result", {
      email: e,
      found: Boolean(user),
      userId: user?._id ? String(user._id) : "",
    });

    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 401 });
    }

    const hash = user.password;
    if (!hash || typeof hash !== "string" || !hash.startsWith("$2")) {
      return NextResponse.json(
        { message: "password hash invalid" },
        { status: 500 }
      );
    }

    const ok = await bcrypt.compare(String(password), hash);
    if (!ok) {
      console.log("[auth/login] Invalid password", { email: e });
      return NextResponse.json(
        { message: "Invalid password" },
        { status: 401 }
      );
    }

    const sessionId = randomUUID();
    const userAgent = req.headers.get("user-agent") || "";
    const forwardedFor = req.headers.get("x-forwarded-for") || "";
    const ip =
      forwardedFor.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "";

    await User.findByIdAndUpdate(user._id, {
      $set: {
        onlineStatus: true,
        lastSeenAt: new Date(),
        lastLoginAt: new Date(),
        activeSessionId: sessionId,
        activeSessionStartedAt: new Date(),
        activeSessionUserAgent: userAgent,
        activeSessionIp: ip,
      },
    });

    try {
      global._io?.to(`user:${user._id}`).emit("session:replaced", {
        reason: "session_replaced",
        message: "มีการเข้าสู่ระบบซ้อน กรุณาเข้าสู่ระบบใหม่",
      });
    } catch (err) {
      console.error("[auth/login] session replace emit failed", err);
    }

    const token = jwt.sign(
      {
        sub: String(user._id),
        sid: sessionId,
        firstName: user.firstName || "",
        lastName: user.lastName || "",
        email: user.email || "",
        imageUrl: user.imageUrl || "",
      },
      process.env.JWT_SECRET,
      { expiresIn: "2h" }
    );

    const res = NextResponse.json({ message: "Login successful" });

    res.cookies.set({
      name: "token",
      value: token,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 2,
    });

    console.log("[auth/login] Login success, token cookie set", {
      email: e,
      userId: String(user._id),
      secureCookie: process.env.NODE_ENV === "production",
    });

    return res;
  } catch (err) {
    console.error("[auth/login] Login failed", err);
    return NextResponse.json(
      { message: "Login failed", reason: err.name || "server_error" },
      { status: 500 }
    );
  }
}
