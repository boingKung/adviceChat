import dbConnect, { getMongoDiagnostics } from "@/lib/mongodb";
import mongoose from "mongoose";

export const runtime = "nodejs";

export async function GET() {
  try {
    await dbConnect();

    return Response.json({
      connected: true,
      host: mongoose.connection.host,
      dbName: mongoose.connection.name,
      readyState: mongoose.connection.readyState,
      diagnostics: getMongoDiagnostics(),
    });
  } catch (error) {
    return Response.json(
      {
        connected: false,
        message: error.message,
        name: error.name,
        diagnostics: getMongoDiagnostics(),
      },
      { status: 500 }
    );
  }
}
