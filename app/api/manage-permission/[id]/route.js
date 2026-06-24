import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/lib/mongodb";
import Role from "@/models/Role";
import Permission from "@/models/Permission";
import { getAuthSessionFromRequest } from "@/lib/authSession";

async function getAuthUser(req) {
  const { user, response } = await getAuthSessionFromRequest(req, {
    select: "_id isActive activeSessionId",
  });

  return response ? null : user;
}

function normalizeRole(roleDoc, permissionMap) {
  const permissions = Array.isArray(roleDoc?.permissions)
    ? roleDoc.permissions
    : [];

  return {
    _id: String(roleDoc._id),
    name: roleDoc?.name || "",
    permissions,
    permissionLabels: permissions.map(
      (code) => permissionMap.get(code)?.label || code,
    ),
  };
}

export async function PUT(req, { params }) {
  try {
    await dbConnect();

    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: roleId } = await params;

    if (!mongoose.Types.ObjectId.isValid(roleId)) {
      return NextResponse.json(
        { error: "Role id ไม่ถูกต้อง" },
        { status: 400 },
      );
    }

    const body = await req.json().catch(() => ({}));

    const name = String(body?.name || "").trim();
    const permissions = Array.isArray(body?.permissions)
      ? [
          ...new Set(
            body.permissions.filter(
              (item) => typeof item === "string" && item.trim(),
            ),
          ),
        ]
      : [];

    if (!name) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อ Role" },
        { status: 400 },
      );
    }

    const role = await Role.findById(roleId);

    if (!role) {
      return NextResponse.json({ error: "ไม่พบข้อมูล Role" }, { status: 404 });
    }

    const duplicate = await Role.findOne({
      name,
      _id: { $ne: roleId },
    }).lean();

    if (duplicate) {
      return NextResponse.json(
        { error: "มีชื่อ Role นี้อยู่แล้ว" },
        { status: 400 },
      );
    }

    const validPermissions = await Permission.find({
      code: { $in: permissions },
      isActive: true,
    })
      .select("code label")
      .lean();

    const validCodes = validPermissions.map((item) => item.code);

    if (validCodes.length !== permissions.length) {
      return NextResponse.json(
        { error: "มี permission บางรายการไม่ถูกต้อง" },
        { status: 400 },
      );
    }

    role.name = name;
    role.permissions = validCodes;
    await role.save();

    const permissionMap = new Map(
      validPermissions.map((item) => [item.code, item]),
    );

    return NextResponse.json({
      ok: true,
      role: normalizeRole(role.toObject(), permissionMap),
    });
  } catch (error) {
    console.error("PUT /api/manage-permission/[id] error:", error);
    return NextResponse.json(
      {
        error: "บันทึก Role ไม่สำเร็จ",
        detail: error?.message || "Unknown error",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(req, { params }) {
  try {
    await dbConnect();

    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: roleId } = await params;

    if (!mongoose.Types.ObjectId.isValid(roleId)) {
      return NextResponse.json(
        { error: "Role id ไม่ถูกต้อง" },
        { status: 400 },
      );
    }

    const role = await Role.findById(roleId).lean();

    if (!role) {
      return NextResponse.json({ error: "ไม่พบข้อมูล Role" }, { status: 404 });
    }

    await Role.findByIdAndDelete(roleId);

    return NextResponse.json({
      ok: true,
      deletedId: String(roleId),
      deletedName: role.name || "",
    });
  } catch (error) {
    console.error("DELETE /api/manage-permission/[id] error:", error);
    return NextResponse.json(
      {
        error: "ลบ Role ไม่สำเร็จ",
        detail: error?.message || "Unknown error",
      },
      { status: 500 },
    );
  }
}
