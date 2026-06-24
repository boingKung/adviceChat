// app/api/upload/profile-image/route.js
import { NextResponse } from "next/server";
import { buildSafeFilename, uploadToAdviceStorage } from "@/lib/adviceUpload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    const inForm = await req.formData();
    const file = inForm.get("file");

    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "ไม่พบไฟล์" }, { status: 400 });
    }

    const allowedMimeTypes = [
      "image/png",
      "image/jpeg",
      "image/jpg",
      "image/webp",
    ];

    if (!allowedMimeTypes.includes(file.type)) {
      return NextResponse.json(
        { error: "รองรับเฉพาะ PNG, JPG, JPEG, WEBP" },
        { status: 400 },
      );
    }

    const result = await uploadToAdviceStorage({
      file,
      filename: buildSafeFilename(file.name || "upload.bin"),
      path: "profile_pic",
      module: "chat_advice/profile_pic",
    }).catch((error) => {
      return NextResponse.json(
        {
          error: "อัปโหลดรูปไม่สำเร็จ",
          upstreamStatus: error?.upstreamStatus || 0,
          upstreamBody: error?.upstreamBody || null,
        },
        { status: error?.upstreamStatus || 500 },
      );
    });

    if (result instanceof NextResponse) return result;

    return NextResponse.json({
      ok: true,
      imageUrl: result.imageUrl,
      fileUrl: result.fileUrl,
      fileDir: result.fileDir,
      fileId: result.fileId,
      result: result.result,
    });
  } catch (error) {
    console.error("POST /api/upload/profile-image error:", error);
    return NextResponse.json(
      {
        error: "อัปโหลดรูปไม่สำเร็จ",
        message: error?.message || String(error),
      },
      { status: 500 },
    );
  }
}
