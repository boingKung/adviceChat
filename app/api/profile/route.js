import { NextResponse } from "next/server";
import User from "@/models/User";
import { getAuthSessionFromRequest } from "@/lib/authSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getAuthedUser(req) {
  const { user, response } = await getAuthSessionFromRequest(req, {
    select:
      "_id firstName lastName email imageUrl isActive activeSessionId",
  });

  if (response) return { response };
  return { user };
}

export async function GET(req) {
  try {
    const auth = await getAuthedUser(req);
    if (auth?.response) return auth.response;

    const user = auth.user;

    return NextResponse.json({
      ok: true,
      user: {
        _id: user._id,
        firstName: user.firstName || "",
        lastName: user.lastName || "",
        email: user.email || "",
        imageUrl: user.imageUrl || "",
      },
    });
  } catch (error) {
    console.error("GET /api/profile error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function PUT(req) {
  try {
    const auth = await getAuthedUser(req);
    if (auth?.response) return auth.response;

    const body = await req.json().catch(() => ({}));

    const firstName = String(body?.firstName || "").trim();
    const lastName = String(body?.lastName || "").trim();
    const imageUrl = String(body?.imageUrl || "").trim();

    if (!firstName) {
      return NextResponse.json(
        { error: "First name is required" },
        { status: 400 },
      );
    }

    if (!lastName) {
      return NextResponse.json(
        { error: "Last name is required" },
        { status: 400 },
      );
    }

    const updated = await User.findByIdAndUpdate(
      auth.user._id,
      {
        $set: {
          firstName,
          lastName,
          imageUrl,
        },
      },
      {
        returnDocument: "after",
      },
    ).select("_id firstName lastName email imageUrl");

    return NextResponse.json({
      ok: true,
      user: {
        _id: updated._id,
        firstName: updated.firstName || "",
        lastName: updated.lastName || "",
        email: updated.email || "",
        imageUrl: updated.imageUrl || "",
      },
    });
  } catch (error) {
    console.error("PUT /api/profile error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
