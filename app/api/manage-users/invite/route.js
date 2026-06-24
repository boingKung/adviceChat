//app/api/manage-users/invite/route.js
import { NextResponse } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import dbConnect from "@/lib/mongodb";
import User from "@/models/User";
import Role from "@/models/Role";
import Platform from "@/models/Platform";
import { sendInviteFirstLoginEmail } from "@/lib/mail/sendInviteFirstLoginEmail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    await dbConnect();

    const body = await req.json();
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const roleId = String(body.roleId || "");
    const platformIds = Array.isArray(body.platformIds) ? body.platformIds : [];
    // const channelIds = Array.isArray(body.channelIds) ? body.channelIds : [];
    const channels = Array.isArray(body.channels) ? body.channels : [];
    const allowedChannels = ["line", "facebook"];
    const invalidChannels = channels.filter(
      (item) => !allowedChannels.includes(item),
    );

    if (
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

    if (channels.length === 0) {
      return NextResponse.json(
        { error: "กรุณาเลือก channel" },
        { status: 400 },
      );
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const inviteTokenHash = await bcrypt.hash(rawToken, 10);

    const expiresHours = Number(process.env.INVITE_TOKEN_EXPIRES_HOURS || 24);
    const inviteTokenExpiresAt = new Date(
      Date.now() + expiresHours * 60 * 60 * 1000,
    );

    let user = await User.findOne({ email });

    if (user && user.profileCompleted) {
      return NextResponse.json(
        { error: "อีเมลนี้ถูกใช้งานแล้ว" },
        { status: 409 },
      );
    }

    if (!user) {
      user = new User({
        email,
        password: "",
        firstName: "",
        lastName: "",
        imageUrl: "",
      });
    }

    user.role = roleId;
    user.platforms = platformIds;
    user.channels = channels;
    user.inviteStatus = "invited";
    user.firstLoginRequired = true;
    user.profileCompleted = false;
    user.inviteTokenHash = inviteTokenHash;
    user.inviteTokenExpiresAt = inviteTokenExpiresAt;
    user.invitedAt = new Date();
    user.isActive = true;

    await user.save();

    const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL}/first-login?token=${rawToken}`;

    await sendInviteFirstLoginEmail({
      to: email,
      inviteUrl,
      roleName: role.name || "",
      platformNames: platforms.map((item) => item.name || ""),
    });

    return NextResponse.json({
      ok: true,
      message: "ส่งอีเมลเชิญเรียบร้อยแล้ว",
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: err?.message || "ส่งคำเชิญไม่สำเร็จ" },
      { status: 500 },
    );
  }
}
