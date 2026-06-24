import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import Role from "@/models/Role";
import Permission from "@/models/Permission";
import { getAuthSessionFromRequest } from "@/lib/authSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

export async function GET(req) {
  try {
    await dbConnect();

    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [roles, permissions] = await Promise.all([
      Role.find({}).select("_id name permissions").lean(),

      Permission.find({ isActive: true })
        .select("_id code label sortOrder")
        .sort({ sortOrder: 1, label: 1 })
        .lean(),
    ]);

    const normalizedRoles = (roles || [])
      .map((role) => ({
        _id: String(role._id),
        name: role.name || "",
        permissions: Array.isArray(role.permissions) ? role.permissions : [],
      }))
      .sort((a, b) => {
        const aOrder = ROLE_ORDER[a.name] ?? 999;
        const bOrder = ROLE_ORDER[b.name] ?? 999;

        if (aOrder !== bOrder) return aOrder - bOrder;
        return (a.name || "").localeCompare(b.name || "");
      });

    const rows = (permissions || []).map((permission) => {
      const byRole = {};

      for (const role of normalizedRoles) {
        byRole[role._id] = role.permissions.includes(permission.code);
      }

      return {
        code: permission.code,
        label: permission.label || permission.code,
        byRole,
      };
    });

    return NextResponse.json({
      roles: normalizedRoles.map((role) => ({
        _id: role._id,
        name: role.name,
      })),
      rows,
    });
  } catch (error) {
    console.error("GET /api/manage-users/role-permissions error:", error);
    return NextResponse.json(
      { error: "โหลดข้อมูล Role permissions ไม่สำเร็จ" },
      { status: 500 },
    );
  }
}
