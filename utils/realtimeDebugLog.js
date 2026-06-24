const SOCKET_DEBUG =
  process.env.SOCKET_DEBUG === "1" || process.env.NODE_ENV !== "production";
const REALTIME_DEBUG_LOG = process.env.REALTIME_DEBUG_LOG !== "0";
const MAX_REALTIME_DEBUG_LOGS = 300;

function appendRealtimeDebugLog(io, entry) {
  if (!REALTIME_DEBUG_LOG) return null;

  const log = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    createdAt: new Date().toISOString(),
    ...entry,
  };
  const logs = global._realtimeDebugLogs || [];
  global._realtimeDebugLogs = [log, ...logs].slice(0, MAX_REALTIME_DEBUG_LOGS);

  try {
    io?.to("debug:realtime").emit("debug:realtime-log:new", log);
  } catch (err) {
    if (SOCKET_DEBUG) console.error("[debug:realtime-log:emit-failed]", err);
  }

  return log;
}

module.exports = {
  appendRealtimeDebugLog,
};
