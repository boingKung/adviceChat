// app/api/auth/me/route.js
import { NextResponse } from "next/server";
import "@/models/Role";
import { getAuthSessionFromRequest } from "@/lib/authSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const { user, response, reason } = await getAuthSessionFromRequest(req, {
      select: "-password",
      populate: { path: "role", select: "_id name permissions" },
    });

    if (response) {
      if (reason === "session_replaced") return response;
      return NextResponse.json(
        { user: null, reason: "auth_check_failed" },
        { status: 200 },
      );
    }

    return NextResponse.json(
      { user: user || null, reason: user ? null : "user_not_found" },
      { status: 200 },
    );
  } catch (err) {
    console.error("ME ERROR:", err);
    return NextResponse.json(
      { user: null, reason: "auth_check_failed" },
      { status: 200 }
    );
  }
}
