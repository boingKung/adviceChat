import dbConnect from "@/lib/mongodb";
import mongoose from "mongoose";

export const runtime = "nodejs";

export async function GET() {
  await dbConnect();
  const db = mongoose.connection.db;

  const cols = await db.listCollections({}, { nameOnly: true }).toArray();
  return Response.json({
    dbName: db.databaseName,
    collections: cols.map((c) => c.name),
  });
}
