// lib/mongodb.js
import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) throw new Error("Missing MONGODB_URI");

let cached = global._mongoose;
if (!cached) cached = global._mongoose = { conn: null, promise: null };

function maskMongoUri(uri) {
  try {
    const url = new URL(uri);
    if (url.password) url.password = "***";
    return url.toString();
  } catch {
    return "Invalid MongoDB URI format";
  }
}

function describeMongoUri(uri) {
  try {
    const url = new URL(uri);
    return {
      valid: true,
      protocol: url.protocol,
      username: url.username || "",
      host: url.hostname,
      port: url.port || "",
      dbNameFromPath: url.pathname.replace(/^\//, "") || "",
      authSource: url.searchParams.get("authSource") || "",
      authMechanism: url.searchParams.get("authMechanism") || "",
      maskedUri: maskMongoUri(uri),
    };
  } catch (error) {
    return {
      valid: false,
      error: error.message,
    };
  }
}

export function getMongoDiagnostics() {
  return {
    nodeEnv: process.env.NODE_ENV || "",
    selectedSource: "hardcoded MONGODB_URI in lib/mongodb.js",
    selectedUri: describeMongoUri(MONGODB_URI),
    env: {  
      hasMONGODB_URI: Boolean(process.env.MONGODB_URI),
      MONGODB_URI: process.env.MONGODB_URI
        ? describeMongoUri(process.env.MONGODB_URI)
        : null,
      hasMONGODB_URL: Boolean(process.env.MONGODB_URL),
      MONGODB_URL: process.env.MONGODB_URL
        ? describeMongoUri(process.env.MONGODB_URL)
        : null,
    },
  };
}

export default async function dbConnect() {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    console.log("[MongoDB] Connecting", {
      diagnostics: getMongoDiagnostics(),
    });

    cached.promise = mongoose
      .connect(MONGODB_URI, {
        bufferCommands: false,
      })
      .then((mongooseInstance) => {
        console.log("[MongoDB] Connected", {
          host: mongooseInstance.connection.host,
          dbName: mongooseInstance.connection.name,
          readyState: mongooseInstance.connection.readyState,
        });
        return mongooseInstance;
      })
      .catch((error) => {
        console.error("[MongoDB] Connection failed", {
          diagnostics: getMongoDiagnostics(),
          message: error.message,
          name: error.name,
        });
        cached.promise = null;
        throw error;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
