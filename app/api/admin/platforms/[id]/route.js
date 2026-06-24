//app/api/admin/platforms/[id]/route.js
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

export async function GET(req, { params }) {
  try {
    await dbConnect();
    const auth = await authorize(req);
    if (auth.response) return auth.response;

    const { id } = await params;

    const platform = await Platform.findById(id).lean();
    if (!platform) {
      return NextResponse.json(
        { ok: false, message: "Platform not found" },
        { status: 404 },
      );
    }

    const channels = await Channel.find({ platform_id: id }).lean();

    return NextResponse.json({
      ok: true,
      platform: {
        ...platform,
        channels,
      },
    });
  } catch (err) {
    console.error("GET platform by id error:", err);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

export async function PATCH(req, { params }) {
  try {
    await dbConnect();
    const auth = await authorize(req);
    if (auth.response) return auth.response;

    const { id } = await params;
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

    const platform = await Platform.findByIdAndUpdate(
      id,
      {
        $set: {
          name: platformName,
          isActive: true,
        },
      },
      { returnDocument: "after" },
    );

    if (!platform) {
      return NextResponse.json(
        { ok: false, message: "Platform not found" },
        { status: 404 },
      );
    }

    const createdChannels = [];

    const existingLine = await Channel.findOne({
      platform_id: id,
      type: "line",
    });

    if (line?.enabled) {
      const linePayload = {
        platform_id: id,
        name: String(line.name || "LINE").trim() || "LINE",
        type: "line",
        credentials: {
          channel_secret: String(line.channel_secret || "").trim(),
          channel_access_token: String(line.channel_access_token || "").trim(),
        },
        isActive: true,
      };

      const lineDoc = existingLine
        ? await Channel.findByIdAndUpdate(
            existingLine._id,
            { $set: linePayload },
            { returnDocument: "after" },
          )
        : await Channel.create(linePayload);

      createdChannels.push({
        ...lineDoc.toObject(),
        webhookUrl: `${baseUrl}/api/webhook/line/${lineDoc._id}`,
      });
    } else if (existingLine) {
      await Channel.findByIdAndUpdate(existingLine._id, {
        $set: { isActive: false },
      });
    }

    const existingFacebook = await Channel.findOne({
      platform_id: id,
      type: "facebook",
    });

    if (facebook?.enabled) {
      const verifyToken =
        String(facebook.verify_token || "").trim() ||
        existingFacebook?.credentials?.verify_token ||
        `verify_${Math.random().toString(36).slice(2, 12)}`;

      const fbPayload = {
        platform_id: id,
        name: String(facebook.name || "Facebook").trim() || "Facebook",
        type: "facebook",
        credentials: {
          page_id: String(facebook.page_id || "").trim(),
          page_access_token: String(facebook.page_access_token || "").trim(),
          app_secret: String(facebook.app_secret || "").trim(),
          verify_token: verifyToken,
        },
        isActive: true,
      };

      const fbDoc = existingFacebook
        ? await Channel.findByIdAndUpdate(
            existingFacebook._id,
            { $set: fbPayload },
            { returnDocument: "after" },
          )
        : await Channel.create(fbPayload);

      createdChannels.push({
        ...fbDoc.toObject(),
        webhookUrl: `${baseUrl}/api/webhook/facebook/${fbDoc._id}`,
      });
    } else if (existingFacebook) {
      await Channel.findByIdAndUpdate(existingFacebook._id, {
        $set: { isActive: false },
      });
    }

    return NextResponse.json({
      ok: true,
      platform,
      channels: createdChannels,
    });
  } catch (err) {
    console.error("PATCH platform error:", err);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    await dbConnect();
    const auth = await authorize(req);
    if (auth.response) return auth.response;

    const { id } = await params;

    const platform = await Platform.findById(id).lean();
    if (!platform) {
      return NextResponse.json(
        { ok: false, message: "Platform not found" },
        { status: 404 },
      );
    }

    await Channel.deleteMany({ platform_id: id });
    await Platform.findByIdAndDelete(id);

    return NextResponse.json({
      ok: true,
      message: "Platform deleted successfully",
    });
  } catch (err) {
    console.error("DELETE platform error:", err);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
