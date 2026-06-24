import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import User from "@/models/User";
import { getAuthSessionFromRequest } from "@/lib/authSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req) {
  try {
    await dbConnect();

    const { user: authUser, response } = await getAuthSessionFromRequest(req, {
      select: "_id isActive activeSessionId",
    });
    if (response) return response;

    const body = await req.json();
    const chatAvailability = Boolean(body?.chatAvailability);

    const user = await User.findByIdAndUpdate(
      authUser._id,
      {
        $set: {
          chatAvailability,
          chatAvailabilityUpdatedAt: new Date(),
        },
      },
      {
        returnDocument: "after",
      },
    )
      .select("_id chatAvailability chatAvailabilityUpdatedAt")
      .lean();

    if (!user) {
      return NextResponse.json(
        { ok: false, message: "user not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      user,
    });
  } catch (err) {
    console.error("PATCH /api/users/chat-availability error:", err);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
