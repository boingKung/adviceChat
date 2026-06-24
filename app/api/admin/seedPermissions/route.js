// app/api/admin/seedPermissions/route.js
import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import Permission from "@/models/Permission";
import { getAuthSessionFromRequest } from "@/lib/authSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const permissions = [
  {
    code: "dashboard.view",
    label: "Dashboard",
    group: "Dashboard",
    description: "View dashboard page",
    sortOrder: 1,
    isActive: true,
  },
  {
    code: "chat.view",
    label: "Live Chat",
    group: "Chat",
    description: "View live chat list and messages",
    sortOrder: 2,
    isActive: true,
  },
  {
    code: "chat.reply",
    label: "Reply Chat",
    group: "Chat",
    description: "Reply to customer messages",
    sortOrder: 3,
    isActive: true,
  },
  {
    code: "chat.start",
    label: "Start Chat",
    group: "Chat",
    description: "Start chat session",
    sortOrder: 4,
    isActive: true,
  },
  {
    code: "chat.take",
    label: "Take Chat",
    group: "Chat",
    description: "Take over a chat",
    sortOrder: 5,
    isActive: true,
  },
  {
    code: "chat.assign",
    label: "Assign Chat",
    group: "Chat",
    description: "Assign chat to another agent",
    sortOrder: 6,
    isActive: true,
  },
  {
    code: "contacts.view",
    label: "Contacts",
    group: "Contacts",
    description: "View contacts",
    sortOrder: 7,
    isActive: true,
  },
  {
    code: "contacts.export",
    label: "Export Contact",
    group: "Contacts",
    description: "Export contacts",
    sortOrder: 8,
    isActive: true,
  },
  {
    code: "broadcast.view",
    label: "Broadcasts",
    group: "Broadcast",
    description: "View broadcast module",
    sortOrder: 9,
    isActive: true,
  },
  {
    code: "broadcast.create",
    label: "Create Broadcast",
    group: "Broadcast",
    description: "Create broadcast message",
    sortOrder: 10,
    isActive: true,
  },
  {
    code: "broadcast.schedule",
    label: "Scheduled",
    group: "Broadcast",
    description: "Schedule broadcast message",
    sortOrder: 11,
    isActive: true,
  },
  {
    code: "drafts.view",
    label: "Draft",
    group: "Broadcast",
    description: "View saved drafts",
    sortOrder: 12,
    isActive: true,
  },
];

async function authorize(req) {
  const { user, response } = await getAuthSessionFromRequest(req, {
    select: "_id isActive activeSessionId",
  });

  if (response) {
    return {
      ok: false,
      response,
    };
  }

  return { ok: true, user };
}

async function runSeed(req) {
  try {
    await dbConnect();

    const auth = await authorize(req);
    if (!auth.ok) return auth.response;

    const results = [];

    for (const item of permissions) {
      const result = await Permission.updateOne(
        { code: item.code },
        { $set: item },
        { upsert: true },
      );

      results.push({
        code: item.code,
        matchedCount: result.matchedCount || 0,
        modifiedCount: result.modifiedCount || 0,
        upsertedCount: result.upsertedCount || 0,
      });
    }

    const total = await Permission.countDocuments();

    return NextResponse.json({
      ok: true,
      message: "Seed permissions completed",
      seeded: permissions.length,
      totalPermissionsInCollection: total,
      results,
    });
  } catch (error) {
    console.error("seedPermissions error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: "Seed permissions failed",
        detail: error?.message || "Unknown error",
      },
      { status: 500 },
    );
  }
}

export async function GET(req) {
  return runSeed(req);
}

export async function POST(req) {
  return runSeed(req);
}
