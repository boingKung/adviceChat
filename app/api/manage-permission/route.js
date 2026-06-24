import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import Role from "@/models/Role";
import Permission from "@/models/Permission";
import { getAuthSessionFromRequest } from "@/lib/authSession";

const ROLE_ORDER = {
  Admin: 1,
  Supervisor: 2,
  Marketing: 3,
  Agent: 4,
};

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

export async function GET(req) {
  try {
    await dbConnect();

    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [roles, permissionCatalog] = await Promise.all([
      Role.find({}).select("_id name permissions").lean(),
      Permission.find({ isActive: true })
        .select("_id code label group description sortOrder isActive")
        .sort({ sortOrder: 1, label: 1 })
        .lean(),
    ]);

    const permissionMap = new Map(
      permissionCatalog.map((item) => [item.code, item]),
    );

    const normalizedRoles = (roles || [])
      .map((role) => normalizeRole(role, permissionMap))
      .sort((a, b) => {
        const aOrder = ROLE_ORDER[a.name] ?? 999;
        const bOrder = ROLE_ORDER[b.name] ?? 999;

        if (aOrder !== bOrder) return aOrder - bOrder;
        return (a.name || "").localeCompare(b.name || "");
      });

    return NextResponse.json({
      roles: normalizedRoles,
      permissionCatalog: permissionCatalog.map((item) => ({
        _id: String(item._id),
        code: item.code,
        label: item.label,
        group: item.group || "",
        description: item.description || "",
        sortOrder: item.sortOrder ?? 0,
        isActive: item.isActive !== false,
      })),
    });
  } catch (error) {
    console.error("GET /api/manage-permission error:", error);
    return NextResponse.json(
      { error: "โหลดข้อมูล Permission Role ไม่สำเร็จ" },
      { status: 500 },
    );
  }
}

export async function POST(req) {
  try {
    await dbConnect();

    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

    const duplicate = await Role.findOne({ name }).lean();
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

    const created = await Role.create({
      name,
      permissions: validCodes,
    });

    const permissionMap = new Map(
      validPermissions.map((item) => [item.code, item]),
    );

    return NextResponse.json({
      role: normalizeRole(created.toObject(), permissionMap),
    });
  } catch (error) {
    console.error("POST /api/manage-permission error:", error);
    return NextResponse.json(
      { error: "สร้าง Role ไม่สำเร็จ" },
      { status: 500 },
    );
  }
}
