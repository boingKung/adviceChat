import dbConnect from "@/lib/mongodb";
import mongoose from "mongoose";

export const runtime = "nodejs";

export async function GET() {
  await dbConnect();

  // ดึงมา 1 แถวแบบตัด password ออก
  const doc = await mongoose.connection.db
    .collection("Users")
    .findOne({}, { projection: { password: 0, passwordHash: 0 } });

  return Response.json({
    found: !!doc,
    keys: doc ? Object.keys(doc) : [],
    sample: doc
      ? {
          _id: String(doc._id),
          email: doc.email ?? null,
          Email: doc.Email ?? null,
          username: doc.username ?? null,
          user_email: doc.user_email ?? null,
        }
      : null,
  });
}
