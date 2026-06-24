"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";
import PageLoading from "@/app/components/PageLoading";
import "./status_debug.css";

const MAX_VISIBLE_LOGS = 300;
const DEBUG_SYNC_MS = 2000;

function formatDate(value) {
  if (!value) return "-";

  try {
    return new Intl.DateTimeFormat("th-TH", {
      dateStyle: "medium",
      timeStyle: "medium",
    }).format(new Date(value));
  } catch {
    return "-";
  }
}

function StatusDot({ state }) {
  return <span className={`status-debug-dot ${state || "warning"}`} />;
}

function formatDetails(details) {
  if (!details || typeof details !== "object") return "-";

  try {
    return JSON.stringify(details);
  } catch {
    return "-";
  }
}

function mergeLogs(current, nextLog) {
  if (!nextLog?.id) return current;
  if (current.some((item) => item.id === nextLog.id)) return current;
  return [nextLog, ...current].slice(0, MAX_VISIBLE_LOGS);
}

function mergeLogList(current, nextLogs) {
  if (!Array.isArray(nextLogs) || !nextLogs.length) return current;

  const byId = new Map();
  [...nextLogs, ...current].forEach((item) => {
    if (item?.id && !byId.has(item.id)) {
      byId.set(item.id, item);
    }
  });

  return Array.from(byId.values())
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, MAX_VISIBLE_LOGS);
}

export default function StatusDebugPage() {
  const router = useRouter();
  const socketRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState("");
  const [socketConnected, setSocketConnected] = useState(false);
  const [data, setData] = useState(null);
  const [logs, setLogs] = useState([]);

  const fetchDebug = useCallback(
    async ({ background = false, silent = false } = {}) => {
      if (background) {
        setRefreshing(true);
      } else if (!silent) {
        setLoading(true);
      }
      if (!silent) setError("");

      try {
        const res = await fetch("/api/status/debug", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });
        const payload = await res.json().catch(() => ({}));

        if (res.status === 401) {
          router.replace("/login");
          return;
        }

        if (!res.ok) {
          throw new Error(payload?.error || "Load debug status failed");
        }

        setData(payload);
        setLogs((current) =>
          silent
            ? mergeLogList(current, payload.logs)
            : Array.isArray(payload.logs)
              ? payload.logs
              : [],
        );
      } catch (err) {
        if (!silent) setError(err?.message || "Load debug status failed");
      } finally {
        if (!silent) setLoading(false);
        setRefreshing(false);
      }
    },
    [router],
  );

  const clearLogs = useCallback(async () => {
    setClearing(true);
    setError("");

    try {
      const res = await fetch("/api/status/debug", {
        method: "DELETE",
        credentials: "include",
        cache: "no-store",
      });
      const payload = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(payload?.error || "Clear debug logs failed");
      }

      setData((current) => ({
        ...(current || {}),
        generatedAt: payload.generatedAt,
      }));
      setLogs(Array.isArray(payload.logs) ? payload.logs : []);
    } catch (err) {
      setError(err?.message || "Clear debug logs failed");
    } finally {
      setClearing(false);
    }
  }, []);

  useEffect(() => {
    fetchDebug();
  }, [fetchDebug]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchDebug({ silent: true });
      }
    }, DEBUG_SYNC_MS);

    return () => window.clearInterval(intervalId);
  }, [fetchDebug]);

  useEffect(() => {
    const socket = io({
      path: "/socket.io",
      transports: ["websocket", "polling"],
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      setSocketConnected(true);
      socket.emit("join:debug");
    });
    socket.on("disconnect", () => {
      setSocketConnected(false);
    });
    socket.on("debug:realtime-log:new", (log) => {
      setLogs((current) => mergeLogs(current, log));
    });

    return () => {
      socket.off("debug:realtime-log:new");
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const latestLog = logs[0];
  const levelCounts = useMemo(
    () =>
      logs.reduce(
        (acc, item) => ({
          ...acc,
          [item.level || "info"]: (acc[item.level || "info"] || 0) + 1,
        }),
        {},
      ),
    [logs],
  );

  if (loading) {
    return <PageLoading label="Loading debug..." />;
  }

  return (
    <div className="status-debug-page">
      <header className="status-debug-header">
        <div>
          <h1>Realtime Debug</h1>
          <p>Socket auth, room joins, disconnects, and server emits</p>
        </div>
        <div className="status-debug-actions">
          <button
            type="button"
            className="status-debug-button"
            onClick={() => router.push("/dashboard")}
          >
            Status
          </button>
          <button
            type="button"
            className="status-debug-button"
            onClick={() => fetchDebug({ background: true })}
            disabled={refreshing}
          >
            {refreshing ? "Refreshing" : "Refresh"}
          </button>
          <button
            type="button"
            className="status-debug-button danger"
            onClick={clearLogs}
            disabled={clearing}
          >
            {clearing ? "Clearing" : "Clear"}
          </button>
        </div>
      </header>

      {error ? <div className="status-debug-error">{error}</div> : null}

      <section className="status-debug-summary">
        <div className="status-debug-metric">
          <span>Socket page</span>
          <strong>
            <StatusDot state={socketConnected ? "ok" : "warning"} />
            {socketConnected ? "Connected" : "Disconnected"}
          </strong>
        </div>
        <div className="status-debug-metric">
          <span>Server</span>
          <strong>
            <StatusDot state={data?.socketServer ? "ok" : "error"} />
            {data?.socketServer ? "Ready" : "Not ready"}
          </strong>
        </div>
        <div className="status-debug-metric">
          <span>Clients</span>
          <strong>{data?.socketClients || 0}</strong>
        </div>
        <div className="status-debug-metric">
          <span>Logs</span>
          <strong>{logs.length}</strong>
        </div>
        <div className="status-debug-metric wide">
          <span>Latest</span>
          <strong>{formatDate(latestLog?.createdAt || data?.generatedAt)}</strong>
        </div>
      </section>

      <section className="status-debug-levels">
        <span>Info {levelCounts.info || 0}</span>
        <span>Warning {levelCounts.warning || 0}</span>
        <span>Error {levelCounts.error || 0}</span>
      </section>

      <section className="status-debug-table-wrap">
        <table className="status-debug-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Level</th>
              <th>Type</th>
              <th>Event</th>
              <th>Room</th>
              <th>Size</th>
              <th>Socket</th>
              <th>User</th>
              <th>Message</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {logs.length ? (
              logs.map((log) => (
                <tr key={log.id}>
                  <td>{formatDate(log.createdAt)}</td>
                  <td>
                    <span className={`status-debug-level ${log.level || "info"}`}>
                      {log.level || "info"}
                    </span>
                  </td>
                  <td>{log.type || "-"}</td>
                  <td>{log.eventName || "-"}</td>
                  <td className="mono">{log.roomName || "-"}</td>
                  <td>{log.roomSize ?? "-"}</td>
                  <td className="mono">{log.socketId || "-"}</td>
                  <td className="mono">{log.userId || "-"}</td>
                  <td>{log.message || "-"}</td>
                  <td className="mono details">{formatDetails(log.details)}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={10} className="status-debug-empty">
                  No realtime logs yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="status-debug-rooms">
        <h2>Socket Rooms</h2>
        <div className="status-debug-room-list">
          {(data?.rooms || []).length ? (
            data.rooms.map((room) => (
              <div key={room.roomName} className="status-debug-room">
                <span className="mono">{room.roomName}</span>
                <strong>{room.size}</strong>
              </div>
            ))
          ) : (
            <div className="status-debug-empty">No rooms found.</div>
          )}
        </div>
      </section>
    </div>
  );
}
