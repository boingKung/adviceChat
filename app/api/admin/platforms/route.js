//api/admin/platforms
import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import Platform from "@/models/Platform";
import Channel from "@/models/Channel";
import { getAuthSessionFromRequest } from "@/lib/authSession";

function getBaseUrl(req) {
  return (
    process.env.NEXT_PUBLIC_APP_URL
  );
}

async function authorize(req) {
  const { user, response } = await getAuthSessionFromRequest(req, {
    select: "_id isActive activeSessionId",
  });

  if (response) return { response };
  return { user };
}

export async function GET(req) {
  try {
    await dbConnect();

    const auth = await authorize(req);
    if (auth.response) return auth.response;

    const platforms = await Platform.find({}).sort({ _id: -1 }).lean();

    const platformIds = platforms.map((p) => p._id);

    const channels = await Channel.find({
      platform_id: { $in: platformIds },
    }).lean();

    const map = {};
    for (const ch of channels) {
      const key = String(ch.platform_id);
      if (!map[key]) map[key] = [];
      map[key].push(ch);
    }

    const rows = platforms.map((p) => ({
      ...p,
      channels: map[String(p._id)] || [],
    }));

    return NextResponse.json({
      ok: true,
      platforms: rows,
    });
  } catch (err) {
    console.error("GET platforms error:", err);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

export async function POST(req) {
  try {
    await dbConnect();

    const auth = await authorize(req);
    if (auth.response) return auth.response;

    const body = await req.json();
    const baseUrl = getBaseUrl(req);

    const platformName = String(body?.name || "").trim();
    const line = body?.line || {};
    const facebook = body?.facebook || {};

    if (!platformName) {
      return NextResponse.json(
        { ok: false, message: "Platform name is required" },
        { status: 400 },
      );
    }

    if (!line?.enabled && !facebook?.enabled) {
      return NextResponse.json(
        { ok: false, message: "At least one channel is required" },
        { status: 400 },
      );
    }

    if (line?.enabled) {
      if (!String(line.channel_secret || "").trim()) {
        return NextResponse.json(
          { ok: false, message: "LINE channel secret is required" },
          { status: 400 },
        );
      }

      if (!String(line.channel_access_token || "").trim()) {
        return NextResponse.json(
          { ok: false, message: "LINE channel access token is required" },
          { status: 400 },
        );
      }
    }

    if (facebook?.enabled) {
      if (!String(facebook.page_id || "").trim()) {
        return NextResponse.json(
          { ok: false, message: "Facebook page id is required" },
          { status: 400 },
        );
      }
      if (!String(facebook.app_secret || "").trim()) {
        return NextResponse.json(
          { ok: false, message: "Facebook app secret is required" },
          { status: 400 },
        );
      }

      if (!String(facebook.page_access_token || "").trim()) {
        return NextResponse.json(
          { ok: false, message: "Facebook page access token is required" },
          { status: 400 },
        );
      }
    }

    const platform = await Platform.create({
      name: platformName,
      isActive: true,
      createdAt: new Date(),
    });

    const createdChannels = [];

    if (line?.enabled) {
      const lineChannel = await Channel.create({
        platform_id: platform._id,
        name: String(line.name || "LINE").trim() || "LINE",
        type: "line",
        credentials: {
          channel_secret: String(line.channel_secret || "").trim(),
          channel_access_token: String(line.channel_access_token || "").trim(),
        },
        isActive: true,
      });

      createdChannels.push({
        ...lineChannel.toObject(),
        webhookUrl: `${baseUrl}/api/webhook/line/${lineChannel._id}`,
      });
    }

    if (facebook?.enabled) {
      const verifyToken =
        String(facebook.verify_token || "").trim() ||
        `verify_${Math.random().toString(36).slice(2, 12)}`;

      const fbChannel = await Channel.create({
        platform_id: platform._id,
        name: String(facebook.name || "Facebook").trim() || "Facebook",
        type: "facebook",
        credentials: {
          page_id: String(facebook.page_id || "").trim(),
          page_access_token: String(facebook.page_access_token || "").trim(),
          app_secret: String(facebook.app_secret || "").trim(),
          verify_token: verifyToken,
        },
        isActive: true,
      });

      createdChannels.push({
        ...fbChannel.toObject(),
        webhookUrl: `${baseUrl}/api/webhook/facebook/${fbChannel._id}`,
      });
    }

    return NextResponse.json({
      ok: true,
      platform,
      channels: createdChannels,
    });
  } catch (err) {
    console.error("POST platforms error:", err);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
