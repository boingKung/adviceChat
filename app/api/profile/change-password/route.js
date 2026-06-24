import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import User from "@/models/User";
import { getAuthSessionFromRequest } from "@/lib/authSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getAuthedUser(req) {
  const { user, response } = await getAuthSessionFromRequest(req, {
    select: "_id password isActive activeSessionId",
  });

  if (response) return { response };
  return { user };
}

export async function POST(req) {
  try {
    const auth = await getAuthedUser(req);
    if (auth?.response) return auth.response;

    const body = await req.json().catch(() => ({}));

    const currentPassword = String(body?.currentPassword || "");
    const newPassword = String(body?.newPassword || "");
    const confirmPassword = String(body?.confirmPassword || "");

    if (!currentPassword || !newPassword || !confirmPassword) {
      return NextResponse.json(
        { error: "Please fill in all password fields" },
        { status: 400 },
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "New password must be at least 6 characters" },
        { status: 400 },
      );
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { error: "New password and confirm password do not match" },
        { status: 400 },
      );
    }

    const isMatch = await bcrypt.compare(currentPassword, auth.user.password);
    if (!isMatch) {
      return NextResponse.json(
        { error: "Current password is incorrect" },
        { status: 400 },
      );
    }

    const hashed = await bcrypt.hash(newPassword, 10);

    await User.updateOne(
      { _id: auth.user._id },
      {
        $set: {
          password: hashed,
        },
      },
    );

    return NextResponse.json({
      ok: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    console.error("POST /api/profile/change-password error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
